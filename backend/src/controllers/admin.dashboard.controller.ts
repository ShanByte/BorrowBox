import { Prisma } from "@prisma/client";
import { Request, Response } from "express";

import { prisma } from "../utils/prisma";

const DAY_IN_MS = 24 * 60 * 60 * 1000;

function toNumber(value: Prisma.Decimal | number | null | undefined): number {
  if (value == null) {
    return 0;
  }

  return Number(value);
}

function getUtcDayStart(date: Date): Date {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
}

function getUtcWeekStart(date: Date): Date {
  const start = getUtcDayStart(date);
  const day = start.getUTCDay();
  const offset = day === 0 ? -6 : 1 - day;
  start.setUTCDate(start.getUTCDate() + offset);
  return start;
}

function addDays(date: Date, days: number): Date {
  return new Date(date.getTime() + days * DAY_IN_MS);
}

function toDateKey(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function clampPositiveInt(value: unknown, fallback: number, max: number): number {
  const parsed = Number(value);

  if (!Number.isFinite(parsed) || parsed <= 0) {
    return fallback;
  }

  return Math.min(Math.floor(parsed), max);
}

function calculateTrend(current: number, previous: number): number {
  if (previous === 0) {
    return current === 0 ? 0 : 100;
  }

  return Number((((current - previous) / previous) * 100).toFixed(1));
}

export async function getMetrics(_req: Request, res: Response): Promise<void> {
  const now = new Date();
  const todayStart = getUtcDayStart(now);
  const tomorrowStart = addDays(todayStart, 1);
  const yesterdayStart = addDays(todayStart, -1);

  const [
    totalUsers,
    activeRentals,
    pendingKyc,
    todayRevenueAggregate,
    yesterdayRevenueAggregate,
    usersCreatedToday,
    usersCreatedYesterday,
    rentalsCreatedToday,
    rentalsCreatedYesterday,
    pendingKycCreatedToday,
    pendingKycCreatedYesterday
  ] = await prisma.$transaction([
    prisma.user.count({
      where: { deletedAt: null }
    }),
    prisma.order.count({
      where: { status: "ACTIVE" }
    }),
    prisma.kycDocument.count({
      where: { status: "PENDING" }
    }),
    prisma.payment.aggregate({
      where: {
        status: "SUCCESS",
        type: { not: "REFUND" },
        createdAt: { gte: todayStart, lt: tomorrowStart }
      },
      _sum: { amount: true }
    }),
    prisma.payment.aggregate({
      where: {
        status: "SUCCESS",
        type: { not: "REFUND" },
        createdAt: { gte: yesterdayStart, lt: todayStart }
      },
      _sum: { amount: true }
    }),
    prisma.user.count({
      where: {
        deletedAt: null,
        createdAt: { gte: todayStart, lt: tomorrowStart }
      }
    }),
    prisma.user.count({
      where: {
        deletedAt: null,
        createdAt: { gte: yesterdayStart, lt: todayStart }
      }
    }),
    prisma.order.count({
      where: {
        createdAt: { gte: todayStart, lt: tomorrowStart }
      }
    }),
    prisma.order.count({
      where: {
        createdAt: { gte: yesterdayStart, lt: todayStart }
      }
    }),
    prisma.kycDocument.count({
      where: {
        status: "PENDING",
        createdAt: { gte: todayStart, lt: tomorrowStart }
      }
    }),
    prisma.kycDocument.count({
      where: {
        status: "PENDING",
        createdAt: { gte: yesterdayStart, lt: todayStart }
      }
    })
  ]);

  const todayRevenue = toNumber(todayRevenueAggregate._sum.amount);
  const yesterdayRevenue = toNumber(yesterdayRevenueAggregate._sum.amount);

  res.status(200).json({
    totalUsers,
    activeRentals,
    todayRevenue,
    pendingKyc,
    trends: {
      totalUsers: calculateTrend(usersCreatedToday, usersCreatedYesterday),
      activeRentals: calculateTrend(rentalsCreatedToday, rentalsCreatedYesterday),
      todayRevenue: calculateTrend(todayRevenue, yesterdayRevenue),
      pendingKyc: calculateTrend(pendingKycCreatedToday, pendingKycCreatedYesterday)
    }
  });
}

export async function getDailyRentals(req: Request, res: Response): Promise<void> {
  const days = clampPositiveInt(req.query.days, 30, 90);
  const todayStart = getUtcDayStart(new Date());
  const rangeStart = addDays(todayStart, -(days - 1));

  const orders = await prisma.order.findMany({
    where: {
      createdAt: { gte: rangeStart }
    },
    select: {
      createdAt: true
    }
  });

  const counts = new Map<string, number>();
  orders.forEach((order) => {
    const key = toDateKey(order.createdAt);
    counts.set(key, (counts.get(key) ?? 0) + 1);
  });

  const data = Array.from({ length: days }, (_, index) => {
    const date = addDays(rangeStart, index);
    const key = toDateKey(date);

    return {
      date: key,
      count: counts.get(key) ?? 0
    };
  });

  res.status(200).json(data);
}

export async function getWeeklyRevenue(req: Request, res: Response): Promise<void> {
  const weeks = clampPositiveInt(req.query.weeks, 12, 52);
  const currentWeekStart = getUtcWeekStart(new Date());
  const rangeStart = addDays(currentWeekStart, -((weeks - 1) * 7));

  const payments = await prisma.payment.findMany({
    where: {
      status: "SUCCESS",
      type: { not: "REFUND" },
      createdAt: { gte: rangeStart }
    },
    select: {
      amount: true,
      createdAt: true
    }
  });

  const totals = new Map<string, number>();
  payments.forEach((payment) => {
    const bucketStart = getUtcWeekStart(payment.createdAt);
    const key = toDateKey(bucketStart);

    totals.set(key, (totals.get(key) ?? 0) + toNumber(payment.amount));
  });

  const data = Array.from({ length: weeks }, (_, index) => {
    const weekStart = addDays(rangeStart, index * 7);
    const key = toDateKey(weekStart);

    return {
      week: weekStart.toLocaleDateString("en-IN", {
        month: "short",
        day: "numeric",
        timeZone: "UTC"
      }),
      amount: totals.get(key) ?? 0
    };
  });

  res.status(200).json(data);
}

export async function getSubscriptionSplit(_req: Request, res: Response): Promise<void> {
  const [totalUsers, subscribers] = await prisma.$transaction([
    prisma.user.count({
      where: { deletedAt: null }
    }),
    prisma.subscription.count({
      where: {
        status: "ACTIVE",
        expiresAt: { gte: new Date() }
      }
    })
  ]);

  res.status(200).json({
    subscribers,
    free: Math.max(totalUsers - subscribers, 0)
  });
}
