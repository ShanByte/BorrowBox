import Redis from "ioredis";

import { logger } from "./logger";

const redisUrl = process.env.REDIS_URL || "redis://localhost:6379";

export const redis = new Redis(redisUrl, {
  maxRetriesPerRequest: 3,
  retryStrategy: (times) => (times > 3 ? null : Math.min(times * 200, 2000))
});

redis.on("error", (err) => {
  logger.warn("Redis connection error", {
    errorMessage: err.message
  });
});
