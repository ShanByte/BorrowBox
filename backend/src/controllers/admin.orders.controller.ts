import { Request, Response } from "express";

import { prisma } from "../utils/prisma";

function clampPositiveInt(value: unknown, fallback: number, max: number): number {
  const parsed = Number(value);

  if (!Number.isFinite(parsed) || parsed <= 0) {
    return fallback;
  }

  return Math.min(Math.floor(parsed), max);
}

export async function getAdminOrders(req: Request, res: Response): Promise<void> {
  const limit = clampPositiveInt(req.query.limit, 10, 50);
  const sort = String(req.query.sort ?? "createdAt:desc");
  const [field, direction] = sort.split(":");

  const orders = await prisma.order.findMany({
    take: limit,
    orderBy: {
      [field === "createdAt" ? "createdAt" : "createdAt"]: direction === "asc" ? "asc" : "desc"
    },
    select: {
      id: true,
      totalAmount: true,
      status: true,
      createdAt: true,
      tool: {
        select: {
          name: true
        }
      },
      renter: {
        select: {
          name: true
        }
      }
    }
  });

  res.status(200).json(
    orders.map((order) => ({
      id: order.id,
      tool: order.tool.name,
      renter: order.renter.name,
      amount: Number(order.totalAmount),
      status: order.status,
      createdAt: order.createdAt.toISOString()
    }))
  );
}
