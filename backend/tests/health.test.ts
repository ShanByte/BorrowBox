jest.mock("../src/utils/prisma", () => ({
  prisma: {
    $queryRaw: jest.fn().mockResolvedValue([{ result: 1 }]),
    $disconnect: jest.fn().mockResolvedValue(undefined)
  }
}));

jest.mock("../src/utils/redis", () => ({
  redis: {
    ping: jest.fn().mockResolvedValue("PONG"),
    quit: jest.fn().mockResolvedValue("OK")
  }
}));

import express from "express";
import request from "supertest";

import healthRoutes, { pingHandler } from "../src/routes/health.routes";
import { prisma } from "../src/utils/prisma";
import { redis } from "../src/utils/redis";

describe("health route", () => {
  const app = express();

  beforeAll(() => {
    app.get("/ping", pingHandler);
    app.use("/health", healthRoutes);
  });

  it("returns pong for the lightweight ping route", async () => {
    const response = await request(app).get("/ping");

    expect(response.status).toBe(200);
    expect(response.body.status).toBe("ok");
    expect(response.body.message).toBe("pong");
  });

  it("returns healthy status when db and redis respond", async () => {
    const response = await request(app).get("/health");

    expect(response.status).toBe(200);
    expect(response.body.status).toBe("ok");
    expect(response.body.db).toBe("ok");
    expect(response.body.redis).toBe("ok");
    expect(typeof response.body.timestamp).toBe("string");
  });

  it("returns degraded status when a dependency check fails", async () => {
    const redisMock = redis.ping as jest.Mock;

    redisMock.mockRejectedValueOnce(new Error("redis unavailable"));

    const response = await request(app).get("/health");

    expect(response.status).toBe(200);
    expect(response.body.status).toBe("degraded");
    expect(response.body.db).toBe("ok");
    expect(response.body.redis).toBe("error");
  });

  it("returns service unavailable when the database check fails", async () => {
    const dbMock = prisma.$queryRaw as jest.Mock;

    dbMock.mockRejectedValueOnce(new Error("db unavailable"));

    const response = await request(app).get("/health");

    expect(response.status).toBe(503);
    expect(response.body.status).toBe("degraded");
    expect(response.body.db).toBe("error");
    expect(response.body.redis).toBe("ok");
  });
});
