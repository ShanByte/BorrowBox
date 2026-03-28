import Redis from "ioredis";

import { logger } from "./logger";

const redisUrl = process.env.REDIS_URL || "redis://localhost:6379";

export const redis = new Redis(redisUrl, {
  maxRetriesPerRequest: 1,
  connectTimeout: 2000,
  retryStrategy: (times) => Math.min(Math.max(times, 1) * 500, 5000)
});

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
  logger.info("Redis connection ready");
});
