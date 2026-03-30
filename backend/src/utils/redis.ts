import Redis from "ioredis";

import { logger } from "./logger";

const redisUrl = process.env.REDIS_URL || "redis://localhost:6379";
const usingDefaultLocalRedis = !process.env.REDIS_URL;
const loopbackHosts = new Set(["localhost", "127.0.0.1", "::1"]);

let hasLoggedUnavailable = false;

export const redis = new Redis(redisUrl, {
  lazyConnect: true,
  // Render can initialize the rate-limit Redis store before the socket is writable.
  // Keeping the offline queue enabled avoids a startup crash while the connection settles.
  enableOfflineQueue: true,
  maxRetriesPerRequest: null,
  connectTimeout: 2000,
  retryStrategy: (times) => Math.min(Math.max(times, 1) * 500, 5000)
});

export function isRedisReady(): boolean {
  return redis.status === "ready";
}

export function shouldUseRedisBackedFeatures(): boolean {
  if (!redisUrl || redisUrl === "REPLACE_ME") {
    return false;
  }

  if (process.env.NODE_ENV !== "production") {
    if (usingDefaultLocalRedis) {
      return false;
    }

    try {
      const parsedUrl = new URL(redisUrl);
      if (loopbackHosts.has(parsedUrl.hostname)) {
        return false;
      }
    } catch {
      return false;
    }
  }

  return true;
}

export async function ensureRedisConnection(): Promise<boolean> {
  if (!shouldUseRedisBackedFeatures()) {
    return false;
  }

  try {
    if (redis.status === "ready") {
      return true;
    }

    if (redis.status === "wait") {
      await redis.connect();
    } else {
      await redis.ping();
    }

    hasLoggedUnavailable = false;
    return true;
  } catch (error) {
    if (!hasLoggedUnavailable) {
      logger.warn("Redis unavailable; continuing with degraded local mode", {
        redisUrl,
        errorMessage: error instanceof Error ? error.message : String(error)
      });
      hasLoggedUnavailable = true;
    }

    return false;
  }
}

redis.on("error", (err) => {
  logger.warn("Redis connection error", {
    errorMessage: err.message
  });
});

redis.on("reconnecting", (delay: number) => {
  logger.warn("Redis reconnecting", {
    delayMs: delay
  });
});

redis.on("ready", () => {
  hasLoggedUnavailable = false;
  logger.info("Redis connection ready");
});
