import {
  DeliveryStatus,
  KycDocType,
  KycStatus,
  NotificationType,
  OrderStatus,
  PricingMode,
  Prisma
} from "@prisma/client";
import { z } from "zod";

import { getEffectivePlatformSettings } from "../utils/platform-settings";
import { touchDeliveryPresence } from "../utils/delivery-presence";
import { protectKycDocumentNumber } from "../utils/kyc-document";
import { createAdminNotifications } from "../utils/notifications";
import { prisma } from "../utils/prisma";
import { normalizeToolPricing } from "../utils/rental-modes";
import { generateOtp, hashOtp } from "../utils/otp";
import { emitDeliveryUpdate } from "../utils/socket";
import { ServiceError } from "../utils/service-error";
import { fetchToolImageSuggestion } from "../utils/unsplash";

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
  status: z.enum(["PICKED_UP", "IN_TRANSIT", "DELIVERED", "RETURN_PICKED", "RETURNED"]),
  proofVideoUrl: z.string().url().optional(),
  confirmationOtp: z.string().trim().min(4).max(8).optional(),
  note: z.string().trim().min(3).max(500).optional()
});

const deliveryHistoryQuerySchema = z.object({
  limit: z.coerce.number().int().positive().max(50).default(20)
});

const updateDeliveryProfileSchema = z
  .object({
    isOnline: z.boolean().optional(),
    vehicleLabel: z.string().trim().min(2).max(100).optional(),
    coverageKm: z.coerce.number().int().min(1).max(100).optional(),
    currentLat: z.coerce.number().min(-90).max(90).nullable().optional(),
    currentLng: z.coerce.number().min(-180).max(180).nullable().optional()
  })
  .superRefine((value, ctx) => {
    const hasLatitude = value.currentLat !== undefined;
    const hasLongitude = value.currentLng !== undefined;

    if (hasLatitude !== hasLongitude) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "currentLat and currentLng must be provided together."
      });
    }
  });

const deliveryJobIdSchema = z.object({
  id: z.string().uuid()
});

const submitKycSchema = z.object({
  docType: z.nativeEnum(KycDocType),
  docNumber: z.string().trim().min(4).max(50),
  frontUrl: z.string().url(),
  backUrl: z.string().url().optional(),
  selfieUrl: z.string().url().optional(),
  resubmit: z.coerce.boolean().optional().default(false)
});

const toolImageSuggestionQuerySchema = z.object({
  q: z.string().trim().min(2).max(120),
  categoryName: z.string().trim().max(100).optional()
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

const ACTIVE_DELIVERY_STATUSES: DeliveryStatus[] = [
  DeliveryStatus.ASSIGNED,
  DeliveryStatus.PICKED_UP,
  DeliveryStatus.IN_TRANSIT,
  DeliveryStatus.DELIVERED,
  DeliveryStatus.RETURN_PICKED
];

const DELIVERY_HANDOFF_OTP_TTL_MS = 30 * 60 * 1000;
const DELIVERY_RETURN_OTP_TTL_MS = 30 * 60 * 1000;

function toNumber(value: Prisma.Decimal | number | null | undefined): number {
  if (value === null || value === undefined) {
    return 0;
  }

  return Number(value);
}

function roundCurrency(value: number): number {
  return Number(value.toFixed(2));
}

function maskAccountNumber(value: string | null | undefined): string | null {
  if (!value) {
    return null;
  }

  const clean = value.trim();
  if (clean.length <= 4) {
    return clean;
  }

  return `${"*".repeat(Math.max(clean.length - 4, 0))}${clean.slice(-4)}`;
}

function serializeToolPricing(tool: {
  pricingMode: PricingMode;
  dayPricingEnabled: boolean;
  hourlyPricingEnabled: boolean;
  slotPricingEnabled: boolean;
  dayRate: Prisma.Decimal | number | null;
  hourlyRate: Prisma.Decimal | number | null;
  slotRate: Prisma.Decimal | number | null;
  slotLabel: string | null;
  priceDaily: Prisma.Decimal | number;
  priceHourly: Prisma.Decimal | number | null;
}) {
  const pricing = normalizeToolPricing(tool);

  return {
    preferredMode: pricing.preferredMode,
    startingPrice: pricing.startingPrice,
    day: pricing.day,
    hour: pricing.hour,
    slot: pricing.slot,
    legacy: {
      pricingMode: pricing.preferredMode,
      priceDaily: pricing.day.rate ?? toNumber(tool.priceDaily),
      priceHourly: pricing.hour.rate ?? toNumber(tool.priceHourly),
      slotLabel: pricing.slot.slotLabel
    }
  };
}

function haversineKm(
  latitudeA: number,
  longitudeA: number,
  latitudeB: number,
  longitudeB: number
): number {
  const earthRadiusKm = 6371;
  const toRadians = (value: number) => (value * Math.PI) / 180;
  const deltaLat = toRadians(latitudeB - latitudeA);
  const deltaLng = toRadians(longitudeB - longitudeA);
  const latA = toRadians(latitudeA);
  const latB = toRadians(latitudeB);

  const a =
    Math.sin(deltaLat / 2) ** 2 +
    Math.cos(latA) * Math.cos(latB) * Math.sin(deltaLng / 2) ** 2;

  return earthRadiusKm * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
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

function getDeliveryTransitionDetails(status: DeliveryStatus) {
  switch (status) {
    case DeliveryStatus.UNASSIGNED:
      return null;
    case DeliveryStatus.ASSIGNED:
      return {
        nextStatus: DeliveryStatus.PICKED_UP,
        label: "Mark picked up",
        proofRequired: true,
        confirmationOtpRequired: false
      };
    case DeliveryStatus.PICKED_UP:
      return {
        nextStatus: DeliveryStatus.IN_TRANSIT,
        label: "Mark in transit",
        proofRequired: false,
        confirmationOtpRequired: false
      };
    case DeliveryStatus.IN_TRANSIT:
      return {
        nextStatus: DeliveryStatus.DELIVERED,
        label: "Mark delivered",
        proofRequired: true,
        confirmationOtpRequired: true
      };
    case DeliveryStatus.DELIVERED:
      return {
        nextStatus: DeliveryStatus.RETURN_PICKED,
        label: "Mark return picked",
        proofRequired: false,
        confirmationOtpRequired: false
      };
    case DeliveryStatus.RETURN_PICKED:
      return {
        nextStatus: DeliveryStatus.RETURNED,
        label: "Mark returned",
        proofRequired: true,
        confirmationOtpRequired: true
      };
    default:
      return null;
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
    items: tools.map((tool) => {
      const pricing = serializeToolPricing(tool);

      return {
        id: tool.id,
        name: tool.name,
        description: tool.description,
        city: tool.city,
        category: tool.category,
        approvalStatus: tool.approvalStatus,
        rejectionReason: tool.rejectionReason,
        isAvailable: tool.isAvailable,
        pricing,
        pricingMode: pricing.legacy.pricingMode,
        slotLabel: pricing.legacy.slotLabel,
        priceHourly: pricing.legacy.priceHourly,
        priceDaily: pricing.legacy.priceDaily,
        securityDeposit: toNumber(tool.securityDeposit),
        videoUrl: tool.videoUrl,
        primaryImage: tool.images[0]?.url ?? null,
        activeOrdersCount: tool.orders.filter((order) =>
          ["PENDING", "CONFIRMED", "ACTIVE", "DISPUTED"].includes(order.status)
        ).length,
        completedOrdersCount: tool.orders.filter((order) => order.status === "COMPLETED").length,
        createdAt: tool.createdAt.toISOString(),
        updatedAt: tool.updatedAt.toISOString()
      };
    }),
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
  const pricing = serializeToolPricing(tool);

  return {
    id: tool.id,
    name: tool.name,
    description: tool.description,
    modelNumber: tool.modelNumber,
    sizeDescription: tool.sizeDescription,
    weightKg: tool.weightKg !== null ? toNumber(tool.weightKg) : null,
    condition: tool.condition,
    pricing,
    pricingMode: pricing.legacy.pricingMode,
    slotLabel: pricing.legacy.slotLabel,
    priceHourly: pricing.legacy.priceHourly,
    priceDaily: pricing.legacy.priceDaily,
    securityDeposit: toNumber(tool.securityDeposit),
    videoUrl: tool.videoUrl,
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

export async function getToolImageSuggestion(actor: Actor, query: unknown) {
  ensureRole(actor, "OWNER");

  const input = toolImageSuggestionQuerySchema.parse(query);
  const suggestion = await fetchToolImageSuggestion(input.q, input.categoryName);

  return {
    suggestion
  };
}

export async function getOwnerOverview(actor: Actor) {
  ensureRole(actor, "OWNER");

  const [latestKyc, ownerBankDetail, tools, orders] = await Promise.all([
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
    prisma.ownerBankDetail.findUnique({
      where: {
        userId: actor.id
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
    payoutAccount: ownerBankDetail
      ? {
          ready: true,
          accountHolderName: ownerBankDetail.accountHolderName,
          bankName: ownerBankDetail.bankName,
          accountNumberMasked: maskAccountNumber(ownerBankDetail.accountNumber),
          ifscCode: ownerBankDetail.ifscCode,
          updatedAt: ownerBankDetail.updatedAt.toISOString()
        }
      : {
          ready: false,
          accountHolderName: null,
          bankName: null,
          accountNumberMasked: null,
          ifscCode: null,
          updatedAt: null
        },
    monthlyTrend: monthlyBuckets.map((bucket) => ({
      month: bucket.label,
      gross: roundCurrency(bucket.gross),
      net: roundCurrency(bucket.net),
      completedOrders: bucket.completedOrders
    })),
    recentListings: tools.slice(0, 4).map((tool) => {
      const pricing = serializeToolPricing(tool);

      return {
        id: tool.id,
        name: tool.name,
        city: tool.city,
        category: tool.category,
        approvalStatus: tool.approvalStatus,
        isAvailable: tool.isAvailable,
        pricing,
        pricingMode: pricing.legacy.pricingMode,
        slotLabel: pricing.legacy.slotLabel,
        priceHourly: pricing.legacy.priceHourly,
        priceDaily: pricing.legacy.priceDaily,
        videoUrl: tool.videoUrl,
        primaryImage: tool.images[0]?.url ?? null,
        activeOrdersCount: tool.orders.filter((order) =>
          ["PENDING", "CONFIRMED", "ACTIVE", "DISPUTED"].includes(order.status)
        ).length,
        updatedAt: tool.updatedAt.toISOString()
      };
    }),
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

const deliveryJobMemberInclude = {
  order: {
    select: {
      id: true,
      status: true,
      startDatetime: true,
      endDatetime: true,
      deliveryAddress: true,
      renterId: true,
      ownerId: true,
      renter: {
        select: {
          id: true,
          name: true,
          phone: true,
          email: true
        }
      },
      owner: {
        select: {
          id: true,
          name: true,
          phone: true,
          email: true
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
} satisfies Prisma.DeliveryJobInclude;

async function getDeliveryKycState(userId: string) {
  const latestKyc = await prisma.kycDocument.findFirst({
    where: {
      userId
    },
    orderBy: {
      createdAt: "desc"
    },
    select: {
      status: true,
      rejectionReason: true,
      reviewedAt: true,
      createdAt: true
    }
  });

  return {
    latestStatus: latestKyc?.status ?? "NOT_SUBMITTED",
    approved: latestKyc?.status === KycStatus.APPROVED,
    rejectionReason: latestKyc?.rejectionReason ?? null,
    reviewedAt: latestKyc?.reviewedAt?.toISOString() ?? null,
    createdAt: latestKyc?.createdAt.toISOString() ?? null
  };
}

async function getDeliveryProfileSnapshot(actorId: string) {
  await touchDeliveryPresence(actorId);

  const [user, kyc] = await Promise.all([
    prisma.user.findUnique({
      where: {
        id: actorId
      },
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        isDeliveryOnline: true,
        deliveryVehicleLabel: true,
        deliveryCoverageKm: true,
        deliveryCurrentLat: true,
        deliveryCurrentLng: true,
        deliveryLastSeenAt: true,
        deliveryJobsAsAgent: {
          where: {
            status: {
              in: ACTIVE_DELIVERY_STATUSES
            }
          },
          select: {
            id: true
          }
        }
      }
    }),
    getDeliveryKycState(actorId)
  ]);

  if (!user) {
    throw new ServiceError(404, "Delivery profile not found.");
  }

  return {
    id: user.id,
    name: user.name,
    email: user.email,
    phone: user.phone,
    isOnline: user.isDeliveryOnline,
    vehicleLabel: user.deliveryVehicleLabel ?? "",
    coverageKm: user.deliveryCoverageKm,
    currentLat: user.deliveryCurrentLat !== null ? toNumber(user.deliveryCurrentLat) : null,
    currentLng: user.deliveryCurrentLng !== null ? toNumber(user.deliveryCurrentLng) : null,
    lastSeenAt: user.deliveryLastSeenAt?.toISOString() ?? null,
    activeJobsCount: user.deliveryJobsAsAgent.length,
    kyc
  };
}

function getAgentCoordinates(profile: {
  currentLat: number | null;
  currentLng: number | null;
}) {
  if (profile.currentLat === null || profile.currentLng === null) {
    return null;
  }

  return {
    lat: profile.currentLat,
    lng: profile.currentLng
  };
}

function serializeDeliveryJob(
  job: Prisma.DeliveryJobGetPayload<{ include: typeof deliveryJobMemberInclude }>,
  options?: {
    distanceFromAgentKm?: number | null;
    canAccept?: boolean;
  }
) {
  const nextAction = getDeliveryTransitionDetails(job.status);

  return {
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
    proofVideoPickupUrl: job.proofVideoPickupUrl ?? null,
    proofVideoDeliveryUrl: job.proofVideoDeliveryUrl ?? null,
    proofVideoReturnUrl: job.proofVideoReturnUrl ?? null,
    rentalWindow: {
      startDatetime: job.order.startDatetime.toISOString(),
      endDatetime: job.order.endDatetime.toISOString()
    },
    distanceFromAgentKm:
      options?.distanceFromAgentKm === undefined ? null : options.distanceFromAgentKm,
    canAccept: options?.canAccept ?? false,
    nextAction: nextAction
      ? {
          status: nextAction.nextStatus,
          label: nextAction.label,
          proofRequired: nextAction.proofRequired,
          confirmationOtpRequired: nextAction.confirmationOtpRequired
        }
      : null,
    createdAt: job.createdAt.toISOString(),
    updatedAt: job.updatedAt.toISOString()
  };
}

function getDistanceFromAgent(
  profile: {
    currentLat: number | null;
    currentLng: number | null;
  },
  job: {
    pickupLat: Prisma.Decimal | number;
    pickupLng: Prisma.Decimal | number;
  }
) {
  const coordinates = getAgentCoordinates(profile);

  if (!coordinates) {
    return null;
  }

  return roundCurrency(
    haversineKm(
      coordinates.lat,
      coordinates.lng,
      toNumber(job.pickupLat),
      toNumber(job.pickupLng)
    )
  );
}

function buildDeliveryOtpExpiry(ttlMs: number) {
  return new Date(Date.now() + ttlMs);
}

export async function getDeliveryOverview(actor: Actor) {
  ensureRole(actor, "DELIVERY_AGENT");

  const profile = await getDeliveryProfileSnapshot(actor.id);
  const [agentJobs, availableJobs] = await Promise.all([
    prisma.deliveryJob.findMany({
      where: {
        agentId: actor.id
      },
      orderBy: {
        updatedAt: "desc"
      },
      include: deliveryJobMemberInclude
    }),
    prisma.deliveryJob.findMany({
      where: {
        agentId: null,
        status: DeliveryStatus.UNASSIGNED,
        order: {
          status: {
            in: [OrderStatus.CONFIRMED, OrderStatus.ACTIVE]
          }
        }
      },
      orderBy: {
        createdAt: "desc"
      },
      take: 6,
      include: deliveryJobMemberInclude
    })
  ]);

  const completedJobs = agentJobs.filter((job) => job.status === DeliveryStatus.RETURNED);
  const thisWeekStart = new Date();
  thisWeekStart.setDate(thisWeekStart.getDate() - 7);
  thisWeekStart.setHours(0, 0, 0, 0);
  const currentJob =
    agentJobs.find((job) => ACTIVE_DELIVERY_STATUSES.includes(job.status)) ?? null;

  return {
    profile,
    summary: {
      availableJobs: availableJobs.length,
      assignedJobs: agentJobs.filter((job) => job.status === DeliveryStatus.ASSIGNED).length,
      activeJobs: agentJobs.filter((job) => ACTIVE_DELIVERY_STATUSES.includes(job.status)).length,
      completedJobs: completedJobs.length,
      lifetimeEarnings: roundCurrency(
        completedJobs.reduce((total, job) => total + toNumber(job.charge), 0)
      ),
      thisWeekEarnings: roundCurrency(
        completedJobs
          .filter((job) => job.returnedAt && job.returnedAt >= thisWeekStart)
          .reduce((total, job) => total + toNumber(job.charge), 0)
      )
    },
    readiness: {
      canAcceptJobs: profile.kyc.approved && profile.isOnline,
      blockers: [
        ...(profile.kyc.approved ? [] : ["KYC approval is required before accepting jobs."]),
        ...(profile.isOnline ? [] : ["Turn on online mode so nearby jobs can be assigned to you."])
      ]
    },
    currentJob: currentJob ? serializeDeliveryJob(currentJob) : null,
    availableJobs: availableJobs.map((job) =>
      serializeDeliveryJob(job, {
        distanceFromAgentKm: getDistanceFromAgent(profile, job),
        canAccept: profile.kyc.approved && profile.isOnline
      })
    ),
    recentCompletions: completedJobs.slice(0, 5).map((job) => serializeDeliveryJob(job))
  };
}

export async function getAvailableDeliveryJobs(actor: Actor) {
  ensureRole(actor, "DELIVERY_AGENT");

  const profile = await getDeliveryProfileSnapshot(actor.id);
  const jobs = await prisma.deliveryJob.findMany({
    where: {
      agentId: null,
      status: DeliveryStatus.UNASSIGNED,
      order: {
        status: {
          in: [OrderStatus.CONFIRMED, OrderStatus.ACTIVE]
        }
      }
    },
    orderBy: {
      createdAt: "desc"
    },
    include: deliveryJobMemberInclude
  });

  const items = jobs
    .map((job) => ({
      job,
      distanceFromAgentKm: getDistanceFromAgent(profile, job)
    }))
    .sort((left, right) => {
      if (left.distanceFromAgentKm === null && right.distanceFromAgentKm === null) {
        return right.job.createdAt.getTime() - left.job.createdAt.getTime();
      }

      if (left.distanceFromAgentKm === null) {
        return 1;
      }

      if (right.distanceFromAgentKm === null) {
        return -1;
      }

      return left.distanceFromAgentKm - right.distanceFromAgentKm;
    });

  return {
    readiness: {
      canAcceptJobs: profile.kyc.approved && profile.isOnline,
      isOnline: profile.isOnline,
      kycApproved: profile.kyc.approved,
      coverageKm: profile.coverageKm
    },
    items: items.map(({ job, distanceFromAgentKm }) =>
      serializeDeliveryJob(job, {
        distanceFromAgentKm,
        canAccept: profile.kyc.approved && profile.isOnline
      })
    )
  };
}

export async function getDeliveryJobDetail(actor: Actor, deliveryJobId: string) {
  ensureRole(actor, "DELIVERY_AGENT");

  const { id } = deliveryJobIdSchema.parse({ id: deliveryJobId });
  const profile = await getDeliveryProfileSnapshot(actor.id);
  const job = await prisma.deliveryJob.findFirst({
    where: {
      id,
      OR: [{ agentId: actor.id }, { agentId: null, status: DeliveryStatus.UNASSIGNED }]
    },
    include: deliveryJobMemberInclude
  });

  if (!job) {
    throw new ServiceError(404, "Delivery job not found.");
  }

  const transition = getDeliveryTransitionDetails(job.status);

  return {
    profile,
    job: serializeDeliveryJob(job, {
      distanceFromAgentKm: getDistanceFromAgent(profile, job),
      canAccept: job.agentId === null && profile.kyc.approved && profile.isOnline
    }),
    guidance: transition
      ? {
          proofRequired: transition.proofRequired,
          confirmationOtpRequired: transition.confirmationOtpRequired
        }
      : {
          proofRequired: false,
          confirmationOtpRequired: false
        }
  };
}

export async function acceptDeliveryJob(
  actor: Actor,
  deliveryJobId: string,
  ipAddress?: string,
  userAgent?: string
) {
  ensureRole(actor, "DELIVERY_AGENT");

  const { id } = deliveryJobIdSchema.parse({ id: deliveryJobId });
  const profile = await getDeliveryProfileSnapshot(actor.id);

  if (!profile.kyc.approved) {
    throw new ServiceError(403, "KYC approval is required before accepting jobs.");
  }

  if (!profile.isOnline) {
    throw new ServiceError(409, "Turn on online mode before accepting delivery jobs.");
  }

  const handoffOtp = generateOtp();
  const handoffOtpExpiresAt = buildDeliveryOtpExpiry(DELIVERY_HANDOFF_OTP_TTL_MS);

  const result = await prisma.$transaction(
    async (tx) => {
      const existing = await tx.deliveryJob.findFirst({
        where: {
          id
        },
        include: deliveryJobMemberInclude
      });

      if (!existing) {
        throw new ServiceError(404, "Delivery job not found.");
      }

      if (existing.agentId) {
        throw new ServiceError(409, "Another delivery agent already accepted this job.");
      }

      if (existing.status !== DeliveryStatus.UNASSIGNED) {
        throw new ServiceError(409, "This delivery job is no longer available.");
      }

      const updatedJob = await tx.deliveryJob.update({
        where: {
          id
        },
        data: {
          agentId: actor.id,
          status: DeliveryStatus.ASSIGNED,
          assignedAt: new Date(),
          handoffOtpCode: handoffOtp,
          handoffOtpHash: hashOtp(handoffOtp),
          handoffOtpExpiresAt
        },
        include: deliveryJobMemberInclude
      });

      await tx.auditLog.create({
        data: {
          actorId: actor.id,
          action: "DELIVERY_JOB_ACCEPTED",
          resourceType: "DELIVERY_JOB",
          resourceId: id,
          oldValue: {
            status: existing.status,
            agentId: existing.agentId
          },
          newValue: {
            status: updatedJob.status,
            agentId: actor.id
          },
          ipAddress,
          userAgent
        }
      });

      return updatedJob;
    },
    {
      isolationLevel: Prisma.TransactionIsolationLevel.Serializable
    }
  );

  emitDeliveryUpdate({
    deliveryJobId: result.id,
    orderId: result.orderId,
    agentId: actor.id,
    status: result.status,
    updatedAt: result.updatedAt.toISOString()
  });

  return {
    message: "Delivery job accepted successfully.",
    handoffOtpExpiresAt: result.handoffOtpExpiresAt?.toISOString() ?? null,
    job: serializeDeliveryJob(result)
  };
}

export async function getMyDeliveryJobs(actor: Actor, query: unknown) {
  ensureRole(actor, "DELIVERY_AGENT");
  await touchDeliveryPresence(actor.id);

  const input = deliveryJobsQuerySchema.parse(query);
  const jobs = await prisma.deliveryJob.findMany({
    where: {
      agentId: actor.id,
      ...(input.status ? { status: input.status } : {})
    },
    orderBy: {
      updatedAt: "desc"
    },
    include: deliveryJobMemberInclude
  });

  return {
    summary: {
      assigned: jobs.filter((job) => job.status === DeliveryStatus.ASSIGNED).length,
      inTransit: jobs.filter((job) => IN_TRANSIT_DELIVERY_STATUSES.includes(job.status)).length,
      completed: jobs.filter((job) => job.status === DeliveryStatus.RETURNED).length
    },
    items: jobs.map((job) => serializeDeliveryJob(job))
  };
}

export async function getDeliveryHistory(actor: Actor, query: unknown) {
  ensureRole(actor, "DELIVERY_AGENT");
  await touchDeliveryPresence(actor.id);

  const input = deliveryHistoryQuerySchema.parse(query);
  const jobs = await prisma.deliveryJob.findMany({
    where: {
      agentId: actor.id,
      status: DeliveryStatus.RETURNED
    },
    orderBy: {
      returnedAt: "desc"
    },
    take: input.limit,
    include: deliveryJobMemberInclude
  });

  const totalEarnings = roundCurrency(
    jobs.reduce((total, job) => total + toNumber(job.charge), 0)
  );

  return {
    summary: {
      completedJobs: jobs.length,
      totalEarnings,
      averagePayout: roundCurrency(totalEarnings / Math.max(jobs.length, 1))
    },
    items: jobs.map((job) => serializeDeliveryJob(job))
  };
}

export async function getDeliveryEarnings(actor: Actor) {
  ensureRole(actor, "DELIVERY_AGENT");
  await touchDeliveryPresence(actor.id);

  const jobs = await prisma.deliveryJob.findMany({
    where: {
      agentId: actor.id,
      status: DeliveryStatus.RETURNED
    },
    orderBy: {
      returnedAt: "desc"
    },
    include: deliveryJobMemberInclude
  });

  const thisWeekStart = new Date();
  thisWeekStart.setDate(thisWeekStart.getDate() - 7);
  thisWeekStart.setHours(0, 0, 0, 0);
  const thisMonthStart = new Date();
  thisMonthStart.setDate(1);
  thisMonthStart.setHours(0, 0, 0, 0);
  const monthlyBuckets = buildMonthBuckets(6).map((bucket) => ({
    ...bucket,
    earnings: 0,
    jobs: 0
  }));

  jobs.forEach((job) => {
    if (!job.returnedAt) {
      return;
    }

    const bucket = monthlyBuckets.find(
      (item) => job.returnedAt && job.returnedAt >= item.start && job.returnedAt < item.end
    );

    if (!bucket) {
      return;
    }

    bucket.earnings += toNumber(job.charge);
    bucket.jobs += 1;
  });

  return {
    summary: {
      lifetimeEarnings: roundCurrency(jobs.reduce((total, job) => total + toNumber(job.charge), 0)),
      thisWeekEarnings: roundCurrency(
        jobs
          .filter((job) => job.returnedAt && job.returnedAt >= thisWeekStart)
          .reduce((total, job) => total + toNumber(job.charge), 0)
      ),
      thisMonthEarnings: roundCurrency(
        jobs
          .filter((job) => job.returnedAt && job.returnedAt >= thisMonthStart)
          .reduce((total, job) => total + toNumber(job.charge), 0)
      ),
      completedJobs: jobs.length,
      averagePayout: roundCurrency(
        jobs.reduce((total, job) => total + toNumber(job.charge), 0) / Math.max(jobs.length, 1)
      )
    },
    monthlyTrend: monthlyBuckets.map((bucket) => ({
      month: bucket.label,
      earnings: roundCurrency(bucket.earnings),
      jobs: bucket.jobs
    })),
    recentPayouts: jobs.slice(0, 8).map((job) => serializeDeliveryJob(job))
  };
}

export async function getDeliveryProfile(actor: Actor) {
  ensureRole(actor, "DELIVERY_AGENT");
  return getDeliveryProfileSnapshot(actor.id);
}

export async function updateDeliveryProfile(
  actor: Actor,
  payload: unknown,
  ipAddress?: string,
  userAgent?: string
) {
  ensureRole(actor, "DELIVERY_AGENT");

  const input = updateDeliveryProfileSchema.parse(payload);
  const now = new Date();
  await prisma.$transaction(async (tx) => {
    const currentUser = await tx.user.findUnique({
      where: {
        id: actor.id
      },
      select: {
        isDeliveryOnline: true,
        deliveryVehicleLabel: true,
        deliveryCoverageKm: true,
        deliveryCurrentLat: true,
        deliveryCurrentLng: true
      }
    });

    if (!currentUser) {
      throw new ServiceError(404, "Delivery profile not found.");
    }

    await tx.user.update({
      where: {
        id: actor.id
      },
      data: {
        ...(input.isOnline !== undefined ? { isDeliveryOnline: input.isOnline } : {}),
        ...(input.vehicleLabel !== undefined ? { deliveryVehicleLabel: input.vehicleLabel } : {}),
        ...(input.coverageKm !== undefined ? { deliveryCoverageKm: input.coverageKm } : {}),
        ...(input.currentLat !== undefined
          ? {
              deliveryCurrentLat: input.currentLat,
              deliveryCurrentLng: input.currentLng ?? null
            }
          : {}),
        deliveryLastSeenAt: now
      }
    });

    await tx.auditLog.create({
      data: {
        actorId: actor.id,
        action: "DELIVERY_PROFILE_UPDATED",
        resourceType: "USER",
        resourceId: actor.id,
        oldValue: {
          isOnline: currentUser.isDeliveryOnline,
          vehicleLabel: currentUser.deliveryVehicleLabel,
          coverageKm: currentUser.deliveryCoverageKm,
          currentLat:
            currentUser.deliveryCurrentLat !== null ? toNumber(currentUser.deliveryCurrentLat) : null,
          currentLng:
            currentUser.deliveryCurrentLng !== null ? toNumber(currentUser.deliveryCurrentLng) : null
        },
        newValue: {
          isOnline: input.isOnline ?? currentUser.isDeliveryOnline,
          vehicleLabel: input.vehicleLabel ?? currentUser.deliveryVehicleLabel,
          coverageKm: input.coverageKm ?? currentUser.deliveryCoverageKm,
          currentLat:
            input.currentLat !== undefined
              ? input.currentLat
              : currentUser.deliveryCurrentLat !== null
                ? toNumber(currentUser.deliveryCurrentLat)
                : null,
          currentLng:
            input.currentLng !== undefined
              ? input.currentLng
              : currentUser.deliveryCurrentLng !== null
                ? toNumber(currentUser.deliveryCurrentLng)
                : null
        },
        ipAddress,
        userAgent
      }
    });
  });

  return getDeliveryProfileSnapshot(actor.id);
}

export async function updateMyDeliveryJobStatus(
  actor: Actor,
  deliveryJobId: string,
  payload: unknown,
  ipAddress?: string,
  userAgent?: string
) {
  ensureRole(actor, "DELIVERY_AGENT");
  await touchDeliveryPresence(actor.id);

  const { id } = deliveryJobIdSchema.parse({ id: deliveryJobId });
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

  if (input.status === DeliveryStatus.PICKED_UP && !input.proofVideoUrl) {
    throw new ServiceError(400, "Pickup proof video URL is required.");
  }

  if (input.status === DeliveryStatus.DELIVERED) {
    if (!input.proofVideoUrl) {
      throw new ServiceError(400, "Delivery proof video URL is required.");
    }

    if (!input.confirmationOtp) {
      throw new ServiceError(400, "Delivery confirmation OTP is required.");
    }

    if (!job.handoffOtpHash || !job.handoffOtpCode || !job.handoffOtpExpiresAt) {
      throw new ServiceError(409, "Delivery confirmation code is not ready yet.");
    }

    if (job.handoffOtpExpiresAt.getTime() < Date.now()) {
      throw new ServiceError(410, "Delivery confirmation OTP has expired.");
    }

    if (hashOtp(input.confirmationOtp) !== job.handoffOtpHash) {
      throw new ServiceError(400, "Invalid delivery confirmation OTP.");
    }
  }

  if (input.status === DeliveryStatus.RETURNED) {
    if (!input.proofVideoUrl) {
      throw new ServiceError(400, "Return proof video URL is required.");
    }

    if (!input.confirmationOtp) {
      throw new ServiceError(400, "Owner return confirmation OTP is required.");
    }

    if (!job.returnOtpHash || !job.returnOtpCode || !job.returnOtpExpiresAt) {
      throw new ServiceError(409, "Owner return confirmation code is not ready yet.");
    }

    if (job.returnOtpExpiresAt.getTime() < Date.now()) {
      throw new ServiceError(410, "Owner return confirmation OTP has expired.");
    }

    if (hashOtp(input.confirmationOtp) !== job.returnOtpHash) {
      throw new ServiceError(400, "Invalid owner return confirmation OTP.");
    }
  }

  const now = new Date();
  const returnOtp = input.status === DeliveryStatus.DELIVERED ? generateOtp() : null;
  const returnOtpExpiresAt =
    input.status === DeliveryStatus.DELIVERED
      ? buildDeliveryOtpExpiry(DELIVERY_RETURN_OTP_TTL_MS)
      : null;

  const result = await prisma.$transaction(async (tx) => {
    const updatedJob = await tx.deliveryJob.update({
      where: { id },
      data: {
        status: input.status,
        ...(input.status === DeliveryStatus.PICKED_UP && !job.pickedAt
          ? {
              pickedAt: now,
              proofVideoPickupUrl: input.proofVideoUrl
            }
          : {}),
        ...(input.status === DeliveryStatus.DELIVERED && !job.deliveredAt
          ? {
              deliveredAt: now,
              proofVideoDeliveryUrl: input.proofVideoUrl,
              handoffOtpCode: null,
              handoffOtpHash: null,
              handoffOtpExpiresAt: null,
              returnOtpCode: returnOtp,
              returnOtpHash: returnOtp ? hashOtp(returnOtp) : null,
              returnOtpExpiresAt
            }
          : {}),
        ...(input.status === DeliveryStatus.RETURNED && !job.returnedAt
          ? {
              returnedAt: now,
              proofVideoReturnUrl: input.proofVideoUrl,
              returnOtpCode: null,
              returnOtpHash: null,
              returnOtpExpiresAt: null
            }
          : {})
      }
    });

    let nextOrderStatus = job.order.status;

    if (input.status === DeliveryStatus.DELIVERED && job.order.status !== OrderStatus.ACTIVE) {
      await tx.order.update({
        where: { id: job.order.id },
        data: {
          status: OrderStatus.ACTIVE
        }
      });
      nextOrderStatus = OrderStatus.ACTIVE;
    }

    if (input.status === DeliveryStatus.RETURNED) {
      await tx.order.update({
        where: { id: job.order.id },
        data: {
          status: OrderStatus.COMPLETED,
          actualReturnDatetime: now
        }
      });
      nextOrderStatus = OrderStatus.COMPLETED;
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
          orderStatus: nextOrderStatus,
          note: input.note ?? null
        },
        ipAddress,
        userAgent
      }
    });

    return {
      job: updatedJob,
      orderStatus: nextOrderStatus,
      returnOtpExpiresAt: returnOtpExpiresAt?.toISOString() ?? null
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
    returnedAt: result.job.returnedAt?.toISOString() ?? null,
    returnOtpExpiresAt: result.returnOtpExpiresAt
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
    canCreateNewSubmission: latestDocument?.status === KycStatus.APPROVED,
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

  if (latestDocument?.status === KycStatus.APPROVED && !input.resubmit) {
    throw new ServiceError(409, "Your KYC is already approved.");
  }

  const submitter = await prisma.user.findUnique({
    where: {
      id: actor.id
    },
    select: {
      name: true,
      email: true
    }
  });

  const document = await prisma.$transaction(async (tx) => {
    const nextDocument = await tx.kycDocument.create({
      data: {
        userId: actor.id,
        docType: input.docType,
        docNumberEncrypted: protectKycDocumentNumber(input.docNumber),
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

  await createAdminNotifications({
    type: NotificationType.KYC,
    title: "KYC pending review",
    body: `${submitter?.name ?? "A member"} submitted a new KYC document for review.`,
    metadata: {
      path: "/admin/kyc",
      kycId: document.id,
      userId: actor.id,
      ...(submitter?.email ? { userEmail: submitter.email } : {})
    },
    excludeUserId: actor.id
  });

  return {
    id: document.id,
    docType: document.docType,
    status: document.status,
    reviewedAt: document.reviewedAt?.toISOString() ?? null,
    createdAt: document.createdAt.toISOString()
  };
}
