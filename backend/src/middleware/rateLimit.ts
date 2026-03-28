import { Request } from "express";
import rateLimit from "express-rate-limit";
import { RedisStore, type RedisReply } from "rate-limit-redis";

import { redis } from "../utils/redis";
import { verifyAccessToken } from "../utils/jwt";

const useRedis = process.env.REDIS_URL && process.env.REDIS_URL !== "REPLACE_ME";
const ACCESS_TOKEN_COOKIE = "accessToken";

function createStore(prefix: string) {
  if (!useRedis) return undefined;
  return new RedisStore({
    sendCommand: (command: string, ...args: string[]) =>
      redis.call(command, ...args) as Promise<RedisReply>,
    prefix: `rl:${prefix}:`
  });
}

const loginStore = createStore("login");
const otpStore = createStore("otp");
const globalStore = createStore("global");

function getGlobalRateLimitKey(req: Request) {
  const accessToken = req.cookies?.[ACCESS_TOKEN_COOKIE];

  if (typeof accessToken === "string" && accessToken.length > 0) {
    try {
      const payload = verifyAccessToken(accessToken);
      return `user:${payload.userId}`;
    } catch {
      // Fall back to IP-based throttling for missing or invalid auth cookies.
    }
  }

  return `ip:${req.ip ?? "anon"}`;
}

export const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 5,
  standardHeaders: true,
  legacyHeaders: false,
  passOnStoreError: true,
  store: loginStore,
  message: { message: "Too many login attempts. Try again later." }
});

export const otpLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 3,
  standardHeaders: true,
  legacyHeaders: false,
  passOnStoreError: true,
  store: otpStore,
  message: { message: "Too many OTP requests. Try again later." }
});

export const globalLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 100,
  standardHeaders: true,
  legacyHeaders: false,
  passOnStoreError: true,
  store: globalStore,
  message: { message: "Too many requests. Slow down." },
  keyGenerator: getGlobalRateLimitKey
});
