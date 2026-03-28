import { Router } from "express";

import { prisma } from "../utils/prisma";
import { redis } from "../utils/redis";

const router = Router();

router.get("/", async (_req, res) => {
  const [dbResult, redisResult] = await Promise.allSettled([
    prisma.$queryRaw`SELECT 1`,
    redis.ping()
  ]);

  const dbStatus = dbResult.status === "fulfilled" ? "ok" : "error";
  const redisStatus =
    redisResult.status === "fulfilled" && redisResult.value === "PONG" ? "ok" : "error";
  const healthy = dbStatus === "ok" && redisStatus === "ok";

  res.status(healthy ? 200 : 503).json({
    status: healthy ? "ok" : "degraded",
    db: dbStatus,
    redis: redisStatus,
    timestamp: new Date().toISOString()
  });
});

export default router;
