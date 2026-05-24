import { Request, Response } from "express";
import bcrypt from "bcrypt";
import { createHash } from "crypto";
import jwt from "jsonwebtoken";
import { z } from "zod";
import { NotificationType, Prisma, Role } from "@prisma/client";

import {
  generateAccessToken,
  generateRefreshToken,
  generateRefreshFamily,
  verifyRefreshToken
} from "../utils/jwt";
import {
  isEmailDeliveryConfigured,
  sendOtpEmail,
  sendRegistrationVerificationEmail
} from "../utils/mail";
import { logError, logger } from "../utils/logger";
import { clearOtp, generateOtp, getOtpTtlSeconds, hashOtp, storeOtp, verifyOtp } from "../utils/otp";
import { createAdminNotifications } from "../utils/notifications";
import { getPrimaryFrontendUrl } from "../utils/frontend-url";
import { prisma } from "../utils/prisma";
import { ensureRedisConnection, redis } from "../utils/redis";
import { isSmsDeliveryConfigured, sendOtpSms } from "../utils/sms";
import { touchDeliveryPresenceForRoles } from "../utils/delivery-presence";

const BCRYPT_COST = 12;
const LOGIN_LOCK_MINUTES = 15;
const LOGIN_MAX_ATTEMPTS = 5;
const REDIS_BEST_EFFORT_TIMEOUT_MS = 3000;
const ALLOWED_SELF_SERVICE_ROLES = new Set<Role>([
  Role.OWNER,
  Role.RENTER,
  Role.DELIVERY_AGENT
]);

const PASSWORD_REGEX = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{8,}$/;
const PASSWORD_HINT = "Password must be at least 8 characters and include an uppercase letter, a lowercase letter, and a digit.";

const registerSchema = z.object({
  name: z.string().min(1).max(100),
  email: z.string().email(),
  phone: z.string().min(10).max(15),
  password: z.string().min(8).max(128).regex(PASSWORD_REGEX, PASSWORD_HINT),
  roles: z.array(z.enum(["ADMIN", "OWNER", "RENTER", "DELIVERY_AGENT"])).min(1)
});

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1)
});

const otpSendSchema = z
  .object({
    phone: z.string().min(10).max(15).optional(),
    email: z.string().email().optional(),
    purpose: z.enum(["VERIFY_PHONE", "RESET_PASSWORD"])
  })
  .superRefine((value, ctx) => {
    const hasPhone = Boolean(value.phone?.trim());
    const hasEmail = Boolean(value.email?.trim());

    if (hasPhone === hasEmail) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Provide either phone or email."
      });
      return;
    }

    if (value.purpose === "VERIFY_PHONE" && !hasPhone) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["phone"],
        message: "phone is required for phone verification OTP."
      });
    }

    if (value.purpose === "RESET_PASSWORD" && !hasEmail) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["email"],
        message: "email is required for password reset OTP."
      });
    }
  });

const otpVerifySchema = z
  .object({
    phone: z.string().min(10).max(15).optional(),
    email: z.string().email().optional(),
    purpose: z.enum(["VERIFY_PHONE", "RESET_PASSWORD"]),
    otp: z.string().length(6)
  })
  .superRefine((value, ctx) => {
    const hasPhone = Boolean(value.phone?.trim());
    const hasEmail = Boolean(value.email?.trim());

    if (hasPhone === hasEmail) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Provide either phone or email."
      });
      return;
    }

    if (value.purpose === "VERIFY_PHONE" && !hasPhone) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["phone"],
        message: "phone is required for phone verification OTP."
      });
    }

    if (value.purpose === "RESET_PASSWORD" && !hasEmail) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["email"],
        message: "email is required for password reset OTP."
      });
    }
  });

const forgotPasswordSchema = z.object({
  email: z.string().email()
});

const resetPasswordSchema = z.union([
  z.object({
    token: z.string().min(1),
    newPassword: z.string().min(8).max(128).regex(PASSWORD_REGEX, PASSWORD_HINT)
  }),
  z.object({
    email: z.string().email(),
    otp: z.string().length(6),
    newPassword: z.string().min(8).max(128).regex(PASSWORD_REGEX, PASSWORD_HINT)
  })
]);

const addRoleSchema = z.object({
  role: z.enum(["OWNER", "RENTER", "DELIVERY_AGENT"])
});

const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(8).max(128),
    newPassword: z.string().min(8).max(128).regex(PASSWORD_REGEX, PASSWORD_HINT)
  })
  .refine((value) => value.currentPassword !== value.newPassword, {
    message: "New password must be different from the current password.",
    path: ["newPassword"]
  });

function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

/**
 * Normalize a phone number to E.164 format.
 *
 * IMPORTANT: 10-digit numbers without a country code are assumed to be Indian (+91).
 * If BorrowBox expands to other regions, this logic should be updated to require
 * an explicit country code or accept one via a separate form field.
 */
function normalizePhone(phone: string): string {
  const trimmed = phone.trim();
  const digitsOnly = trimmed.replace(/\D/g, "");

  if (trimmed.startsWith("+")) {
    return `+${digitsOnly}`;
  }

  if (digitsOnly.startsWith("00")) {
    return `+${digitsOnly.slice(2)}`;
  }

  // India-only assumption: bare 10-digit numbers get +91 prefix.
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
    path: "/",
    maxAge: 15 * 60 * 1000
  });
  res.cookie("refreshToken", refreshToken, {
    httpOnly: true,
    secure: isProd,
    sameSite: "strict",
    path: "/",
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

function getVerificationPageUrl(): string {
  const frontendUrl = getPrimaryFrontendUrl();
  return `${frontendUrl}/verify-account`;
}

function getResetPasswordPageUrl(email?: string): string {
  const frontendUrl = getPrimaryFrontendUrl();

  if (!email) {
    return `${frontendUrl}/reset-password`;
  }

  return `${frontendUrl}/reset-password?email=${encodeURIComponent(email)}`;
}

async function deliverVerificationOtp({
  email,
  name,
  phone,
  otp,
  requestId
}: {
  email: string;
  name: string;
  phone: string;
  otp: string;
  requestId?: string;
}): Promise<{ smsDelivered: boolean; emailDelivered: boolean }> {
  const verificationUrl = getVerificationPageUrl();
  const canSendSms = isSmsDeliveryConfigured();
  const canSendEmail = isEmailDeliveryConfigured() && email.trim().length > 0;
  let smsDelivered = false;
  let emailDelivered = false;

  if (canSendSms) {
    try {
      smsDelivered = await sendOtpSms(phone, otp, "VERIFY_PHONE");
    } catch (error) {
      logError("Failed to send verification OTP via SMS", error, {
        requestId,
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
      logError("Failed to send verification OTP via email", error, {
        requestId,
        email
      });
    }
  }

  return {
    smsDelivered,
    emailDelivered
  };
}

async function deliverResetPasswordOtp({
  email,
  name,
  otp,
  requestId
}: {
  email: string;
  name: string;
  otp: string;
  requestId?: string;
}): Promise<boolean> {
  try {
    return await sendOtpEmail({
      email,
      name,
      otp,
      purpose: "RESET_PASSWORD",
      actionUrl: getResetPasswordPageUrl(email)
    });
  } catch (error) {
    logError("Failed to send password reset OTP email", error, {
      requestId,
      email
    });
    return false;
  }
}

function getOtpExpiryResponse() {
  return {
    otpTtlSeconds: getOtpTtlSeconds()
  };
}

async function clearOtpBestEffort(
  recipient: string,
  purpose: "VERIFY_PHONE" | "RESET_PASSWORD",
  requestId?: string
): Promise<void> {
  try {
    await clearOtp(recipient, purpose);
  } catch (error) {
    logError("Failed to clear OTP during cleanup", error, {
      requestId,
      recipient,
      purpose
    });
  }
}

async function runRedisBestEffort<T>(
  operation: () => Promise<T>,
  fallback: T,
  context: string
): Promise<T> {
  try {
    const redisReady = await Promise.race([
      ensureRedisConnection(),
      new Promise<boolean>((resolve) => {
        setTimeout(() => resolve(false), REDIS_BEST_EFFORT_TIMEOUT_MS);
      })
    ]);

    if (!redisReady) {
      logger.warn("Redis unavailable during auth flow", {
        context,
        reason: "connection-timeout"
      });
      return fallback;
    }

    return await Promise.race([
      operation(),
      new Promise<T>((resolve) => {
        setTimeout(() => resolve(fallback), REDIS_BEST_EFFORT_TIMEOUT_MS);
      })
    ]);
  } catch (error) {
    logger.warn("Redis unavailable during auth flow", {
      context,
      errorMessage: error instanceof Error ? error.message : String(error)
    });
    return fallback;
  }
}

function serializeAuthUser(user: {
  id: string;
  name: string;
  email: string;
  isEmailVerified: boolean;
  isPhoneVerified: boolean;
  roles: Array<{ role: Role }>;
}) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    roles: user.roles.map((role) => role.role),
    isEmailVerified: user.isEmailVerified,
    isPhoneVerified: user.isPhoneVerified
  };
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
      user: serializeAuthUser(currentUser)
    });
    return;
  }

  let smsDelivered = false;
  let emailDelivered = false;

  try {
    const otp = generateOtp();
    await storeOtp(phone, "VERIFY_PHONE", otp);
    const deliveryResult = await deliverVerificationOtp({
      email,
      name,
      phone,
      otp,
      requestId: req.requestId
    });
    smsDelivered = deliveryResult.smsDelivered;
    emailDelivered = deliveryResult.emailDelivered;
  } catch (error) {
    if (createdUserId) {
      await prisma.user.delete({
        where: { id: createdUserId }
      });
    }

    throw error;
  }

  logAuthDebug(
    `Registration verification delivery results for ${email}: sms=${smsDelivered}, email=${emailDelivered}`
  );

  if (!smsDelivered && !emailDelivered) {
    if (createdUserId) {
      await prisma.user.delete({
        where: { id: createdUserId }
      });
    }

    await clearOtpBestEffort(phone, "VERIFY_PHONE", req.requestId);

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
    ...getOtpExpiryResponse(),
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
    let delivery = {
      sms: false,
      email: false
    };

    if (isSmsDeliveryConfigured() || isEmailDeliveryConfigured()) {
      const otp = generateOtp();
      await storeOtp(user.phone, "VERIFY_PHONE", otp);
      const result = await deliverVerificationOtp({
        email: user.email,
        name: user.name,
        phone: user.phone,
        otp,
        requestId: req.requestId
      });

      delivery = {
        sms: result.smsDelivered,
        email: result.emailDelivered
      };

      if (!delivery.sms && !delivery.email) {
        await clearOtpBestEffort(user.phone, "VERIFY_PHONE", req.requestId);
      }
    }

    res.status(403).json({
      message: "Verify your account with the OTP code before signing in.",
      verificationRequired: true,
      phone: user.phone,
      email: user.email,
      ...getOtpExpiryResponse(),
      delivery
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

  await createAuthenticatedSession(user.id, user.roles.map((r) => r.role), res);
  res.status(200).json({
    user: serializeAuthUser(user)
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

export async function addRole(req: Request, res: Response): Promise<void> {
  if (!req.user) {
    res.status(401).json({ message: "Unauthorized" });
    return;
  }

  const parsed = addRoleSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ message: "Invalid input", errors: parsed.error.flatten() });
    return;
  }

  const role = parsed.data.role;
  if (!ALLOWED_SELF_SERVICE_ROLES.has(role)) {
    res.status(403).json({ message: "This role cannot be added here." });
    return;
  }

  const user = await prisma.user.findUnique({
    where: {
      id: req.user.id
    },
    include: {
      roles: {
        where: {
          isActive: true
        }
      }
    }
  });

  if (!user || user.deletedAt) {
    res.status(401).json({ message: "Unauthorized" });
    return;
  }

  if (user.roles.some((userRole) => userRole.role === role)) {
    await createAuthenticatedSession(user.id, user.roles.map((item) => item.role), res);
    res.status(200).json({
      message: `${role.replace(/_/g, " ")} access is already active on this account.`,
      user: serializeAuthUser(user)
    });
    return;
  }

  const updatedUser = await prisma.$transaction(async (tx) => {
    const existingRole = await tx.userRole.findFirst({
      where: {
        userId: req.user!.id,
        role
      }
    });

    if (existingRole) {
      await tx.userRole.update({
        where: {
          id: existingRole.id
        },
        data: {
          isActive: true,
          revokedAt: null,
          grantedAt: new Date()
        }
      });
    } else {
      await tx.userRole.create({
        data: {
          userId: req.user!.id,
          role
        }
      });
    }

    return tx.user.findUniqueOrThrow({
      where: {
        id: req.user!.id
      },
      include: {
        roles: {
          where: {
            isActive: true
          }
        }
      }
    });
  });

  await prisma.refreshToken.updateMany({
    where: {
      userId: updatedUser.id,
      revokedAt: null
    },
    data: {
      revokedAt: new Date()
    }
  });

  await createAuthenticatedSession(updatedUser.id, updatedUser.roles.map((item) => item.role), res);
  res.status(200).json({
    message: `${role.replace(/_/g, " ")} access is now active on this account.`,
    user: serializeAuthUser(updatedUser)
  });
}

export async function changePassword(req: Request, res: Response): Promise<void> {
  if (!req.user) {
    res.status(401).json({ message: "Unauthorized" });
    return;
  }

  const parsed = changePasswordSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ message: "Invalid input", errors: parsed.error.flatten() });
    return;
  }

  const user = await prisma.user.findUnique({
    where: {
      id: req.user.id
    },
    include: {
      roles: {
        where: {
          isActive: true
        }
      }
    }
  });

  if (!user || user.deletedAt) {
    res.status(401).json({ message: "Unauthorized" });
    return;
  }

  const currentPasswordMatches = await bcrypt.compare(
    parsed.data.currentPassword,
    user.passwordHash
  );
  if (!currentPasswordMatches) {
    res.status(400).json({ message: "Current password is incorrect." });
    return;
  }

  const passwordHash = await bcrypt.hash(parsed.data.newPassword, BCRYPT_COST);
  await prisma.$transaction(async (tx) => {
    await tx.user.update({
      where: {
        id: user.id
      },
      data: {
        passwordHash
      }
    });

    await tx.refreshToken.updateMany({
      where: {
        userId: user.id,
        revokedAt: null
      },
      data: {
        revokedAt: new Date()
      }
    });
  });

  await createAuthenticatedSession(user.id, user.roles.map((item) => item.role), res);
  res.status(200).json({
    message: "Password changed successfully.",
    user: serializeAuthUser(user)
  });
}

export async function sendOtp(req: Request, res: Response): Promise<void> {
  const parsed = otpSendSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ message: "Invalid input", errors: parsed.error.flatten() });
    return;
  }
  const purpose = parsed.data.purpose;

  if (purpose === "VERIFY_PHONE") {
    const phone = normalizePhone(parsed.data.phone!);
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

    if (!isSmsDeliveryConfigured() && (!isEmailDeliveryConfigured() || !user)) {
      res.status(503).json({ message: "OTP delivery is temporarily unavailable." });
      return;
    }

    const otp = generateOtp();
    await storeOtp(phone, purpose, otp);

    const result = await deliverVerificationOtp({
      email: user?.email ?? "",
      name: user?.name ?? "BorrowBox member",
      phone,
      otp,
      requestId: req.requestId
    });

    logAuthDebug(
      `OTP delivery results for ${purpose} on ${phone}: sms=${result.smsDelivered}, email=${result.emailDelivered}`
    );

    if (!result.smsDelivered && !result.emailDelivered) {
      await clearOtpBestEffort(phone, "VERIFY_PHONE", req.requestId);
      res.status(502).json({ message: "We could not deliver your OTP. Please try again later." });
      return;
    }

    res.status(200).json({
      message: "OTP sent",
      ...getOtpExpiryResponse(),
      delivery: {
        sms: result.smsDelivered,
        email: result.emailDelivered
      }
    });
    return;
  }

  const email = normalizeEmail(parsed.data.email!);
  const user = await prisma.user.findFirst({
    where: {
      email: {
        equals: email,
        mode: "insensitive"
      },
      deletedAt: null
    },
    select: {
      name: true
    }
  });

  if (!user) {
    res.status(200).json({
      message: "If that email exists, a reset OTP was sent.",
      ...getOtpExpiryResponse(),
      delivery: {
        sms: false,
        email: false
      }
    });
    return;
  }

  if (!isEmailDeliveryConfigured()) {
    res.status(503).json({ message: "OTP delivery is temporarily unavailable." });
    return;
  }

  const otp = generateOtp();
  await storeOtp(email, purpose, otp);
  const emailDelivered = await deliverResetPasswordOtp({
    email,
    name: user.name,
    otp,
    requestId: req.requestId
  });

  logAuthDebug(
    `OTP delivery results for ${purpose} on ${email}: sms=false, email=${emailDelivered}`
  );

  if (!emailDelivered) {
    await clearOtpBestEffort(email, "RESET_PASSWORD", req.requestId);
    res.status(502).json({ message: "We could not deliver your OTP. Please try again later." });
    return;
  }

  res.status(200).json({
    message: "If that email exists, a reset OTP was sent.",
    ...getOtpExpiryResponse(),
    delivery: {
      sms: false,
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
  const purpose = parsed.data.purpose;
  const otp = parsed.data.otp;
  const recipient = purpose === "VERIFY_PHONE"
    ? normalizePhone(parsed.data.phone!)
    : normalizeEmail(parsed.data.email!);

  const valid = await verifyOtp(recipient, purpose, otp);
  if (!valid) {
    res.status(400).json({ message: "Invalid or expired OTP" });
    return;
  }

  if (purpose === "VERIFY_PHONE") {
    const user = await prisma.user.findFirst({ where: { phone: recipient, deletedAt: null } });
    if (user) {
      await prisma.user.update({
        where: { id: user.id },
        data: { isPhoneVerified: true }
      });
    }

    res.status(200).json({ message: "Phone verified" });
    return;
  }

  res.status(200).json({ message: "OTP verified" });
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
    const otp = generateOtp();
    await storeOtp(email, "RESET_PASSWORD", otp);
    let emailDispatched = false;
    let adminFallbackCreated = false;

    if (isEmailDeliveryConfigured()) {
      emailDispatched = await deliverResetPasswordOtp({
        email,
        name: user.name,
        otp,
        requestId: req.requestId
      });
    }

    if (!emailDispatched) {
      await clearOtpBestEffort(email, "RESET_PASSWORD", req.requestId);
      await createAdminNotifications({
        type: NotificationType.SYSTEM,
        title: "Password reset support needed",
        body: `${user.name} requested a password reset, but email delivery is unavailable right now.`,
        metadata: {
          path: "/notifications",
          requestType: "PASSWORD_RESET_SUPPORT",
          userId: user.id,
          email: user.email,
          requestedAt: new Date().toISOString()
        },
        sentVia: ["IN_APP"]
      });
      adminFallbackCreated = true;
    }

    await prisma.auditLog.create({
      data: {
        actorId: user.id,
        action: "PASSWORD_RESET_REQUESTED",
        resourceType: "USER",
        resourceId: user.id,
        newValue: {
          emailDispatched,
          adminFallbackCreated
        },
        ipAddress: req.ip,
        userAgent: req.get("user-agent") ?? undefined
      }
    });
  }

  res.status(200).json({
    message:
      "If that email exists, a reset OTP was sent. If it does not arrive, contact BorrowBox support from that same email address.",
    ...getOtpExpiryResponse()
  });
}

export async function resetPassword(req: Request, res: Response): Promise<void> {
  const parsed = resetPasswordSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ message: "Invalid input", errors: parsed.error.flatten() });
    return;
  }

  const newPassword = parsed.data.newPassword;
  const passwordHash = await bcrypt.hash(newPassword, BCRYPT_COST);

  if ("email" in parsed.data) {
    const email = normalizeEmail(parsed.data.email);
    const valid = await verifyOtp(email, "RESET_PASSWORD", parsed.data.otp);

    if (!valid) {
      res.status(400).json({ message: "Invalid or expired OTP" });
      return;
    }

    const user = await prisma.user.findFirst({
      where: {
        email: {
          equals: email,
          mode: "insensitive"
        },
        deletedAt: null
      }
    });

    if (!user) {
      res.status(400).json({ message: "Invalid or expired OTP" });
      return;
    }

    await prisma.user.update({
      where: { id: user.id },
      data: { passwordHash }
    });

    await prisma.refreshToken.updateMany({
      where: { userId: user.id },
      data: { revokedAt: new Date() }
    });

    res.status(200).json({ message: "Password reset successful" });
    return;
  }

  const { token } = parsed.data;

  const jwtSecret = process.env.JWT_SECRET;
  if (!jwtSecret) {
    throw new Error("JWT_SECRET is not configured");
  }
  let decoded: { userId: string; purpose?: string };
  try {
    decoded = jwt.verify(token, jwtSecret) as { userId: string; purpose?: string };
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
    user: serializeAuthUser(user)
  });
}
