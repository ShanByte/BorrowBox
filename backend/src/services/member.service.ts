import { DeliveryStatus, KycDocType, KycStatus, Prisma } from "@prisma/client";
import { z } from "zod";

import { getEffectivePlatformSettings } from "../utils/platform-settings";
import { prisma } from "../utils/prisma";
import { emitDeliveryUpdate } from "../utils/socket";
import { ServiceError } from "../utils/service-error";

type Actor = {
  id: string;
  roles: string[];
};

const ownedToolsQuerySchema = z.object({
  q: z.string().trim().min(1).optional(),
  approvalStatus: z.enum(["PENDING", "APPROVED", "REJECTED"]).optional(),
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(50).default(12)
});

const deliveryJobsQuerySchema = z.object({
  status: z
    .enum([
      "UNASSIGNED",
      "ASSIGNED",
      "PICKED_UP",
      "IN_TRANSIT",
      "DELIVERED",
      "RETURN_PICKED",
      "RETURNED"
    ])
    .optional()
});

const updateDeliveryStatusSchema = z.object({
  status: z.enum(["PICKED_UP", "IN_TRANSIT", "DELIVERED", "RETURN_PICKED", "RETURNED"])
});

const submitKycSchema = z.object({
  docType: z.nativeEnum(KycDocType),
  docNumber: z.string().trim().min(4).max(50),
  frontUrl: z.string().url(),
  backUrl: z.string().url().optional(),
  selfieUrl: z.string().url().optional()
});

const DELIVERY_TRANSITIONS: Partial<Record<DeliveryStatus, DeliveryStatus[]>> = {
  [DeliveryStatus.ASSIGNED]: [DeliveryStatus.PICKED_UP],
  [DeliveryStatus.PICKED_UP]: [DeliveryStatus.IN_TRANSIT],
  [DeliveryStatus.IN_TRANSIT]: [DeliveryStatus.DELIVERED],
  [DeliveryStatus.DELIVERED]: [DeliveryStatus.RETURN_PICKED],
  [DeliveryStatus.RETURN_PICKED]: [DeliveryStatus.RETURNED]
};

const IN_TRANSIT_DELIVERY_STATUSES: DeliveryStatus[] = [
  DeliveryStatus.PICKED_UP,
  DeliveryStatus.IN_TRANSIT,
  DeliveryStatus.RETURN_PICKED
];

function toNumber(value: Prisma.Decimal | number | null | undefined): number {
  if (value === null || value === undefined) {
    return 0;
  }

  return Number(value);
}

function roundCurrency(value: number): number {
  return Number(value.toFixed(2));
}

function getOwnerNetAmount(order: {
  toolPrice: Prisma.Decimal | number;
  platformFeeOwner: Prisma.Decimal | number;
}): number {
  return roundCurrency(toNumber(order.toolPrice) - toNumber(order.platformFeeOwner));
}

function buildMonthBuckets(count: number) {
  const formatter = new Intl.DateTimeFormat("en-IN", {
    month: "short",
    year: "numeric"
  });
  const current = new Date();
  current.setDate(1);
  current.setHours(0, 0, 0, 0);

  return Array.from({ length: count }, (_, index) => {
    const monthStart = new Date(current.getFullYear(), current.getMonth() - (count - 1 - index), 1);
    const nextMonthStart = new Date(monthStart.getFullYear(), monthStart.getMonth() + 1, 1);

    return {
      key: `${monthStart.getFullYear()}-${String(monthStart.getMonth() + 1).padStart(2, "0")}`,
      label: formatter.format(monthStart),
      start: monthStart,
      end: nextMonthStart
    };
  });
}

function ensureRole(actor: Actor, role: string): void {
  if (!actor.roles.includes(role)) {
    throw new ServiceError(403, "Forbidden");
  }
}

function ensureDeliveryTransition(currentStatus: DeliveryStatus, nextStatus: DeliveryStatus): void {
  const allowedNextStatuses = DELIVERY_TRANSITIONS[currentStatus] ?? [];

  if (!allowedNextStatuses.includes(nextStatus)) {
    throw new ServiceError(409, `Delivery status cannot move from ${currentStatus} to ${nextStatus}.`);
  }
}

export async function listOwnedTools(actor: Actor, query: unknown) {
  ensureRole(actor, "OWNER");

  const input = ownedToolsQuerySchema.parse(query);
  const where: Prisma.ToolWhereInput = {
    ownerId: actor.id,
    deletedAt: null,
    ...(input.approvalStatus ? { approvalStatus: input.approvalStatus } : {}),
    ...(input.q
      ? {
          OR: [
            {
              name: {
                contains: input.q,
                mode: "insensitive"
              }
            },
            {
              description: {
                contains: input.q,
                mode: "insensitive"
              }
            }
          ]
        }
      : {})
  };

  const [total, countsByStatus, tools] = await Promise.all([
    prisma.tool.count({ where }),
    prisma.tool.groupBy({
      by: ["approvalStatus"],
      where: {
        ownerId: actor.id,
        deletedAt: null
      },
      _count: {
        approvalStatus: true
      }
    }),
    prisma.tool.findMany({
      where,
      orderBy: {
        updatedAt: "desc"
      },
      skip: (input.page - 1) * input.limit,
      take: input.limit,
      include: {
        category: {
          select: {
            id: true,
            name: true
          }
        },
        images: {
          orderBy: [{ isPrimary: "desc" }, { orderIndex: "asc" }],
          take: 1,
          select: {
            url: true
          }
        },
        orders: {
          where: {
            status: {
              in: ["PENDING", "CONFIRMED", "ACTIVE", "COMPLETED", "DISPUTED"]
            }
          },
          select: {
            id: true,
            status: true
          }
        }
      }
    })
  ]);

  const summary = countsByStatus.reduce(
    (accumulator, item) => {
      accumulator[item.approvalStatus.toLowerCase() as "pending" | "approved" | "rejected"] =
        item._count.approvalStatus;
      return accumulator;
    },
    {
      pending: 0,
      approved: 0,
      rejected: 0
    }
  );

  return {
    items: tools.map((tool) => ({
      id: tool.id,
      name: tool.name,
      description: tool.description,
      city: tool.city,
      category: tool.category,
      approvalStatus: tool.approvalStatus,
      rejectionReason: tool.rejectionReason,
      isAvailable: tool.isAvailable,
      pricingMode: tool.pricingMode,
      slotLabel: tool.slotLabel,
      priceHourly: tool.priceHourly !== null ? toNumber(tool.priceHourly) : null,
      priceDaily: toNumber(tool.priceDaily),
      securityDeposit: toNumber(tool.securityDeposit),
      primaryImage: tool.images[0]?.url ?? null,
      activeOrdersCount: tool.orders.filter((order) =>
        ["PENDING", "CONFIRMED", "ACTIVE", "DISPUTED"].includes(order.status)
      ).length,
      completedOrdersCount: tool.orders.filter((order) => order.status === "COMPLETED").length,
      createdAt: tool.createdAt.toISOString(),
      updatedAt: tool.updatedAt.toISOString()
    })),
    summary: {
      total,
      ...summary
    },
    total,
    page: input.page,
    limit: input.limit,
    totalPages: Math.max(Math.ceil(total / input.limit), 1)
  };
}

export async function getOwnedTool(actor: Actor, toolId: string) {
  ensureRole(actor, "OWNER");

  const id = z.string().uuid().parse(toolId);
  const tool = await prisma.tool.findFirst({
    where: {
      id,
      ownerId: actor.id,
      deletedAt: null
    },
    include: {
      category: {
        select: {
          id: true,
          name: true,
          description: true
        }
      },
      images: {
        orderBy: [{ isPrimary: "desc" }, { orderIndex: "asc" }]
      },
      orders: {
        orderBy: {
          createdAt: "desc"
        },
        take: 10,
        include: {
          renter: {
            select: {
              id: true,
              name: true
            }
          }
        }
      }
    }
  });

  if (!tool) {
    throw new ServiceError(404, "Tool not found.");
  }

  return {
    id: tool.id,
    name: tool.name,
    description: tool.description,
    modelNumber: tool.modelNumber,
    sizeDescription: tool.sizeDescription,
    weightKg: tool.weightKg !== null ? toNumber(tool.weightKg) : null,
    condition: tool.condition,
    pricingMode: tool.pricingMode,
    slotLabel: tool.slotLabel,
    priceHourly: tool.priceHourly !== null ? toNumber(tool.priceHourly) : null,
    priceDaily: toNumber(tool.priceDaily),
    securityDeposit: toNumber(tool.securityDeposit),
    addressText: tool.addressText,
    city: tool.city,
    pincode: tool.pincode,
    latitude: toNumber(tool.latitude),
    longitude: toNumber(tool.longitude),
    isAvailable: tool.isAvailable,
    approvalStatus: tool.approvalStatus,
    rejectionReason: tool.rejectionReason,
    category: tool.category,
    images: tool.images.map((image) => ({
      id: image.id,
      url: image.url,
      isPrimary: image.isPrimary,
      orderIndex: image.orderIndex
    })),
    bookingHistory: tool.orders.map((order) => ({
      id: order.id,
      status: order.status,
      renter: order.renter,
      startDatetime: order.startDatetime.toISOString(),
      endDatetime: order.endDatetime.toISOString(),
      totalAmount: toNumber(order.totalAmount),
      createdAt: order.createdAt.toISOString()
    })),
    createdAt: tool.createdAt.toISOString(),
    updatedAt: tool.updatedAt.toISOString()
  };
}

export async function getOwnerOverview(actor: Actor) {
  ensureRole(actor, "OWNER");

  const [latestKyc, tools, orders] = await Promise.all([
    prisma.kycDocument.findFirst({
      where: {
        userId: actor.id
      },
      orderBy: {
        createdAt: "desc"
      },
      select: {
        id: true,
        status: true,
        rejectionReason: true,
        reviewedAt: true,
        createdAt: true
      }
    }),
    prisma.tool.findMany({
      where: {
        ownerId: actor.id,
        deletedAt: null
      },
      orderBy: {
        updatedAt: "desc"
      },
      include: {
        category: {
          select: {
            id: true,
            name: true
          }
        },
        images: {
          orderBy: [{ isPrimary: "desc" }, { orderIndex: "asc" }],
          take: 1,
          select: {
            url: true
          }
        },
        orders: {
          where: {
            status: {
              in: ["PENDING", "CONFIRMED", "ACTIVE", "COMPLETED", "DISPUTED"]
            }
          },
          select: {
            id: true,
            status: true
          }
        }
      }
    }),
    prisma.order.findMany({
      where: {
        ownerId: actor.id
      },
      orderBy: {
        createdAt: "desc"
      },
      select: {
        id: true,
        status: true,
        quantity: true,
        toolPrice: true,
        platformFeeOwner: true,
        totalAmount: true,
        startDatetime: true,
        endDatetime: true,
        createdAt: true,
        updatedAt: true,
        actualReturnDatetime: true,
        tool: {
          select: {
            id: true,
            name: true
          }
        },
        renter: {
          select: {
            id: true,
            name: true
          }
        },
        deliveryJob: {
          select: {
            status: true
          }
        }
      }
    })
  ]);

  const monthlyBuckets = buildMonthBuckets(6).map((bucket) => ({
    ...bucket,
    gross: 0,
    net: 0,
    completedOrders: 0
  }));

  orders
    .filter((order) => order.status === "COMPLETED")
    .forEach((order) => {
      const orderDate = order.actualReturnDatetime ?? order.updatedAt;
      const bucket = monthlyBuckets.find(
        (item) => orderDate >= item.start && orderDate < item.end
      );

      if (!bucket) {
        return;
      }

      bucket.gross += toNumber(order.toolPrice);
      bucket.net += getOwnerNetAmount(order);
      bucket.completedOrders += 1;
    });

  const grossBooked = orders
    .filter((order) => order.status !== "CANCELLED")
    .reduce((total, order) => total + toNumber(order.toolPrice), 0);
  const netEarnings = orders
    .filter((order) => order.status === "COMPLETED")
    .reduce((total, order) => total + getOwnerNetAmount(order), 0);
  const incomingRequests = orders.filter((order) => order.status === "PENDING");
  const activeRentals = orders.filter((order) =>
    ["CONFIRMED", "ACTIVE", "DISPUTED"].includes(order.status)
  );
  const summary = {
    totalListings: tools.length,
    approvedListings: tools.filter((tool) => tool.approvalStatus === "APPROVED").length,
    pendingListings: tools.filter((tool) => tool.approvalStatus === "PENDING").length,
    rejectedListings: tools.filter((tool) => tool.approvalStatus === "REJECTED").length,
    pausedListings: tools.filter(
      (tool) => tool.approvalStatus === "APPROVED" && !tool.isAvailable
    ).length,
    incomingRequests: incomingRequests.length,
    activeRentals: activeRentals.length,
    completedRentals: orders.filter((order) => order.status === "COMPLETED").length,
    grossBooked: roundCurrency(grossBooked),
    netEarnings: roundCurrency(netEarnings)
  };

  return {
    summary,
    kyc: {
      latestStatus: latestKyc?.status ?? "NOT_SUBMITTED",
      approved: latestKyc?.status === KycStatus.APPROVED,
      rejectionReason: latestKyc?.rejectionReason ?? null,
      reviewedAt: latestKyc?.reviewedAt?.toISOString() ?? null,
      createdAt: latestKyc?.createdAt.toISOString() ?? null
    },
    monthlyTrend: monthlyBuckets.map((bucket) => ({
      month: bucket.label,
      gross: roundCurrency(bucket.gross),
      net: roundCurrency(bucket.net),
      completedOrders: bucket.completedOrders
    })),
    recentListings: tools.slice(0, 4).map((tool) => ({
      id: tool.id,
      name: tool.name,
      city: tool.city,
      category: tool.category,
      approvalStatus: tool.approvalStatus,
      isAvailable: tool.isAvailable,
      pricingMode: tool.pricingMode,
      slotLabel: tool.slotLabel,
      priceHourly: tool.priceHourly !== null ? toNumber(tool.priceHourly) : null,
      priceDaily: toNumber(tool.priceDaily),
      primaryImage: tool.images[0]?.url ?? null,
      activeOrdersCount: tool.orders.filter((order) =>
        ["PENDING", "CONFIRMED", "ACTIVE", "DISPUTED"].includes(order.status)
      ).length,
      updatedAt: tool.updatedAt.toISOString()
    })),
    incomingRequests: incomingRequests.slice(0, 5).map((order) => ({
      id: order.id,
      status: order.status,
      quantity: order.quantity,
      tool: order.tool,
      renter: order.renter,
      totalAmount: toNumber(order.totalAmount),
      netAmount: getOwnerNetAmount(order),
      startDatetime: order.startDatetime.toISOString(),
      endDatetime: order.endDatetime.toISOString(),
      deliveryStatus: order.deliveryJob?.status ?? DeliveryStatus.UNASSIGNED,
      createdAt: order.createdAt.toISOString()
    }))
  };
}

export async function getOwnerEarnings(actor: Actor) {
  ensureRole(actor, "OWNER");

  const [orders, tools] = await Promise.all([
    prisma.order.findMany({
      where: {
        ownerId: actor.id
      },
      orderBy: {
        createdAt: "desc"
      },
      select: {
        id: true,
        status: true,
        quantity: true,
        toolPrice: true,
        platformFeeOwner: true,
        deliveryCharge: true,
        totalAmount: true,
        createdAt: true,
        updatedAt: true,
        startDatetime: true,
        endDatetime: true,
        actualReturnDatetime: true,
        tool: {
          select: {
            id: true,
            name: true
          }
        },
        renter: {
          select: {
            id: true,
            name: true
          }
        }
      }
    }),
    prisma.tool.findMany({
      where: {
        ownerId: actor.id,
        deletedAt: null
      },
      select: {
        id: true,
        name: true
      }
    })
  ]);

  const completedOrders = orders.filter((order) => order.status === "COMPLETED");
  const inFlightOrders = orders.filter((order) =>
    ["PENDING", "CONFIRMED", "ACTIVE", "DISPUTED"].includes(order.status)
  );
  const monthlyBuckets = buildMonthBuckets(6).map((bucket) => ({
    ...bucket,
    gross: 0,
    net: 0,
    orders: 0
  }));

  completedOrders.forEach((order) => {
    const orderDate = order.actualReturnDatetime ?? order.updatedAt;
    const bucket = monthlyBuckets.find(
      (item) => orderDate >= item.start && orderDate < item.end
    );

    if (!bucket) {
      return;
    }

    bucket.gross += toNumber(order.toolPrice);
    bucket.net += getOwnerNetAmount(order);
    bucket.orders += 1;
  });

  const toolPerformanceMap = new Map<
    string,
    {
      toolId: string;
      toolName: string;
      bookings: number;
      gross: number;
      net: number;
    }
  >();

  completedOrders.forEach((order) => {
    const existing =
      toolPerformanceMap.get(order.tool.id) ??
      {
        toolId: order.tool.id,
        toolName: order.tool.name,
        bookings: 0,
        gross: 0,
        net: 0
      };

    existing.bookings += 1;
    existing.gross += toNumber(order.toolPrice);
    existing.net += getOwnerNetAmount(order);
    toolPerformanceMap.set(order.tool.id, existing);
  });

  return {
    summary: {
      grossLifetime: roundCurrency(
        orders
          .filter((order) => order.status !== "CANCELLED")
          .reduce((total, order) => total + toNumber(order.toolPrice), 0)
      ),
      netLifetime: roundCurrency(
        completedOrders.reduce((total, order) => total + getOwnerNetAmount(order), 0)
      ),
      pendingClearance: roundCurrency(
        inFlightOrders.reduce((total, order) => total + getOwnerNetAmount(order), 0)
      ),
      completedPayouts: roundCurrency(
        completedOrders.reduce((total, order) => total + getOwnerNetAmount(order), 0)
      ),
      averageCompletedOrderValue: roundCurrency(
        completedOrders.length
          ? completedOrders.reduce((total, order) => total + getOwnerNetAmount(order), 0) /
              completedOrders.length
          : 0
      ),
      listingsCount: tools.length
    },
    monthlyTrend: monthlyBuckets.map((bucket) => ({
      month: bucket.label,
      gross: roundCurrency(bucket.gross),
      net: roundCurrency(bucket.net),
      orders: bucket.orders
    })),
    toolPerformance: Array.from(toolPerformanceMap.values())
      .map((tool) => ({
        ...tool,
        gross: roundCurrency(tool.gross),
        net: roundCurrency(tool.net),
        averageOrderValue: roundCurrency(tool.net / Math.max(tool.bookings, 1))
      }))
      .sort((left, right) => right.net - left.net)
      .slice(0, 6),
    recentPayouts: completedOrders.slice(0, 8).map((order) => ({
      orderId: order.id,
      tool: order.tool,
      renter: order.renter,
      grossAmount: toNumber(order.toolPrice),
      netAmount: getOwnerNetAmount(order),
      completedAt: (order.actualReturnDatetime ?? order.updatedAt).toISOString(),
      rentalWindow: {
        startDatetime: order.startDatetime.toISOString(),
        endDatetime: order.endDatetime.toISOString()
      }
    })),
    settlementQueue: inFlightOrders.slice(0, 8).map((order) => ({
      orderId: order.id,
      status: order.status,
      tool: order.tool,
      renter: order.renter,
      projectedNetAmount: getOwnerNetAmount(order),
      grossAmount: toNumber(order.toolPrice),
      createdAt: order.createdAt.toISOString(),
      rentalWindow: {
        startDatetime: order.startDatetime.toISOString(),
        endDatetime: order.endDatetime.toISOString()
      }
    }))
  };
}

export async function getMyDeliveryJobs(actor: Actor, query: unknown) {
  ensureRole(actor, "DELIVERY_AGENT");

  const input = deliveryJobsQuerySchema.parse(query);
  const jobs = await prisma.deliveryJob.findMany({
    where: {
      agentId: actor.id,
      ...(input.status ? { status: input.status } : {})
    },
    orderBy: {
      updatedAt: "desc"
    },
    include: {
      order: {
        select: {
          id: true,
          status: true,
          startDatetime: true,
          endDatetime: true,
          deliveryAddress: true,
          renter: {
            select: {
              id: true,
              name: true,
              phone: true
            }
          },
          owner: {
            select: {
              id: true,
              name: true,
              phone: true
            }
          },
          tool: {
            select: {
              id: true,
              name: true
            }
          }
        }
      }
    }
  });

  return {
    summary: {
      assigned: jobs.filter((job) => job.status === DeliveryStatus.ASSIGNED).length,
      inTransit: jobs.filter((job) => IN_TRANSIT_DELIVERY_STATUSES.includes(job.status)).length,
      completed: jobs.filter((job) => job.status === DeliveryStatus.RETURNED).length
    },
    items: jobs.map((job) => ({
      id: job.id,
      status: job.status,
      orderId: job.orderId,
      orderStatus: job.order.status,
      tool: job.order.tool,
      renter: job.order.renter,
      owner: job.order.owner,
      pickupAddress: job.pickupAddress,
      pickupLat: toNumber(job.pickupLat),
      pickupLng: toNumber(job.pickupLng),
      dropoffAddress: job.dropoffAddress,
      dropoffLat: toNumber(job.dropoffLat),
      dropoffLng: toNumber(job.dropoffLng),
      distanceKm: toNumber(job.distanceKm),
      charge: toNumber(job.charge),
      assignedAt: job.assignedAt?.toISOString() ?? null,
      pickedAt: job.pickedAt?.toISOString() ?? null,
      deliveredAt: job.deliveredAt?.toISOString() ?? null,
      returnedAt: job.returnedAt?.toISOString() ?? null,
      rentalWindow: {
        startDatetime: job.order.startDatetime.toISOString(),
        endDatetime: job.order.endDatetime.toISOString()
      },
      createdAt: job.createdAt.toISOString(),
      updatedAt: job.updatedAt.toISOString()
    }))
  };
}

export async function updateMyDeliveryJobStatus(
  actor: Actor,
  deliveryJobId: string,
  payload: unknown,
  ipAddress?: string,
  userAgent?: string
) {
  ensureRole(actor, "DELIVERY_AGENT");

  const id = z.string().uuid().parse(deliveryJobId);
  const input = updateDeliveryStatusSchema.parse(payload);

  const job = await prisma.deliveryJob.findFirst({
    where: {
      id,
      agentId: actor.id
    },
    include: {
      order: {
        select: {
          id: true,
          status: true
        }
      }
    }
  });

  if (!job) {
    throw new ServiceError(404, "Delivery job not found.");
  }

  ensureDeliveryTransition(job.status, input.status);

  const now = new Date();
  const result = await prisma.$transaction(async (tx) => {
    const updatedJob = await tx.deliveryJob.update({
      where: { id },
      data: {
        status: input.status,
        ...(input.status === DeliveryStatus.PICKED_UP && !job.pickedAt ? { pickedAt: now } : {}),
        ...(input.status === DeliveryStatus.DELIVERED && !job.deliveredAt
          ? { deliveredAt: now }
          : {}),
        ...(input.status === DeliveryStatus.RETURNED && !job.returnedAt ? { returnedAt: now } : {})
      }
    });

    let nextOrderStatus = job.order.status;

    if (input.status === DeliveryStatus.DELIVERED && job.order.status !== "ACTIVE") {
      await tx.order.update({
        where: { id: job.order.id },
        data: {
          status: "ACTIVE"
        }
      });
      nextOrderStatus = "ACTIVE";
    }

    if (input.status === DeliveryStatus.RETURNED) {
      await tx.order.update({
        where: { id: job.order.id },
        data: {
          status: "COMPLETED",
          actualReturnDatetime: now
        }
      });
      nextOrderStatus = "COMPLETED";
    }

    await tx.auditLog.create({
      data: {
        actorId: actor.id,
        action: "DELIVERY_STATUS_UPDATED_BY_AGENT",
        resourceType: "DELIVERY_JOB",
        resourceId: id,
        oldValue: {
          status: job.status,
          orderStatus: job.order.status
        },
        newValue: {
          status: input.status,
          orderStatus: nextOrderStatus
        },
        ipAddress,
        userAgent
      }
    });

    return {
      job: updatedJob,
      orderStatus: nextOrderStatus
    };
  });

  emitDeliveryUpdate({
    deliveryJobId: result.job.id,
    orderId: result.job.orderId,
    agentId: actor.id,
    status: result.job.status,
    updatedAt: result.job.updatedAt.toISOString()
  });

  return {
    id: result.job.id,
    status: result.job.status,
    orderStatus: result.orderStatus,
    pickedAt: result.job.pickedAt?.toISOString() ?? null,
    deliveredAt: result.job.deliveredAt?.toISOString() ?? null,
    returnedAt: result.job.returnedAt?.toISOString() ?? null
  };
}

export async function getMyKyc(actor: Actor) {
  const [settings, documents] = await Promise.all([
    getEffectivePlatformSettings(),
    prisma.kycDocument.findMany({
      where: {
        userId: actor.id
      },
      orderBy: {
        createdAt: "desc"
      },
      include: {
        reviewedBy: {
          select: {
            id: true,
            name: true,
            email: true
          }
        }
      }
    })
  ]);

  const latestDocument = documents[0] ?? null;

  return {
    requiredForRenting: settings.kycRequired,
    latestStatus: latestDocument?.status ?? "NOT_SUBMITTED",
    canSubmit:
      !latestDocument ||
      latestDocument.status === KycStatus.REJECTED,
    latestDocument: latestDocument
      ? {
          id: latestDocument.id,
          docType: latestDocument.docType,
          status: latestDocument.status,
          rejectionReason: latestDocument.rejectionReason,
          reviewedAt: latestDocument.reviewedAt?.toISOString() ?? null,
          reviewedBy: latestDocument.reviewedBy
            ? {
                id: latestDocument.reviewedBy.id,
                name: latestDocument.reviewedBy.name,
                email: latestDocument.reviewedBy.email
              }
            : null,
          createdAt: latestDocument.createdAt.toISOString()
        }
      : null,
    items: documents.map((document) => ({
      id: document.id,
      docType: document.docType,
      status: document.status,
      frontUrl: document.frontUrl,
      backUrl: document.backUrl,
      selfieUrl: document.selfieUrl,
      rejectionReason: document.rejectionReason,
      reviewedAt: document.reviewedAt?.toISOString() ?? null,
      reviewedBy: document.reviewedBy
        ? {
            id: document.reviewedBy.id,
            name: document.reviewedBy.name,
            email: document.reviewedBy.email
          }
        : null,
      createdAt: document.createdAt.toISOString()
    }))
  };
}

export async function submitMyKyc(
  actor: Actor,
  payload: unknown,
  ipAddress?: string,
  userAgent?: string
) {
  const input = submitKycSchema.parse(payload);
  const latestDocument = await prisma.kycDocument.findFirst({
    where: {
      userId: actor.id
    },
    orderBy: {
      createdAt: "desc"
    }
  });

  if (latestDocument?.status === KycStatus.PENDING) {
    throw new ServiceError(409, "Your previous KYC submission is still under review.");
  }

  if (latestDocument?.status === KycStatus.APPROVED) {
    throw new ServiceError(409, "Your KYC is already approved.");
  }

  const document = await prisma.$transaction(async (tx) => {
    const nextDocument = await tx.kycDocument.create({
      data: {
        userId: actor.id,
        docType: input.docType,
        docNumberEncrypted: input.docNumber,
        frontUrl: input.frontUrl,
        backUrl: input.backUrl,
        selfieUrl: input.selfieUrl,
        status: KycStatus.PENDING,
        reviewedById: null,
        reviewedAt: null,
        rejectionReason: null
      }
    });

    await tx.auditLog.create({
      data: {
        actorId: actor.id,
        action: "KYC_SUBMITTED",
        resourceType: "KYC_DOCUMENT",
        resourceId: nextDocument.id,
        oldValue: latestDocument
          ? {
              latestKycId: latestDocument.id,
              latestStatus: latestDocument.status
            }
          : Prisma.JsonNull,
        newValue: {
          docType: nextDocument.docType,
          status: nextDocument.status
        },
        ipAddress,
        userAgent
      }
    });

    return nextDocument;
  });

  return {
    id: document.id,
    docType: document.docType,
    status: document.status,
    createdAt: document.createdAt.toISOString()
  };
}
