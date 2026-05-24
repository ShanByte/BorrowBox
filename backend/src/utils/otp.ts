import { createHmac, randomInt } from "crypto";

import { logError } from "./logger";
import { ensureRedisConnection, redis } from "./redis";
import { ServiceError } from "./service-error";

const OTP_TTL_SECONDS = 5 * 60;
const OTP_STORAGE_TIMEOUT_MS = 4000;
const MAX_ATTEMPTS = 3;

export function getOtpTtlSeconds(): number {
  return OTP_TTL_SECONDS;
}

function createOtpServiceUnavailableError(): ServiceError {
  return new ServiceError(503, "OTP service is temporarily unavailable. Please try again.");
}

function createTimeoutPromise(context: string): Promise<never> {
  return new Promise((_, reject) => {
    setTimeout(() => {
      reject(new Error(`Timed out while ${context}`));
    }, OTP_STORAGE_TIMEOUT_MS);
  });
}

async function runOtpRedisOperation<T>(
  operation: () => Promise<T>,
  context: string
): Promise<T> {
  let redisReady = false;

  try {
    redisReady = await Promise.race([
      ensureRedisConnection(),
      createTimeoutPromise(`connecting to Redis for ${context}`)
    ]);
  } catch (error) {
    logError("OTP Redis connection attempt failed", error, {
      context
    });
    throw createOtpServiceUnavailableError();
  }

  if (!redisReady) {
    throw createOtpServiceUnavailableError();
  }

  try {
    return await Promise.race([
      operation(),
      createTimeoutPromise(context)
    ]);
  } catch (error) {
    logError("OTP Redis operation failed", error, {
      context
    });
    throw createOtpServiceUnavailableError();
  }
}

function getHmacSecret(): string {
  return process.env.JWT_SECRET || "borrowbox-otp-fallback-secret";
}

export function generateOtp(): string {
  return randomInt(100000, 999999).toString();
}

export function hashOtp(otp: string): string {
  return createHmac("sha256", getHmacSecret()).update(otp).digest("hex");
}

export async function storeOtp(
  recipient: string,
  purpose: string,
  otp: string
): Promise<void> {
  const key = `otp:${recipient}:${purpose}`;
  const hash = hashOtp(otp);
  const value = JSON.stringify({ hash, attempts: 0 });
  await runOtpRedisOperation(
    () => redis.setex(key, OTP_TTL_SECONDS, value),
    `storing OTP for ${purpose}`
  );
}

export async function verifyOtp(
  recipient: string,
  purpose: string,
  otp: string
): Promise<boolean> {
  const key = `otp:${recipient}:${purpose}`;
  const raw = await runOtpRedisOperation(
    () => redis.get(key),
    `reading OTP for ${purpose}`
  );
  if (!raw) return false;

  const data = JSON.parse(raw) as { hash: string; attempts: number };
  if (data.attempts >= MAX_ATTEMPTS) return false;

  const inputHash = hashOtp(otp);
  if (data.hash !== inputHash) {
    data.attempts += 1;
    await runOtpRedisOperation(
      () => redis.setex(key, OTP_TTL_SECONDS, JSON.stringify(data)),
      `updating failed OTP attempt count for ${purpose}`
    );
    return false;
  }

  await runOtpRedisOperation(
    () => redis.del(key),
    `clearing verified OTP for ${purpose}`
  );
  return true;
}

export async function clearOtp(recipient: string, purpose: string): Promise<void> {
  const key = `otp:${recipient}:${purpose}`;
  await runOtpRedisOperation(
    () => redis.del(key),
    `clearing OTP for ${purpose}`
  );
}
