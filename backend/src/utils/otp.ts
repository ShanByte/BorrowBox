import { createHmac, randomInt } from "crypto";

import { redis } from "./redis";

const OTP_TTL_SECONDS = 600;
const MAX_ATTEMPTS = 3;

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
  phone: string,
  purpose: string,
  otp: string
): Promise<void> {
  const key = `otp:${phone}:${purpose}`;
  const hash = hashOtp(otp);
  const value = JSON.stringify({ hash, attempts: 0 });
  await redis.setex(key, OTP_TTL_SECONDS, value);
}

export async function verifyOtp(
  phone: string,
  purpose: string,
  otp: string
): Promise<boolean> {
  const key = `otp:${phone}:${purpose}`;
  const raw = await redis.get(key);
  if (!raw) return false;

  const data = JSON.parse(raw) as { hash: string; attempts: number };
  if (data.attempts >= MAX_ATTEMPTS) return false;

  const inputHash = hashOtp(otp);
  if (data.hash !== inputHash) {
    data.attempts += 1;
    await redis.setex(key, OTP_TTL_SECONDS, JSON.stringify(data));
    return false;
  }

  await redis.del(key);
  return true;
}

export async function clearOtp(phone: string, purpose: string): Promise<void> {
  const key = `otp:${phone}:${purpose}`;
  await redis.del(key);
}
