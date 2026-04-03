import { DeliveryStatus, NotificationType, OrderStatus, PricingMode, Prisma, SubscriptionStatus } from "@prisma/client";
import { z } from "zod";

import {
  buildStructuredAddress,
  estimateCoordinatesFromAddress,
  normalizePincode
} from "../utils/location-estimate";
import { createUserNotifications } from "../utils/notifications";
import { getEffectivePlatformSettings } from "../utils/platform-settings";
import { prisma } from "../utils/prisma";
import {
  buildDailyRentalWindows,
  buildHourlyRentalWindows,
  buildSlotRentalWindows,
  countInclusiveUtcDays,
  getOrderBlockReason,
  getSelectedRentalDurationHours,
  getSlotDefinitionByKey,
  normalizeToolPricing,
  parseDateOnlyUtc,
  type SlotKey
} from "../utils/rental-modes";
import { ServiceError } from "../utils/service-error";
import { emitOrderChatMessage, emitOrderDisputeUpdate } from "../utils/socket";

type Actor = {
  id: string;
  roles: string[];
};

type ParsedDateRange = {
  start: Date;
  end: Date;
};

type PreparedOrderQuote = {
  tool: {
    id: string;
    ownerId: string;
    name: string;
    pricingMode: PricingMode;
    dayPricingEnabled: boolean;
    hourlyPricingEnabled: boolean;
    slotPricingEnabled: boolean;
    dayRate: Prisma.Decimal | null;
    hourlyRate: Prisma.Decimal | null;
    slotRate: Prisma.Decimal | null;
    slotLabel: string | null;
    priceHourly: Prisma.Decimal | null;
    priceDaily: Prisma.Decimal;
    securityDeposit: Prisma.Decimal;
    latitude: Prisma.Decimal;
    longitude: Prisma.Decimal;
  };
  selection: {
    pricingMode: PricingMode;
    slotKey: SlotKey | null;
    slotLabel: string | null;
    blockWindows: Array<{
      start: Date;
      end: Date;
    }>;
    startDatetime: Date;
    endDatetime: Date;
    rentalHours: number;
    rentalDays: number;
    slotCount: number;
    unitRate: number;
    unitLabel: string;
  };
  subscription: {
    active: boolean;
  };
  kyc: {
    approved: boolean;
    required: boolean;
  };
  priceBreakdown: {
    toolPrice: number;
    deliveryCharge: number;
    platformFeeRenter: number;
    platformFeeOwner: number;
    securityDeposit: number;
    totalAmount: number;
    distanceKm: number;
    subscriberDiscountApplied: boolean;
    pricingMode: PricingMode;
    unitRate: number;
    unitLabel: string;
    rentalHours: number;
    rentalDays: number;
    slotCount: number;
  };
};

const orderPayloadBaseSchema = z.object({
  toolId: z.string().uuid(),
  quantity: z.coerce.number().int().positive().max(20).default(1),
  deliveryAddress: z.string().trim().min(3).max(300),
  deliveryCity: z.string().trim().min(2).max(100),
  deliveryPincode: z.string().trim().min(4).max(12).transform((value) => normalizePincode(value)),
  deliveryNotes: z.string().trim().max(300).optional(),
  deliveryLat: z.coerce.number().min(-90).max(90).optional(),
  deliveryLng: z.coerce.number().min(-180).max(180).optional()
});

const createOrderSchema = z
  .intersection(
    orderPayloadBaseSchema,
    z.discriminatedUnion("pricingMode", [
      z.object({
        pricingMode: z.literal(PricingMode.DAILY),
        startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
        endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/)
      }),
      z.object({
        pricingMode: z.literal(PricingMode.HOURLY),
        startDatetime: z.coerce.date(),
        endDatetime: z.coerce.date()
      }),
      z.object({
        pricingMode: z.literal(PricingMode.SLOT_BASED),
        startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
        endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
        slotKey: z.enum(["MORNING", "AFTERNOON", "EVENING"])
      })
    ])
  )
  .superRefine((value, ctx) => {
    if (value.pricingMode === PricingMode.HOURLY && value.endDatetime <= value.startDatetime) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["endDatetime"],
        message: "endDatetime must be after startDatetime."
      });
    }

    if (
      (value.pricingMode === PricingMode.DAILY || value.pricingMode === PricingMode.SLOT_BASED) &&
      parseDateOnlyUtc(value.endDate) < parseDateOnlyUtc(value.startDate)
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["endDate"],
        message: "endDate must be on or after startDate."
      });
    }

    const hasLatitude = value.deliveryLat !== undefined;
    const hasLongitude = value.deliveryLng !== undefined;
    if (hasLatitude !== hasLongitude) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["deliveryLat"],
        message: "deliveryLat and deliveryLng must be provided together."
      });
    }
  });

function parseDateRangeInput(value: unknown): ParsedDateRange | unknown {
  if (value === undefined || value === null || value === "") {
    return undefined;
  }

  const tryBuildRange = (startValue: unknown, endValue: unknown): ParsedDateRange | undefined => {
    const start = new Date(String(startValue));
    const end = new Date(String(endValue));

    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
      return undefined;
    }

    return { start, end };
  };

  if (Array.isArray(value) && value.length === 2) {
    return tryBuildRange(value[0], value[1]);
  }

  if (typeof value === "object") {
    const range = value as Record<string, unknown>;
    return (
      tryBuildRange(range.start, range.end) ??
      tryBuildRange(range.from, range.to)
    );
  }

  if (typeof value === "string") {
    const separators = ["|", ",", "..", " to "];

    for (const separator of separators) {
      if (!value.includes(separator)) {
        continue;
      }

      const [start, end] = value.split(separator).map((part) => part.trim());

      if (start && end) {
        const parsed = tryBuildRange(start, end);
        if (parsed) {
          return parsed;
        }
      }
    }
  }

  return value;
}

const listOrdersSchema = z
  .object({
    status: z.nativeEnum(OrderStatus).optional(),
    statuses: z.preprocess((value) => {
      if (value === undefined || value === null || value === "") {
        return undefined;
      }

      const values = Array.isArray(value) ? value : String(value).split(",");
      return values.map((item) => String(item).trim()).filter(Boolean);
    }, z.array(z.nativeEnum(OrderStatus)).optional()),
    dateRange: z.preprocess(
      parseDateRangeInput,
      z
        .object({
          start: z.date(),
          end: z.date()
        })
        .optional()
    ),
    dateFrom: z.coerce.date().optional(),
    dateTo: z.coerce.date().optional(),
    renterId: z.string().uuid().optional(),
    ownerId: z.string().uuid().optional(),
    renterSearch: z.string().trim().min(1).optional(),
    toolSearch: z.string().trim().min(1).optional(),
    scope: z.enum(["owner", "renter", "all"]).optional(),
    page: z.coerce.number().int().positive().default(1),
    limit: z.coerce.number().int().positive().max(100).default(20)
  })
  .superRefine((value, ctx) => {
    if ((value.dateFrom && !value.dateTo) || (!value.dateFrom && value.dateTo)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["dateFrom"],
        message: "dateFrom and dateTo must be provided together."
      });
    }

    if (value.dateFrom && value.dateTo && value.dateTo < value.dateFrom) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["dateTo"],
        message: "dateTo must be on or after dateFrom."
      });
    }

    if (value.dateRange && value.dateRange.end < value.dateRange.start) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["dateRange"],
        message: "dateRange end must be on or after dateRange start."
      });
    }

    if (
      value.dateRange &&
      value.dateFrom &&
      value.dateTo &&
      (value.dateRange.start.getTime() !== value.dateFrom.getTime() ||
        value.dateRange.end.getTime() !== value.dateTo.getTime())
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["dateRange"],
        message: "dateRange conflicts with dateFrom/dateTo."
      });
    }
  });

const cancelOrderSchema = z.object({
  reason: z.string().trim().min(5).max(500)
});

const disputeResolutionSchema = z.object({
  resolution: z.enum(["RENTER", "OWNER"]),
  notes: z.string().trim().min(1).max(1000)
});

function toNumber(value: Prisma.Decimal | number | null | undefined): number {
  if (value === null || value === undefined) {
    return 0;
  }

  return Number(value);
}

function roundCurrency(value: number): number {
  return Number(value.toFixed(2));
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

function getDeliveryCharge(
  distanceKm: number,
  settings: {
    deliveryBaseCharge: number;
    deliveryBaseDistanceKm: number;
    deliveryPerKmRate: number;
  }
): number {
  if (distanceKm <= settings.deliveryBaseDistanceKm) {
    return settings.deliveryBaseCharge;
  }

  return roundCurrency(
    settings.deliveryBaseCharge +
      (distanceKm - settings.deliveryBaseDistanceKm) * settings.deliveryPerKmRate
  );
}

function overlaps(left: { start: Date; end: Date }, right: { startDate: Date; endDate: Date }) {
  return left.start < right.endDate && left.end > right.startDate;
}

function resolveDeliveryCoordinates(input: z.infer<typeof createOrderSchema>) {
  if (input.deliveryLat !== undefined && input.deliveryLng !== undefined) {
    return {
      latitude: input.deliveryLat,
      longitude: input.deliveryLng
    };
  }

  return estimateCoordinatesFromAddress({
    addressText: input.deliveryAddress,
    city: input.deliveryCity,
    pincode: input.deliveryPincode
  });
}

function getStructuredDeliveryAddress(input: z.infer<typeof createOrderSchema>): string {
  return buildStructuredAddress({
    addressText: input.deliveryAddress,
    city: input.deliveryCity,
    pincode: input.deliveryPincode,
    note: input.deliveryNotes
  });
}

function resolveRentalSelection(
  tool: PreparedOrderQuote["tool"],
  input: z.infer<typeof createOrderSchema>
): PreparedOrderQuote["selection"] {
  const pricing = normalizeToolPricing(tool);

  if (input.pricingMode === PricingMode.DAILY) {
    if (!pricing.day.enabled || pricing.day.rate === null) {
      throw new ServiceError(400, "This listing does not offer day pricing.");
    }

    const startDate = parseDateOnlyUtc(input.startDate);
    const endDate = parseDateOnlyUtc(input.endDate);
    const rentalDays = countInclusiveUtcDays(startDate, endDate);
    const blockWindows = buildDailyRentalWindows(startDate, endDate);

    return {
      pricingMode: PricingMode.DAILY,
      slotKey: null,
      slotLabel: null,
      blockWindows,
      startDatetime: blockWindows[0].start,
      endDatetime: blockWindows[0].end,
      rentalHours: getSelectedRentalDurationHours(blockWindows),
      rentalDays,
      slotCount: 0,
      unitRate: pricing.day.rate,
      unitLabel: "day"
    };
  }

  if (input.pricingMode === PricingMode.HOURLY) {
    if (!pricing.hour.enabled || pricing.hour.rate === null) {
      throw new ServiceError(400, "This listing does not offer hourly pricing.");
    }

    const blockWindows = buildHourlyRentalWindows(input.startDatetime, input.endDatetime);

    return {
      pricingMode: PricingMode.HOURLY,
      slotKey: null,
      slotLabel: null,
      blockWindows,
      startDatetime: input.startDatetime,
      endDatetime: input.endDatetime,
      rentalHours: Number(getSelectedRentalDurationHours(blockWindows).toFixed(2)),
      rentalDays: 0,
      slotCount: 0,
      unitRate: pricing.hour.rate,
      unitLabel: "hour"
    };
  }

  if (!pricing.slot.enabled || pricing.slot.rate === null) {
    throw new ServiceError(400, "This listing does not offer slot pricing.");
  }

  const startDate = parseDateOnlyUtc(input.startDate);
  const endDate = parseDateOnlyUtc(input.endDate);
  const blockWindows = buildSlotRentalWindows(startDate, endDate, input.slotKey);
  const slotDefinition = getSlotDefinitionByKey(input.slotKey);

  return {
    pricingMode: PricingMode.SLOT_BASED,
    slotKey: input.slotKey,
    slotLabel: slotDefinition.label,
    blockWindows,
    startDatetime: blockWindows[0].start,
    endDatetime: blockWindows[blockWindows.length - 1].end,
    rentalHours: Number(getSelectedRentalDurationHours(blockWindows).toFixed(2)),
    rentalDays: countInclusiveUtcDays(startDate, endDate),
    slotCount: blockWindows.length,
    unitRate: pricing.slot.rate,
    unitLabel: "slot"
  };
}

async function prepareOrderQuote(
  tx: Prisma.TransactionClient,
  actor: Actor,
  input: z.infer<typeof createOrderSchema>,
  options?: {
    lockAvailability?: boolean;
    enforceKyc?: boolean;
  }
): Promise<PreparedOrderQuote> {
  const settings = await getEffectivePlatformSettings();
  const deliveryCoordinates = resolveDeliveryCoordinates(input);

  const tool = await tx.tool.findFirst({
    where: {
      id: input.toolId,
      approvalStatus: "APPROVED",
      deletedAt: null,
      isAvailable: true
    },
    select: {
      id: true,
      ownerId: true,
      name: true,
      pricingMode: true,
      dayPricingEnabled: true,
      hourlyPricingEnabled: true,
      slotPricingEnabled: true,
      dayRate: true,
      hourlyRate: true,
      slotRate: true,
      slotLabel: true,
      priceHourly: true,
      priceDaily: true,
      securityDeposit: true,
      latitude: true,
      longitude: true
    }
  });

  if (!tool) {
    throw new ServiceError(404, "Tool not found or unavailable.");
  }

  if (tool.ownerId === actor.id) {
    throw new ServiceError(400, "Owners cannot rent their own tool.");
  }

  const [kyc, subscription] = await Promise.all([
    tx.kycDocument.findFirst({
      where: {
        userId: actor.id,
        status: "APPROVED"
      },
      select: {
        id: true
      }
    }),
    tx.subscription.findFirst({
      where: {
        userId: actor.id,
        status: SubscriptionStatus.ACTIVE,
        expiresAt: {
          gte: new Date()
        }
      },
      select: {
        id: true
      }
    })
  ]);

  if ((options?.enforceKyc ?? true) && settings.kycRequired && !kyc) {
    throw new ServiceError(403, "Verified KYC is required before placing an order.");
  }

  const selection = resolveRentalSelection(tool, input);
  const minWindowStart = selection.blockWindows.reduce(
    (current, window) => (window.start < current ? window.start : current),
    selection.blockWindows[0].start
  );
  const maxWindowEnd = selection.blockWindows.reduce(
    (current, window) => (window.end > current ? window.end : current),
    selection.blockWindows[0].end
  );

  if (options?.lockAvailability) {
    await tx.$queryRaw<Array<{ id: string }>>(
      Prisma.sql`SELECT id FROM "Tool" WHERE id = ${tool.id} FOR UPDATE`
    );

    const overlappingBlocks = await tx.$queryRaw<
      Array<{ id: string; startDate: Date; endDate: Date; reason: string | null }>
    >(
      Prisma.sql`
        SELECT id, "startDate", "endDate", reason
        FROM "ToolAvailabilityBlock"
        WHERE "toolId" = ${tool.id}
          AND "startDate" < ${maxWindowEnd}
          AND "endDate" > ${minWindowStart}
        FOR UPDATE
      `
    );

    if (
      overlappingBlocks.some((block) =>
        selection.blockWindows.some((window) => overlaps(window, block))
      )
    ) {
      throw new ServiceError(409, "Tool is not available for the selected rental mode and time.");
    }
  } else {
    const overlappingBlocks = await tx.toolAvailabilityBlock.findMany({
      where: {
        toolId: tool.id,
        startDate: {
          lt: maxWindowEnd
        },
        endDate: {
          gt: minWindowStart
        }
      }
    });

    if (
      overlappingBlocks.some((block) =>
        selection.blockWindows.some((window) => overlaps(window, block))
      )
    ) {
      throw new ServiceError(409, "Tool is not available for the selected rental mode and time.");
    }
  }

  const billableUnits =
    selection.pricingMode === PricingMode.DAILY
      ? selection.rentalDays
      : selection.pricingMode === PricingMode.HOURLY
        ? selection.rentalHours
        : selection.slotCount;
  const toolPrice = roundCurrency(selection.unitRate * billableUnits * input.quantity);
  const distanceKm = roundCurrency(
    haversineKm(
      toNumber(tool.latitude),
      toNumber(tool.longitude),
      deliveryCoordinates.latitude,
      deliveryCoordinates.longitude
    )
  );
  const deliveryCharge = getDeliveryCharge(distanceKm, settings);
  const platformFeeRenter = subscription
    ? 0
    : roundCurrency(toolPrice * (settings.platformFeeRenter / 100));
  const platformFeeOwner = roundCurrency(toolPrice * (settings.platformFeeOwner / 100));
  const securityDeposit = roundCurrency(toNumber(tool.securityDeposit) * input.quantity);
  const totalAmount = roundCurrency(
    toolPrice + deliveryCharge + platformFeeRenter + securityDeposit
  );

  return {
    tool,
    selection,
    subscription: {
      active: Boolean(subscription)
    },
    kyc: {
      approved: Boolean(kyc),
      required: settings.kycRequired
    },
    priceBreakdown: {
      toolPrice,
      deliveryCharge,
      platformFeeRenter,
      platformFeeOwner,
      securityDeposit,
      totalAmount,
      distanceKm,
      subscriberDiscountApplied: Boolean(subscription),
      pricingMode: selection.pricingMode,
      unitRate: selection.unitRate,
      unitLabel: selection.unitLabel,
      rentalHours: selection.rentalHours,
      rentalDays: selection.rentalDays,
      slotCount: selection.slotCount
    }
  };
}

function ensureHasRole(actor: Actor, ...roles: string[]): void {
  if (!roles.some((role) => actor.roles.includes(role))) {
    throw new ServiceError(403, "Forbidden");
  }
}

function buildOrderAccessWhere(actor: Actor, scope?: "owner" | "renter" | "all") {
  const isAdmin = actor.roles.includes("ADMIN");
  const isOwner = actor.roles.includes("OWNER");
  const isRenter = actor.roles.includes("RENTER");

  if (isAdmin) {
    return {};
  }

  if ((scope === "owner" || (!scope && isOwner && !isRenter)) && isOwner) {
    return { ownerId: actor.id };
  }

  if ((scope === "renter" || (!scope && isRenter && !isOwner)) && isRenter) {
    return { renterId: actor.id };
  }

  if (isOwner && isRenter) {
    return {
      OR: [{ ownerId: actor.id }, { renterId: actor.id }]
    };
  }

  if (isOwner) {
    return { ownerId: actor.id };
  }

  if (isRenter) {
    return { renterId: actor.id };
  }

  throw new ServiceError(403, "Forbidden");
}

function canAccessOrder(order: { ownerId: string; renterId: string }, actor: Actor): boolean {
  if (actor.roles.includes("ADMIN")) {
    return true;
  }

  return order.ownerId === actor.id || order.renterId === actor.id;
}

function buildTimeline(order: {
  status: OrderStatus;
  createdAt: Date;
  updatedAt: Date;
  actualReturnDatetime: Date | null;
  deliveryJob: {
    createdAt: Date;
    assignedAt: Date | null;
    pickedAt: Date | null;
    deliveredAt: Date | null;
    returnedAt: Date | null;
  } | null;
  payments: Array<{
    id: string;
    type: string;
    status: string;
    createdAt: Date;
    completedAt: Date | null;
  }>;
}) {
  const events: Array<{ label: string; at: string; type: string }> = [
    {
      label: "Order created",
      at: order.createdAt.toISOString(),
      type: "ORDER_CREATED"
    }
  ];

  if (order.deliveryJob) {
    events.push({
      label: "Order confirmed",
      at: order.deliveryJob.createdAt.toISOString(),
      type: "ORDER_CONFIRMED"
    });

    if (order.deliveryJob.assignedAt) {
      events.push({
        label: "Delivery assigned",
        at: order.deliveryJob.assignedAt.toISOString(),
        type: "DELIVERY_ASSIGNED"
      });
    }

    if (order.deliveryJob.pickedAt) {
      events.push({
        label: "Item picked up",
        at: order.deliveryJob.pickedAt.toISOString(),
        type: "DELIVERY_PICKED_UP"
      });
    }

    if (order.deliveryJob.deliveredAt) {
      events.push({
        label: "Item delivered",
        at: order.deliveryJob.deliveredAt.toISOString(),
        type: "DELIVERY_DELIVERED"
      });
    }

    if (order.deliveryJob.returnedAt) {
      events.push({
        label: "Item returned",
        at: order.deliveryJob.returnedAt.toISOString(),
        type: "DELIVERY_RETURNED"
      });
    }
  }

  order.payments.forEach((payment) => {
    events.push({
      label: `${payment.type} payment ${payment.status.toLowerCase()}`,
      at: (payment.completedAt ?? payment.createdAt).toISOString(),
      type: "PAYMENT"
    });
  });

  if (order.status === OrderStatus.CANCELLED) {
    events.push({
      label: "Order cancelled",
      at: order.updatedAt.toISOString(),
      type: "ORDER_CANCELLED"
    });
  }

  if (order.status === OrderStatus.DISPUTED) {
    events.push({
      label: "Order disputed",
      at: order.updatedAt.toISOString(),
      type: "ORDER_DISPUTED"
    });
  }

  if (order.status === OrderStatus.COMPLETED) {
    events.push({
      label: "Order completed",
      at: (order.actualReturnDatetime ?? order.updatedAt).toISOString(),
      type: "ORDER_COMPLETED"
    });
  }

  return events.sort((left, right) => left.at.localeCompare(right.at));
}

export async function createOrder(actor: Actor, payload: unknown) {
  ensureHasRole(actor, "RENTER");

  const input = createOrderSchema.parse(payload);

  return prisma.$transaction(
    async (tx) => {
      const quote = await prepareOrderQuote(tx, actor, input, {
        lockAvailability: true,
        enforceKyc: true
      });

      const order = await tx.order.create({
        data: {
          renterId: actor.id,
          ownerId: quote.tool.ownerId,
          toolId: quote.tool.id,
          quantity: input.quantity,
          pricingMode: quote.selection.pricingMode,
          slotKey: quote.selection.slotKey,
          slotLabelSnapshot: quote.selection.slotLabel,
          startDatetime: quote.selection.startDatetime,
          endDatetime: quote.selection.endDatetime,
          deliveryAddress: getStructuredDeliveryAddress(input),
          deliveryLat: resolveDeliveryCoordinates(input).latitude,
          deliveryLng: resolveDeliveryCoordinates(input).longitude,
          toolPrice: quote.priceBreakdown.toolPrice,
          deliveryCharge: quote.priceBreakdown.deliveryCharge,
          platformFeeRenter: quote.priceBreakdown.platformFeeRenter,
          platformFeeOwner: quote.priceBreakdown.platformFeeOwner,
          securityDeposit: quote.priceBreakdown.securityDeposit,
          totalAmount: quote.priceBreakdown.totalAmount,
          status: OrderStatus.PENDING
        },
        include: {
          tool: {
            select: {
              id: true,
              name: true
            }
          }
        }
      });

      await tx.toolAvailabilityBlock.createMany({
        data: quote.selection.blockWindows.map((window) => ({
          toolId: quote.tool.id,
          startDate: window.start,
          endDate: window.end,
          reason: getOrderBlockReason(order.id, quote.selection.pricingMode)
        }))
      });

      return {
        id: order.id,
        status: order.status,
        quantity: order.quantity,
        tool: order.tool,
        pricingMode: order.pricingMode,
        slotKey: order.slotKey,
        slotLabel: order.slotLabelSnapshot,
        startDatetime: order.startDatetime.toISOString(),
        endDatetime: order.endDatetime.toISOString(),
        deliveryAddress: order.deliveryAddress,
        rentalWindow: {
          startDatetime: quote.selection.startDatetime.toISOString(),
          endDatetime: quote.selection.endDatetime.toISOString()
        },
        priceBreakdown: quote.priceBreakdown,
        createdAt: order.createdAt.toISOString()
      };
    },
    {
      isolationLevel: Prisma.TransactionIsolationLevel.Serializable
    }
  );
}

export async function previewOrder(actor: Actor, payload: unknown) {
  ensureHasRole(actor, "RENTER");

  const input = createOrderSchema.parse(payload);

  return prisma.$transaction(async (tx) => {
    const quote = await prepareOrderQuote(tx, actor, input, {
      lockAvailability: false,
      enforceKyc: false
    });

    return {
      tool: {
        id: quote.tool.id,
        name: quote.tool.name
      },
      pricingMode: quote.selection.pricingMode,
      slotKey: quote.selection.slotKey,
      slotLabel: quote.selection.slotLabel,
      rentalWindow: {
        startDatetime: quote.selection.startDatetime.toISOString(),
        endDatetime: quote.selection.endDatetime.toISOString()
      },
      quantity: input.quantity,
      kyc: quote.kyc,
      priceBreakdown: quote.priceBreakdown
    };
  });
}

export async function listOrders(actor: Actor, query: unknown) {
  const input = listOrdersSchema.parse(query);
  const accessWhere = buildOrderAccessWhere(actor, input.scope);
  const isAdmin = actor.roles.includes("ADMIN");
  const orderDateFrom = input.dateRange?.start ?? input.dateFrom;
  const orderDateTo = input.dateRange?.end ?? input.dateTo;
  const statusFilter =
    input.statuses && input.statuses.length > 0 ? input.statuses : input.status ? [input.status] : [];

  const where: Prisma.OrderWhereInput = {
    ...accessWhere,
    ...(statusFilter.length > 0
      ? {
          status: {
            in: statusFilter
          }
        }
      : {}),
    ...(orderDateFrom && orderDateTo
      ? {
          createdAt: {
            gte: orderDateFrom,
            lte: orderDateTo
          }
        }
      : {}),
    ...(isAdmin && input.renterId ? { renterId: input.renterId } : {}),
    ...(isAdmin && input.ownerId ? { ownerId: input.ownerId } : {}),
    ...(isAdmin && input.renterSearch
      ? {
          renter: {
            name: {
              contains: input.renterSearch,
              mode: "insensitive"
            }
          }
        }
      : {}),
    ...(input.toolSearch
      ? {
          tool: {
            name: {
              contains: input.toolSearch,
              mode: "insensitive"
            }
          }
        }
      : {})
  };

  const [total, orders] = await Promise.all([
    prisma.order.count({ where }),
    prisma.order.findMany({
      where,
      orderBy: {
        createdAt: "desc"
      },
      skip: (input.page - 1) * input.limit,
      take: input.limit,
      include: {
        tool: {
          select: {
            id: true,
            name: true,
            images: {
              orderBy: [{ isPrimary: "desc" }, { orderIndex: "asc" }],
              take: 1,
              select: {
                url: true
              }
            }
          }
        },
        renter: {
          select: {
            id: true,
            name: true
          }
        },
        owner: {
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

  return {
    items: orders.map((order) => ({
      id: order.id,
      status: order.status,
      pricingMode: order.pricingMode,
      slotKey: order.slotKey,
      slotLabel: order.slotLabelSnapshot,
      quantity: order.quantity,
      toolPrice: toNumber(order.toolPrice),
      deliveryCharge: toNumber(order.deliveryCharge),
      platformFeeRenter: toNumber(order.platformFeeRenter),
      platformFeeOwner: toNumber(order.platformFeeOwner),
      securityDeposit: toNumber(order.securityDeposit),
      totalAmount: toNumber(order.totalAmount),
      startDatetime: order.startDatetime.toISOString(),
      endDatetime: order.endDatetime.toISOString(),
      createdAt: order.createdAt.toISOString(),
      tool: {
        id: order.tool.id,
        name: order.tool.name,
        image: order.tool.images[0]?.url ?? null
      },
      renter: order.renter,
      owner: order.owner,
      deliveryStatus: order.deliveryJob?.status ?? DeliveryStatus.UNASSIGNED
    })),
    total,
    page: input.page,
    limit: input.limit,
    totalPages: Math.max(Math.ceil(total / input.limit), 1)
  };
}

export async function getOrderById(orderId: string, actor: Actor) {
  const id = z.string().uuid().parse(orderId);
  const order = await prisma.order.findUnique({
    where: { id },
    include: {
      tool: {
        include: {
          images: {
            orderBy: [{ isPrimary: "desc" }, { orderIndex: "asc" }]
          }
        }
      },
      renter: {
        select: {
          id: true,
          name: true,
          email: true,
          phone: true
        }
      },
      owner: {
        select: {
          id: true,
          name: true,
          email: true,
          phone: true
        }
      },
      payments: {
        orderBy: {
          createdAt: "asc"
        }
      },
      deliveryJob: true
    }
  });

  if (!order) {
    throw new ServiceError(404, "Order not found.");
  }

  if (!canAccessOrder(order, actor)) {
    throw new ServiceError(403, "Forbidden");
  }

  return {
    id: order.id,
    status: order.status,
    pricingMode: order.pricingMode,
    slotKey: order.slotKey,
    slotLabel: order.slotLabelSnapshot,
    quantity: order.quantity,
    startDatetime: order.startDatetime.toISOString(),
    endDatetime: order.endDatetime.toISOString(),
    actualReturnDatetime: order.actualReturnDatetime?.toISOString() ?? null,
    deliveryAddress: order.deliveryAddress,
    deliveryLat: toNumber(order.deliveryLat),
    deliveryLng: toNumber(order.deliveryLng),
    toolPrice: toNumber(order.toolPrice),
    deliveryCharge: toNumber(order.deliveryCharge),
    platformFeeRenter: toNumber(order.platformFeeRenter),
    platformFeeOwner: toNumber(order.platformFeeOwner),
    securityDeposit: toNumber(order.securityDeposit),
    penaltyAmount: toNumber(order.penaltyAmount),
    totalAmount: toNumber(order.totalAmount),
    cancellationReason: order.cancellationReason,
    createdAt: order.createdAt.toISOString(),
    updatedAt: order.updatedAt.toISOString(),
    tool: {
      id: order.tool.id,
      name: order.tool.name,
      description: order.tool.description,
      city: order.tool.city,
      images: order.tool.images.map((image) => ({
        id: image.id,
        url: image.url,
        isPrimary: image.isPrimary,
        orderIndex: image.orderIndex
      }))
    },
    renter: order.renter,
    owner: order.owner,
    payments: order.payments.map((payment) => ({
      id: payment.id,
      type: payment.type,
      status: payment.status,
      amount: toNumber(payment.amount),
      currency: payment.currency,
      initiatedAt: payment.initiatedAt.toISOString(),
      completedAt: payment.completedAt?.toISOString() ?? null,
      createdAt: payment.createdAt.toISOString(),
      refundedAmount: toNumber(payment.refundedAmount),
      refundReason: payment.refundReason
    })),
    deliveryJob: order.deliveryJob
      ? {
          id: order.deliveryJob.id,
          status: order.deliveryJob.status,
          pickupAddress: order.deliveryJob.pickupAddress,
          pickupLat: toNumber(order.deliveryJob.pickupLat),
          pickupLng: toNumber(order.deliveryJob.pickupLng),
          dropoffAddress: order.deliveryJob.dropoffAddress,
          dropoffLat: toNumber(order.deliveryJob.dropoffLat),
          dropoffLng: toNumber(order.deliveryJob.dropoffLng),
          distanceKm: toNumber(order.deliveryJob.distanceKm),
          charge: toNumber(order.deliveryJob.charge),
          assignedAt: order.deliveryJob.assignedAt?.toISOString() ?? null,
          pickedAt: order.deliveryJob.pickedAt?.toISOString() ?? null,
          deliveredAt: order.deliveryJob.deliveredAt?.toISOString() ?? null,
          returnedAt: order.deliveryJob.returnedAt?.toISOString() ?? null,
          proofVideoPickupUrl: order.deliveryJob.proofVideoPickupUrl ?? null,
          proofVideoDeliveryUrl: order.deliveryJob.proofVideoDeliveryUrl ?? null,
          proofVideoReturnUrl: order.deliveryJob.proofVideoReturnUrl ?? null,
          deliveryConfirmationCode:
            actor.id === order.renterId &&
            (order.deliveryJob.status === DeliveryStatus.ASSIGNED ||
              order.deliveryJob.status === DeliveryStatus.PICKED_UP ||
              order.deliveryJob.status === DeliveryStatus.IN_TRANSIT)
              ? order.deliveryJob.handoffOtpCode ?? null
              : null,
          returnConfirmationCode:
            actor.id === order.ownerId &&
            (order.deliveryJob.status === DeliveryStatus.DELIVERED ||
              order.deliveryJob.status === DeliveryStatus.RETURN_PICKED)
              ? order.deliveryJob.returnOtpCode ?? null
              : null,
          handoffOtpExpiresAt: order.deliveryJob.handoffOtpExpiresAt?.toISOString() ?? null,
          returnOtpExpiresAt: order.deliveryJob.returnOtpExpiresAt?.toISOString() ?? null,
          createdAt: order.deliveryJob.createdAt.toISOString(),
          updatedAt: order.deliveryJob.updatedAt.toISOString()
        }
      : null,
    timeline: buildTimeline(order)
  };
}

export async function confirmOrder(orderId: string, actor: Actor) {
  ensureHasRole(actor, "OWNER");

  const id = z.string().uuid().parse(orderId);

  return prisma.$transaction(async (tx) => {
    const order = await tx.order.findUnique({
      where: { id },
      include: {
        tool: {
          select: {
            addressText: true,
            latitude: true,
            longitude: true
          }
        },
        deliveryJob: {
          select: {
            id: true
          }
        }
      }
    });

    if (!order) {
      throw new ServiceError(404, "Order not found.");
    }

    if (order.ownerId !== actor.id) {
      throw new ServiceError(403, "Forbidden");
    }

    const distanceKm = roundCurrency(
      haversineKm(
        toNumber(order.tool.latitude),
        toNumber(order.tool.longitude),
        toNumber(order.deliveryLat),
        toNumber(order.deliveryLng)
      )
    );

    if (
      order.status !== OrderStatus.PENDING &&
      order.status !== OrderStatus.CONFIRMED
    ) {
      throw new ServiceError(409, "Only pending or confirmed orders can be processed here.");
    }

    const updatedOrder =
      order.status === OrderStatus.PENDING
        ? await tx.order.update({
            where: { id },
            data: {
              status: OrderStatus.CONFIRMED
            }
          })
        : order;

    if (!order.deliveryJob) {
      await tx.deliveryJob.create({
        data: {
          orderId: order.id,
          pickupAddress: order.tool.addressText,
          pickupLat: order.tool.latitude,
          pickupLng: order.tool.longitude,
          dropoffAddress: order.deliveryAddress,
          dropoffLat: order.deliveryLat,
          dropoffLng: order.deliveryLng,
          distanceKm,
          charge: order.deliveryCharge,
          status: DeliveryStatus.UNASSIGNED
        }
      });
    }

    return {
      id: updatedOrder.id,
      status: updatedOrder.status
    };
  });
}

export async function cancelOrder(orderId: string, actor: Actor, payload: unknown) {
  const id = z.string().uuid().parse(orderId);
  const { reason } = cancelOrderSchema.parse(payload);

  return prisma.$transaction(async (tx) => {
    const order = await tx.order.findUnique({
      where: { id },
      select: {
        id: true,
        ownerId: true,
        renterId: true,
        toolId: true,
        pricingMode: true,
        startDatetime: true,
        endDatetime: true,
        status: true
      }
    });

    if (!order) {
      throw new ServiceError(404, "Order not found.");
    }

    const isParticipant = order.ownerId === actor.id || order.renterId === actor.id;
    if (!isParticipant) {
      throw new ServiceError(403, "Forbidden");
    }

    if (
      order.status !== OrderStatus.PENDING &&
      order.status !== OrderStatus.CONFIRMED
    ) {
      throw new ServiceError(409, "Only pending or confirmed orders can be cancelled.");
    }

    const updatedOrder = await tx.order.update({
      where: { id },
      data: {
        status: OrderStatus.CANCELLED,
        cancellationReason: reason
      }
    });

    await tx.toolAvailabilityBlock.deleteMany({
      where: {
        toolId: order.toolId,
        OR: [
          {
            reason: getOrderBlockReason(order.id, order.pricingMode)
          },
          {
            reason: `ORDER:${order.id}`
          }
        ]
      }
    });

    await tx.deliveryJob.deleteMany({
      where: {
        orderId: order.id
      }
    });

    return {
      id: updatedOrder.id,
      status: updatedOrder.status,
      cancellationReason: updatedOrder.cancellationReason
    };
  });
}

export async function resolveOrderDispute(
  orderId: string,
  actorId: string,
  payload: unknown,
  ipAddress?: string,
  userAgent?: string
) {
  const id = z.string().uuid().parse(orderId);
  const input = disputeResolutionSchema.parse(payload);

  const result = await prisma.$transaction(async (tx) => {
    const order = await tx.order.findUnique({
      where: { id },
      select: {
        id: true,
        status: true,
        ownerId: true,
        renterId: true,
        tool: {
          select: {
            name: true
          }
        }
      }
    });

    if (!order) {
      throw new ServiceError(404, "Order not found.");
    }

    if (order.status !== OrderStatus.DISPUTED) {
      throw new ServiceError(409, "Only disputed orders can be resolved.");
    }

    const resolvedBy = await tx.user.findUnique({
      where: {
        id: actorId
      },
      select: {
        id: true,
        name: true,
        email: true,
        avatarUrl: true
      }
    });

    const updatedOrder = await tx.order.update({
      where: { id },
      data: {
        status: OrderStatus.COMPLETED
      }
    });

    const existingDispute = await tx.orderDispute.findUnique({
      where: {
        orderId: id
      }
    });

    const updatedDispute = existingDispute
      ? await tx.orderDispute.update({
          where: {
            orderId: id
          },
          data: {
            status: "RESOLVED",
            resolution: input.resolution,
            resolutionNotes: input.notes,
            resolvedById: actorId,
            resolvedAt: new Date()
          },
          include: {
            filedBy: {
              select: {
                id: true,
                name: true,
                email: true
              }
            },
            resolvedBy: {
              select: {
                id: true,
                name: true,
                email: true
              }
            }
          }
        })
      : await tx.orderDispute.create({
          data: {
            orderId: id,
            filedById: actorId,
            status: "RESOLVED",
            title: "Admin dispute resolution",
            description: "This dispute was resolved from a legacy disputed order state.",
            resolution: input.resolution,
            resolutionNotes: input.notes,
            resolvedById: actorId,
            resolvedAt: new Date()
          },
          include: {
            filedBy: {
              select: {
                id: true,
                name: true,
                email: true
              }
            },
            resolvedBy: {
              select: {
                id: true,
                name: true,
                email: true
              }
            }
          }
        });

    const systemMessage = resolvedBy
      ? await tx.orderChatMessage.create({
          data: {
            orderId: id,
            senderId: actorId,
            type: "SYSTEM",
            body: `${resolvedBy.name} resolved the dispute in favour of ${input.resolution.toLowerCase()}.`
          },
          include: {
            sender: {
              select: {
                id: true,
                name: true,
                avatarUrl: true
              }
            }
          }
        })
      : null;

    await tx.auditLog.create({
      data: {
        actorId,
        action: "ORDER_DISPUTE_RESOLVED",
        resourceType: "ORDER",
        resourceId: id,
        oldValue: {
          status: order.status
        },
        newValue: {
          status: updatedOrder.status,
          resolution: input.resolution,
          notes: input.notes
        },
        ipAddress,
        userAgent
      }
    });

    return {
      id: updatedOrder.id,
      status: updatedOrder.status,
      resolution: input.resolution,
      ownerId: order.ownerId,
      renterId: order.renterId,
      toolName: order.tool.name,
      dispute: updatedDispute,
      systemMessage
    };
  });

  await createUserNotifications({
    userIds: [result.ownerId, result.renterId],
    type: NotificationType.DISPUTE,
    title: `Dispute resolved for ${result.toolName}`,
    body: `An admin resolved this dispute in favour of ${result.resolution.toLowerCase()}.`,
    metadata: {
      orderId: result.id
    }
  });

  emitOrderDisputeUpdate(result.id, {
    id: result.dispute.id,
    orderId: result.dispute.orderId,
    status: result.dispute.status,
    title: result.dispute.title,
    description: result.dispute.description,
    resolution: result.dispute.resolution,
    resolutionNotes: result.dispute.resolutionNotes,
    createdAt: result.dispute.createdAt.toISOString(),
    updatedAt: result.dispute.updatedAt.toISOString(),
    resolvedAt: result.dispute.resolvedAt?.toISOString() ?? null,
    filedBy: result.dispute.filedBy,
    resolvedBy: result.dispute.resolvedBy
  });

  if (result.systemMessage) {
    emitOrderChatMessage(result.id, {
      id: result.systemMessage.id,
      orderId: result.systemMessage.orderId,
      type: result.systemMessage.type,
      body: result.systemMessage.body,
      createdAt: result.systemMessage.createdAt.toISOString(),
      sender: result.systemMessage.sender
    });
  }

  return {
    id: result.id,
    status: result.status,
    resolution: result.resolution
  };
}
