import { Router } from "express";

import { prisma } from "../utils/prisma";
import { redis } from "../utils/redis";

const router = Router();

export async function pingHandler(_req: Parameters<typeof router.get>[1], res: any) {
  res.status(200).json({
    status: "ok",
    message: "pong",
    timestamp: new Date().toISOString()
  });
}

router.get("/", async (_req, res) => {
  const [dbResult, redisResult] = await Promise.allSettled([
    prisma.$queryRaw`SELECT 1`,
    redis.ping()
  ]);

  const dbStatus = dbResult.status === "fulfilled" ? "ok" : "error";
  const redisStatus =
    redisResult.status === "fulfilled" && redisResult.value === "PONG" ? "ok" : "error";
  const ready = dbStatus === "ok";
  const status = ready && redisStatus === "ok" ? "ok" : "degraded";

  res.status(ready ? 200 : 503).json({
    status,
    db: dbStatus,
    redis: redisStatus,
    timestamp: new Date().toISOString()
  });
});

router.get("/ping", pingHandler);

export default router;
