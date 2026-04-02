import { Request, Response } from "express";
import bcrypt from "bcrypt";
import { z } from "zod";
import { createHash } from "crypto";
import { Prisma } from "@prisma/client";

import {
  generateAccessToken,
  generateRefreshToken,
  generateRefreshFamily,
  verifyRefreshToken
} from "../utils/jwt";
import {
  isEmailDeliveryConfigured,
  sendPasswordResetEmail,
  sendRegistrationVerificationEmail
} from "../utils/mail";
import { logError, logger } from "../utils/logger";
import { generateOtp, storeOtp, verifyOtp, clearOtp, hashOtp } from "../utils/otp";
import { getPrimaryFrontendUrl } from "../utils/frontend-url";
import { prisma } from "../utils/prisma";
import { redis } from "../utils/redis";
import { isSmsDeliveryConfigured, sendOtpSms } from "../utils/sms";
import {
  buildTotpOtpAuthUrl,
  generateTotpSecret,
  verifyTotpCode
} from "../utils/totp";
import { touchDeliveryPresenceForRoles } from "../utils/delivery-presence";

const BCRYPT_COST = 12;
const LOGIN_LOCK_MINUTES = 15;
const LOGIN_MAX_ATTEMPTS = 5;
const ALLOWED_SELF_SERVICE_ROLES = new Set(["OWNER", "RENTER", "DELIVERY_AGENT"]);
const TOTP_SETUP_TTL_SECONDS = 10 * 60;

const registerSchema = z.object({
  name: z.string().min(1).max(100),
  email: z.string().email(),
  phone: z.string().min(10).max(15),
  password: z.string().min(6).max(128),
  roles: z.array(z.enum(["ADMIN", "OWNER", "RENTER", "DELIVERY_AGENT"])).min(1)
});

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
  totpCode: z.string().trim().length(6).optional()
});

const otpSendSchema = z.object({
  phone: z.string().min(10).max(15),
  purpose: z.enum(["LOGIN", "VERIFY_PHONE", "RESET_PASSWORD"])
});

const otpVerifySchema = z.object({
  phone: z.string().min(10).max(15),
  purpose: z.enum(["LOGIN", "VERIFY_PHONE", "RESET_PASSWORD"]),
  otp: z.string().length(6)
});

const forgotPasswordSchema = z.object({
  email: z.string().email()
});

const resetPasswordSchema = z.object({
  token: z.string().min(1),
  newPassword: z.string().min(6).max(128)
});

const totpCodeSchema = z.object({
  code: z.string().trim().length(6)
});

function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

function normalizePhone(phone: string): string {
  const trimmed = phone.trim();
  const digitsOnly = trimmed.replace(/\D/g, "");

  if (trimmed.startsWith("+")) {
    return `+${digitsOnly}`;
  }

  if (digitsOnly.startsWith("00")) {
    return `+${digitsOnly.slice(2)}`;
  }

  if (digitsOnly.length === 10) {
    return `+91${digitsOnly}`;
  }

  if (digitsOnly.length === 12 && digitsOnly.startsWith("91")) {
    return `+${digitsOnly}`;
  }

  if (digitsOnly.length >= 11 && digitsOnly.length <= 15) {
    return `+${digitsOnly}`;
  }

  return trimmed;
}

function shouldLogSensitiveAuthDebug(): boolean {
  return process.env.AUTH_DEBUG_LOGS === "true";
}

function isOtpVerificationRequired(): boolean {
  return process.env.AUTH_REQUIRE_OTP === "true";
}

function isTwoFactorAuthenticationEnabled(): boolean {
  return process.env.AUTH_ENABLE_2FA === "true";
}

function logAuthDebug(message: string): void {
  if (shouldLogSensitiveAuthDebug()) {
    logger.info(message);
  }
}

function setAuthCookies(res: Response, accessToken: string, refreshToken: string): void {
  const isProd = process.env.NODE_ENV === "production";
  res.cookie("accessToken", accessToken, {
    httpOnly: true,
    secure: isProd,
    sameSite: "strict",
    maxAge: 15 * 60 * 1000
  });
  res.cookie("refreshToken", refreshToken, {
    httpOnly: true,
    secure: isProd,
    sameSite: "strict",
    maxAge: 7 * 24 * 60 * 60 * 1000
  });
}

function clearAuthCookies(res: Response): void {
  const isProd = process.env.NODE_ENV === "production";
  const baseOptions = {
    httpOnly: true,
    secure: isProd,
    sameSite: "strict" as const
  };

  res.clearCookie("accessToken", baseOptions);
  res.clearCookie("refreshToken", baseOptions);
}

function getTotpSetupKey(userId: string): string {
  return `totp:setup:${userId}`;
}

function getVerificationPageUrl(): string {
  const frontendUrl = getPrimaryFrontendUrl();
  return `${frontendUrl}/verify-account`;
}

async function runRedisBestEffort<T>(
  operation: () => Promise<T>,
  fallback: T,
  context: string
): Promise<T> {
  try {
    return await operation();
  } catch (error) {
    logger.warn("Redis unavailable during auth flow", {
      context,
      errorMessage: error instanceof Error ? error.message : String(error)
    });
    return fallback;
  }
}

async function createAuthenticatedSession(userId: string, roles: string[], res: Response): Promise<void> {
  const family = generateRefreshFamily();
  const accessToken = generateAccessToken(userId, roles);
  const refreshToken = generateRefreshToken(userId, family);
  const tokenHash = hashToken(refreshToken);

  await prisma.refreshToken.create({
    data: {
      userId,
      tokenHash,
      family,
      expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
    }
  });

  await touchDeliveryPresenceForRoles(userId, roles);
  setAuthCookies(res, accessToken, refreshToken);
}

export async function register(req: Request, res: Response): Promise<void> {
  const parsed = registerSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ message: "Invalid input", errors: parsed.error.flatten() });
    return;
  }
  const name = parsed.data.name.trim();
  const email = normalizeEmail(parsed.data.email);
  const phone = normalizePhone(parsed.data.phone);
  const password = parsed.data.password;
  const roles = [...new Set(parsed.data.roles)];
  const otpVerificationRequired = isOtpVerificationRequired();

  if (roles.some((role) => !ALLOWED_SELF_SERVICE_ROLES.has(role))) {
    res.status(403).json({
      message: "Only renter, owner, and delivery agent accounts can be created here."
    });
    return;
  }

  const canSendSms = isSmsDeliveryConfigured();
  const canSendEmail = isEmailDeliveryConfigured();

  if (otpVerificationRequired && !canSendSms && !canSendEmail) {
    res.status(503).json({
      message: "Registration verification is temporarily unavailable. Please try again later."
    });
    return;
  }

  const existing = await prisma.user.findFirst({
    where: {
      deletedAt: null,
      OR: [
        {
          email: {
            equals: email,
            mode: "insensitive"
          }
        },
        { phone }
      ]
    },
    include: {
      roles: {
        where: {
          isActive: true
        },
        select: {
          role: true
        }
      }
    }
  });
  const exactEmailMatch = existing ? normalizeEmail(existing.email) === email : false;
  const exactPhoneMatch = existing ? normalizePhone(existing.phone) === phone : false;
  const existingRolesAreSelfService = existing
    ? existing.roles.length > 0 &&
      existing.roles.every((role) => ALLOWED_SELF_SERVICE_ROLES.has(role.role))
    : false;
  const canRecoverPendingVerification = Boolean(
    existing &&
      !existing.isFrozen &&
      !existing.isPhoneVerified &&
      exactEmailMatch &&
      exactPhoneMatch &&
      existingRolesAreSelfService
  );

  if (existing && !canRecoverPendingVerification) {
    res.status(400).json({ message: "An account with this email or phone already exists." });
    return;
  }

  const passwordHash = await bcrypt.hash(password, BCRYPT_COST);
  let createdUserId: string | null = null;
  let reusedPendingAccount = false;

  if (canRecoverPendingVerification && existing) {
    reusedPendingAccount = true;

    await prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: existing.id },
        data: {
          name,
          email,
          phone,
          passwordHash
        }
      });

      const currentRoles = new Set(existing.roles.map((role) => role.role));

      for (const role of roles) {
        if (!currentRoles.has(role)) {
          await tx.userRole.create({
            data: {
              userId: existing.id,
              role
            }
          });
        }
      }
    });
  } else {
    try {
      const createdUser = await prisma.$transaction(async (tx) => {
        const user = await tx.user.create({
          data: { name, email, phone, passwordHash }
        });
        for (const role of roles) {
          await tx.userRole.create({
            data: { userId: user.id, role }
          });
        }

        return user;
      });
      createdUserId = createdUser.id;
    } catch (e) {
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") {
        res.status(400).json({ message: "An account with this email or phone already exists." });
        return;
      }
      throw e;
    }
  }

  const currentUser = await prisma.user.findFirstOrThrow({
    where: {
      email: {
        equals: email,
        mode: "insensitive"
      },
      deletedAt: null
    },
    include: {
      roles: {
        where: {
          isActive: true
        }
      }
    }
  });

  if (!otpVerificationRequired) {
    await createAuthenticatedSession(currentUser.id, currentUser.roles.map((role) => role.role), res);

    res.status(reusedPendingAccount ? 200 : 201).json({
      message: reusedPendingAccount
        ? "Your pending account has been recovered. Phone verification is optional for now and can be completed later."
        : "Account created! Phone verification can be completed later in your profile.",
      verificationRequired: false,
      delivery: {
        sms: false,
        email: false
      },
      user: {
        id: currentUser.id,
        name: currentUser.name,
        email: currentUser.email,
        roles: currentUser.roles.map((role) => role.role),
        isEmailVerified: currentUser.isEmailVerified,
        isPhoneVerified: currentUser.isPhoneVerified,
        totpEnabled: isTwoFactorAuthenticationEnabled() && Boolean(currentUser.totpSecret)
      }
    });
    return;
  }

  const otp = generateOtp();
  await storeOtp(phone, "VERIFY_PHONE", otp);
  const verificationUrl = getVerificationPageUrl();
  let smsDelivered = false;
  let emailDelivered = false;

  if (canSendSms) {
    try {
      smsDelivered = await sendOtpSms(phone, otp, "VERIFY_PHONE");
    } catch (error) {
      logError("Failed to send registration OTP via SMS", error, {
        requestId: req.requestId,
        phone
      });
    }
  }

  if (canSendEmail) {
    try {
      emailDelivered = await sendRegistrationVerificationEmail({
        email,
        name,
        otp,
        phone,
        verificationUrl
      });
    } catch (error) {
      logError("Failed to send registration verification email", error, {
        requestId: req.requestId,
        email
      });
    }
  }

  logAuthDebug(
    `Registration verification delivery results for ${email}: sms=${smsDelivered}, email=${emailDelivered}`
  );

  if (!smsDelivered && !emailDelivered) {
    await clearOtp(phone, "VERIFY_PHONE");

    if (createdUserId) {
      await prisma.user.delete({
        where: { id: createdUserId }
      });
    }

    res.status(502).json({
      message: "We could not deliver your verification code. Please try again later."
    });
    return;
  }

  res.status(reusedPendingAccount ? 200 : 201).json({
    message: reusedPendingAccount
      ? "This account is already registered but still needs verification. We've sent a fresh verification code."
      : "Verification code sent. Please verify your account before signing in.",
    verificationRequired: true,
    delivery: {
      sms: smsDelivered,
      email: emailDelivered
    }
  });
}

export async function login(req: Request, res: Response): Promise<void> {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ message: "Invalid input", errors: parsed.error.flatten() });
    return;
  }
  const email = normalizeEmail(parsed.data.email);
  const password = parsed.data.password;
  const totpCode = parsed.data.totpCode?.trim();

  const lockKey = `login:lock:${email}`;
  const locked = await runRedisBestEffort(
    () => redis.get(lockKey),
    null,
    "login-lock-read"
  );
  if (locked) {
    res.status(429).json({ message: "Too many failed attempts. Try again later." });
    return;
  }

  const user = await prisma.user.findFirst({
    where: {
      email: {
        equals: email,
        mode: "insensitive"
      },
      deletedAt: null
    },
    include: {
      roles: { where: { isActive: true } }
    }
  });

  if (!user) {
    res.status(401).json({ message: "Invalid credentials" });
    return;
  }

  if (user.isFrozen) {
    res.status(403).json({ message: "Account suspended" });
    return;
  }

  const hasSelfServiceRole = user.roles.some((role) => ALLOWED_SELF_SERVICE_ROLES.has(role.role));

  if (isOtpVerificationRequired() && hasSelfServiceRole && !user.isPhoneVerified) {
    res.status(403).json({
      message: "Verify your account with the OTP code before signing in.",
      verificationRequired: true,
      phone: user.phone,
      email: user.email
    });
    return;
  }

  const valid = await bcrypt.compare(password, user.passwordHash);
  if (!valid) {
    const failKey = `login:fail:${email}`;
    const count = await runRedisBestEffort(
      () => redis.incr(failKey),
      0,
      "login-fail-increment"
    );
    if (count === 1) {
      await runRedisBestEffort(
        () => redis.expire(failKey, LOGIN_LOCK_MINUTES * 60),
        0,
        "login-fail-expire"
      );
    }
    if (count >= LOGIN_MAX_ATTEMPTS) {
      await runRedisBestEffort(
        () => redis.setex(lockKey, LOGIN_LOCK_MINUTES * 60, "1"),
        "OK",
        "login-lock-write"
      );
      await runRedisBestEffort(() => redis.del(failKey), 0, "login-fail-clear");
    }
    res.status(401).json({ message: "Invalid credentials" });
    return;
  }

  await runRedisBestEffort(() => redis.del(`login:fail:${email}`), 0, "login-fail-reset");

  if (isTwoFactorAuthenticationEnabled() && user.totpSecret) {
    if (!totpCode) {
      res.status(401).json({ message: "Two-factor code required" });
      return;
    }

    if (!verifyTotpCode(user.totpSecret, totpCode)) {
      res.status(401).json({ message: "Invalid two-factor code" });
      return;
    }
  }

  await createAuthenticatedSession(user.id, user.roles.map((r) => r.role), res);
  res.status(200).json({
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      roles: user.roles.map((r) => r.role),
      totpEnabled: isTwoFactorAuthenticationEnabled() && Boolean(user.totpSecret),
      isEmailVerified: user.isEmailVerified,
      isPhoneVerified: user.isPhoneVerified
    }
  });
}

export async function refresh(req: Request, res: Response): Promise<void> {
  const token = req.cookies?.refreshToken;
  if (!token) {
    res.status(401).json({ message: "Session expired" });
    return;
  }

  let payload;
  try {
    payload = verifyRefreshToken(token);
  } catch {
    clearAuthCookies(res);
    res.status(401).json({ message: "Session expired" });
    return;
  }

  const tokenHash = hashToken(token);
  const stored = await prisma.refreshToken.findFirst({
    where: { tokenHash, revokedAt: null }
  });

  if (!stored) {
    await prisma.refreshToken.updateMany({
      where: { userId: payload.userId, family: payload.family },
      data: { revokedAt: new Date() }
    });
    clearAuthCookies(res);
    res.status(401).json({ message: "Session expired" });
    return;
  }

  if (stored.expiresAt < new Date()) {
    clearAuthCookies(res);
    res.status(401).json({ message: "Session expired" });
    return;
  }

  const user = await prisma.user.findFirst({
    where: {
      id: payload.userId,
      deletedAt: null
    },
    include: {
      roles: {
        where: {
          isActive: true
        }
      }
    }
  });

  if (!user) {
    await prisma.refreshToken.updateMany({
      where: { userId: payload.userId, family: payload.family },
      data: { revokedAt: new Date() }
    });
    clearAuthCookies(res);
    res.status(401).json({ message: "Session expired" });
    return;
  }

  if (user.isFrozen) {
    await prisma.refreshToken.updateMany({
      where: { userId: payload.userId, family: payload.family },
      data: { revokedAt: new Date() }
    });
    clearAuthCookies(res);
    res.status(403).json({ message: "Account suspended" });
    return;
  }

  const newAccessToken = generateAccessToken(payload.userId, user.roles.map((r) => r.role));
  const newRefreshToken = generateRefreshToken(payload.userId, payload.family);
  const newTokenHash = hashToken(newRefreshToken);

  await prisma.refreshToken.update({
    where: { id: stored.id },
    data: { revokedAt: new Date() }
  });

  await prisma.refreshToken.create({
    data: {
      userId: payload.userId,
      tokenHash: newTokenHash,
      family: payload.family,
      expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
    }
  });

  await touchDeliveryPresenceForRoles(user.id, user.roles.map((role) => role.role));
  setAuthCookies(res, newAccessToken, newRefreshToken);
  res.status(200).json({ message: "Token refreshed" });
}

export async function logout(req: Request, res: Response): Promise<void> {
  const token = req.cookies?.refreshToken;
  if (token) {
    const tokenHash = hashToken(token);
    await prisma.refreshToken.updateMany({
      where: { tokenHash },
      data: { revokedAt: new Date() }
    });
  }
  clearAuthCookies(res);
  res.status(200).json({ message: "Logged out" });
}

export async function getTotpStatus(req: Request, res: Response): Promise<void> {
  if (!req.user) {
    res.status(401).json({ message: "Unauthorized" });
    return;
  }

  if (!isTwoFactorAuthenticationEnabled()) {
    res.status(200).json({
      enabled: false,
      pendingSetup: false
    });
    return;
  }

  const [user, pendingSetup] = await Promise.all([
    prisma.user.findUnique({
      where: { id: req.user.id },
      select: {
        totpSecret: true
      }
    }),
    redis.exists(getTotpSetupKey(req.user.id))
  ]);

  if (!user) {
    res.status(401).json({ message: "Unauthorized" });
    return;
  }

  res.status(200).json({
    enabled: Boolean(user.totpSecret),
    pendingSetup: pendingSetup > 0
  });
}

export async function setupTotp(req: Request, res: Response): Promise<void> {
  if (!req.user) {
    res.status(401).json({ message: "Unauthorized" });
    return;
  }

  if (!isTwoFactorAuthenticationEnabled()) {
    res.status(403).json({ message: "Two-factor authentication is currently disabled." });
    return;
  }

  const user = await prisma.user.findUnique({
    where: { id: req.user.id },
    select: {
      id: true,
      email: true,
      totpSecret: true
    }
  });

  if (!user) {
    res.status(401).json({ message: "Unauthorized" });
    return;
  }

  if (user.totpSecret) {
    res.status(409).json({ message: "Two-factor authentication is already enabled" });
    return;
  }

  const secret = generateTotpSecret();
  await redis.setex(getTotpSetupKey(user.id), TOTP_SETUP_TTL_SECONDS, secret);

  res.status(200).json({
    secret,
    otpauthUrl: buildTotpOtpAuthUrl(secret, user.email),
    expiresInSeconds: TOTP_SETUP_TTL_SECONDS
  });
}

export async function verifyTotpSetup(req: Request, res: Response): Promise<void> {
  if (!req.user) {
    res.status(401).json({ message: "Unauthorized" });
    return;
  }

  if (!isTwoFactorAuthenticationEnabled()) {
    res.status(403).json({ message: "Two-factor authentication is currently disabled." });
    return;
  }

  const parsed = totpCodeSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ message: "Invalid input", errors: parsed.error.flatten() });
    return;
  }

  const setupKey = getTotpSetupKey(req.user.id);
  const secret = await redis.get(setupKey);

  if (!secret) {
    res.status(400).json({ message: "Two-factor setup has expired. Generate a new secret." });
    return;
  }

  if (!verifyTotpCode(secret, parsed.data.code)) {
    res.status(400).json({ message: "Invalid two-factor code" });
    return;
  }

  await prisma.user.update({
    where: { id: req.user.id },
    data: {
      totpSecret: secret
    }
  });
  await redis.del(setupKey);

  res.status(200).json({ message: "Two-factor authentication enabled" });
}

export async function disableTotp(req: Request, res: Response): Promise<void> {
  if (!req.user) {
    res.status(401).json({ message: "Unauthorized" });
    return;
  }

  if (!isTwoFactorAuthenticationEnabled()) {
    res.status(403).json({ message: "Two-factor authentication is currently disabled." });
    return;
  }

  const parsed = totpCodeSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ message: "Invalid input", errors: parsed.error.flatten() });
    return;
  }

  const user = await prisma.user.findUnique({
    where: { id: req.user.id },
    select: {
      totpSecret: true
    }
  });

  if (!user?.totpSecret) {
    res.status(409).json({ message: "Two-factor authentication is not enabled" });
    return;
  }

  if (!verifyTotpCode(user.totpSecret, parsed.data.code)) {
    res.status(400).json({ message: "Invalid two-factor code" });
    return;
  }

  await Promise.all([
    prisma.user.update({
      where: { id: req.user.id },
      data: {
        totpSecret: null
      }
    }),
    redis.del(getTotpSetupKey(req.user.id))
  ]);

  res.status(200).json({ message: "Two-factor authentication disabled" });
}

export async function sendOtp(req: Request, res: Response): Promise<void> {
  const parsed = otpSendSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ message: "Invalid input", errors: parsed.error.flatten() });
    return;
  }
  const phone = normalizePhone(parsed.data.phone);
  const purpose = parsed.data.purpose;
  const canSendSms = isSmsDeliveryConfigured();
  const canSendEmail = isEmailDeliveryConfigured();

  if (!canSendSms && !(purpose === "VERIFY_PHONE" && canSendEmail)) {
    res.status(503).json({ message: "OTP delivery is temporarily unavailable." });
    return;
  }

  const otp = generateOtp();
  await storeOtp(phone, purpose, otp);
  let smsDelivered = false;
  let emailDelivered = false;

  if (canSendSms) {
    try {
      smsDelivered = await sendOtpSms(phone, otp, purpose);
    } catch (error) {
      logError("Failed to send OTP via SMS", error, {
        requestId: req.requestId,
        phone,
        purpose
      });
    }
  }

  if (purpose === "VERIFY_PHONE" && canSendEmail) {
    const user = await prisma.user.findFirst({
      where: {
        phone,
        deletedAt: null
      },
      select: {
        email: true,
        name: true
      }
    });

    if (user) {
      try {
        emailDelivered = await sendRegistrationVerificationEmail({
          email: user.email,
          name: user.name,
          otp,
          phone,
          verificationUrl: getVerificationPageUrl()
        });
      } catch (error) {
        logError("Failed to resend registration verification email", error, {
          requestId: req.requestId,
          phone
        });
      }
    }
  }

  logAuthDebug(
    `OTP delivery results for ${purpose} on ${phone}: sms=${smsDelivered}, email=${emailDelivered}`
  );

  if (!smsDelivered && !emailDelivered) {
    await clearOtp(phone, purpose);
    res.status(502).json({ message: "We could not deliver your OTP. Please try again later." });
    return;
  }

  res.status(200).json({
    message: "OTP sent",
    delivery: {
      sms: smsDelivered,
      email: emailDelivered
    }
  });
}

export async function verifyOtpHandler(req: Request, res: Response): Promise<void> {
  const parsed = otpVerifySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ message: "Invalid input", errors: parsed.error.flatten() });
    return;
  }
  const phone = normalizePhone(parsed.data.phone);
  const purpose = parsed.data.purpose;
  const otp = parsed.data.otp;

  const valid = await verifyOtp(phone, purpose, otp);
  if (!valid) {
    res.status(400).json({ message: "Invalid or expired OTP" });
    return;
  }

  await clearOtp(phone, purpose);

  const user = await prisma.user.findFirst({ where: { phone } });
  if (user && purpose === "VERIFY_PHONE") {
    await prisma.user.update({
      where: { id: user.id },
      data: { isPhoneVerified: true }
    });
  }

  res.status(200).json({ message: "Phone verified" });
}

export async function forgotPassword(req: Request, res: Response): Promise<void> {
  const parsed = forgotPasswordSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ message: "Invalid input", errors: parsed.error.flatten() });
    return;
  }
  const email = normalizeEmail(parsed.data.email);

  const user = await prisma.user.findFirst({
    where: {
      email: {
        equals: email,
        mode: "insensitive"
      },
      deletedAt: null
    }
  });
  if (user) {
    const jwt = await import("jsonwebtoken");
    const token = jwt.sign(
      { userId: user.id, purpose: "reset" },
      process.env.JWT_SECRET!,
      { expiresIn: "15m" }
    );
    const tokenHash = hashOtp(token);
    await redis.setex(`reset:${tokenHash}`, 900, "1");
    const frontendUrl = getPrimaryFrontendUrl();
    const link = `${frontendUrl}/reset-password?token=${encodeURIComponent(token)}`;

    try {
      await sendPasswordResetEmail({
        email,
        resetLink: link
      });
    } catch (error) {
      logError("Failed to send password reset email", error, {
        requestId: req.requestId
      });
    }
  }

  res.status(200).json({ message: "If that email exists, a reset link was sent" });
}

export async function resetPassword(req: Request, res: Response): Promise<void> {
  const parsed = resetPasswordSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ message: "Invalid input", errors: parsed.error.flatten() });
    return;
  }
  const { token, newPassword } = parsed.data;

  const jwt = await import("jsonwebtoken");
  let decoded: { userId: string; purpose?: string };
  try {
    decoded = jwt.verify(token, process.env.JWT_SECRET!) as { userId: string; purpose?: string };
  } catch {
    res.status(400).json({ message: "Invalid or expired reset link" });
    return;
  }

  if (decoded.purpose !== "reset") {
    res.status(400).json({ message: "Invalid or expired reset link" });
    return;
  }

  const tokenHash = hashOtp(token);
  const used = await redis.get(`reset:${tokenHash}`);
  if (!used) {
    res.status(400).json({ message: "Invalid or expired reset link" });
    return;
  }

  const passwordHash = await bcrypt.hash(newPassword, BCRYPT_COST);
  await prisma.user.update({
    where: { id: decoded.userId },
    data: { passwordHash }
  });

  await redis.del(`reset:${tokenHash}`);
  await prisma.refreshToken.updateMany({
    where: { userId: decoded.userId },
    data: { revokedAt: new Date() }
  });

  res.status(200).json({ message: "Password reset successful" });
}

export async function me(req: Request, res: Response): Promise<void> {
  if (!req.user) {
    res.status(401).json({ message: "Unauthorized" });
    return;
  }
  const user = await prisma.user.findUnique({
    where: { id: req.user.id },
    include: { roles: { where: { isActive: true } } }
  });
  if (!user) {
    res.status(401).json({ message: "Unauthorized" });
    return;
  }
  await touchDeliveryPresenceForRoles(user.id, user.roles.map((role) => role.role));
  res.status(200).json({
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      roles: user.roles.map((r) => r.role),
      totpEnabled: isTwoFactorAuthenticationEnabled() && Boolean(user.totpSecret),
      isEmailVerified: user.isEmailVerified,
      isPhoneVerified: user.isPhoneVerified
    }
  });
}
