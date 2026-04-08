import crypto from "crypto";
import {
  OrderStatus,
  PaymentStatus,
  PaymentType,
  Prisma,
  SubscriptionStatus
} from "@prisma/client";
import Razorpay from "razorpay";
import { z } from "zod";

import { createAdminNotifications, createUserNotifications } from "../utils/notifications";
import { prisma } from "../utils/prisma";
import { redis } from "../utils/redis";
import { ServiceError } from "../utils/service-error";
import {
  addBorrowBoxPlusDuration,
  DEFAULT_BORROWBOX_PLUS_PLAN_KEY,
  getBorrowBoxPlusPlan,
  type BorrowBoxPlusPlanKey
} from "../utils/subscription-plan";

const INR_CURRENCY = "INR";
const IDP_LOCK_TTL_SECONDS = 5 * 60;
const PENDING_PAYMENT_REUSE_WINDOW_MS = 30 * 60 * 1000;
const REFUND_CATEGORY_GENERIC = "GENERIC_REFUND";
const REFUND_CATEGORY_DEPOSIT_RELEASE = "SECURITY_DEPOSIT_RELEASE";
const PAYMENT_CONTEXT_ADVANCE = "ORDER_ADVANCE";
const PAYMENT_CONTEXT_DEPOSIT_DEDUCTION = "SECURITY_DEPOSIT_DEDUCTION";
const PAYMENT_CONTEXT_SUBSCRIPTION = "BORROWBOX_PLUS";

type Actor = {
  id: string;
  roles: string[];
};

type PrismaWriter = Prisma.TransactionClient | typeof prisma;
type GatewayMetadata = Prisma.InputJsonObject;
type ParsedWebhookResult = {
  received: true;
  event: string;
  processed: boolean;
};
type RazorpayPaymentEntity = {
  id?: string | null;
  order_id?: string | null;
  amount?: number | null;
  currency?: string | null;
  status?: string | null;
  captured?: boolean | number | null;
  refund_status?: string | null;
  fee?: number | null;
  tax?: number | null;
  error_code?: string | null;
  error_description?: string | null;
  created_at?: number | null;
};
type SubscriptionPaymentResult = {
  id: string;
  planKey: BorrowBoxPlusPlanKey;
  planName: string;
  price: number;
  currency: string;
  status: SubscriptionStatus;
  startsAt: string;
  expiresAt: string;
  autoRenew: boolean;
  action: "activated" | "extended";
};
type SuccessfulPaymentResult = {
  paymentStatus: PaymentStatus;
  orderStatus: OrderStatus | null;
  subscription: SubscriptionPaymentResult | null;
};

const initiatePaymentSchema = z.object({
  orderId: z.string().uuid(),
  renterId: z.string().uuid(),
  idempotencyKey: z.string().trim().min(6).max(120).optional()
});

const initiateSubscriptionPaymentSchema = z.object({
  renterId: z.string().uuid(),
  planKey: z.enum(["monthly", "annual"]).default(DEFAULT_BORROWBOX_PLUS_PLAN_KEY),
  idempotencyKey: z.string().trim().min(6).max(120).optional()
});

const verifyPaymentSchema = z.object({
  razorpayOrderId: z.string().trim().min(1),
  razorpayPaymentId: z.string().trim().min(1),
  razorpaySignature: z.string().trim().min(1)
});

const initiateRefundSchema = z.object({
  paymentId: z.string().uuid(),
  amount: z.coerce.number().positive(),
  reason: z.string().trim().min(3).max(500).optional()
});

const releaseDepositSchema = z.object({
  orderId: z.string().uuid(),
  notes: z.string().trim().min(3).max(500).optional()
});

const deductDepositSchema = z
  .object({
    orderId: z.string().uuid(),
    amount: z.coerce.number().positive().optional(),
    extraHours: z.coerce.number().positive().optional(),
    reason: z.string().trim().min(3).max(500)
  })
  .superRefine((value, ctx) => {
    if (!value.amount && !value.extraHours) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["amount"],
        message: "Either amount or extraHours is required."
      });
    }

    if (value.amount && value.extraHours) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["amount"],
        message: "Provide either amount or extraHours, not both."
      });
    }
  });

const transactionsQuerySchema = z
  .object({
    status: z.nativeEnum(PaymentStatus).optional(),
    type: z.nativeEnum(PaymentType).optional(),
    userId: z.string().uuid().optional(),
    userSearch: z.string().trim().min(1).optional(),
    orderId: z.string().uuid().optional(),
    page: z.coerce.number().int().positive().default(1),
    limit: z.coerce.number().int().positive().max(100).default(20),
    sort: z.enum(["createdAt:desc", "createdAt:asc", "amount:desc", "amount:asc"]).default(
      "createdAt:desc"
    ),
    dateFrom: z.coerce.date().optional(),
    dateTo: z.coerce.date().optional()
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
  });

let razorpayClient: Razorpay | null = null;
let auditFallbackActorId: string | null = null;

function ensureRole(actor: Actor, role: string): void {
  if (!actor.roles.includes(role)) {
    throw new ServiceError(403, "Forbidden");
  }
}

function requireEnv(name: "RAZORPAY_KEY_ID" | "RAZORPAY_KEY_SECRET" | "RAZORPAY_WEBHOOK_SECRET") {
  const value = process.env[name];
  if (!value) {
    throw new ServiceError(500, `${name} is not configured.`);
  }

  return value;
}

function getRazorpayClient(): Razorpay {
  if (!razorpayClient) {
    razorpayClient = new Razorpay({
      key_id: requireEnv("RAZORPAY_KEY_ID"),
      key_secret: requireEnv("RAZORPAY_KEY_SECRET")
    });
  }

  return razorpayClient;
}

function toNumber(value: Prisma.Decimal | number | null | undefined): number {
  if (value === null || value === undefined) {
    return 0;
  }

  return Number(value);
}

function roundCurrency(value: number): number {
  return Number(value.toFixed(2));
}

function toPaise(amountRupees: number): number {
  return Math.round(roundCurrency(amountRupees) * 100);
}

function fromPaise(amountPaise: number): number {
  return roundCurrency(amountPaise / 100);
}

function safeCompareHexSignature(actual: string, expected: string): boolean {
  const actualBuffer = Buffer.from(actual, "hex");
  const expectedBuffer = Buffer.from(expected, "hex");

  if (actualBuffer.length !== expectedBuffer.length) {
    return false;
  }

  return crypto.timingSafeEqual(actualBuffer, expectedBuffer);
}

export function validateWebhookSignature(
  rawBody: Buffer | string,
  signatureHeader: string | undefined
): Buffer {
  const rawPayload = Buffer.isBuffer(rawBody) ? rawBody : Buffer.from(String(rawBody));
  const receivedSignature = signatureHeader?.trim();

  if (!receivedSignature) {
    throw new ServiceError(400, "Missing Razorpay webhook signature.");
  }

  const expectedSignature = crypto
    .createHmac("sha256", requireEnv("RAZORPAY_WEBHOOK_SECRET"))
    .update(rawPayload)
    .digest("hex");

  if (!safeCompareHexSignature(receivedSignature, expectedSignature)) {
    throw new ServiceError(400, "Invalid Razorpay webhook signature.");
  }

  return rawPayload;
}

function getGatewayMetadata(value: Prisma.JsonValue | null | undefined): GatewayMetadata {
  if (value && typeof value === "object" && !Array.isArray(value)) {
    return value as unknown as GatewayMetadata;
  }

  return {} as GatewayMetadata;
}

function parseSubscriptionPlanKey(value: unknown): BorrowBoxPlusPlanKey {
  return value === "monthly" || value === "annual"
    ? value
    : DEFAULT_BORROWBOX_PLUS_PLAN_KEY;
}

function getSubscriptionPlanFromMetadata(value: Prisma.JsonValue | null | undefined) {
  const metadata = getGatewayMetadata(value);
  return getBorrowBoxPlusPlan(parseSubscriptionPlanKey(metadata.planKey));
}

function mergeGatewayMetadata(
  current: Prisma.JsonValue | null | undefined,
  updates: GatewayMetadata
): Prisma.InputJsonValue {
  return ({
    ...getGatewayMetadata(current),
    ...updates
  } satisfies Prisma.InputJsonObject);
}

function sanitizePaymentSnapshot(entity: Record<string, unknown>): GatewayMetadata {
  return {
    id: entity.id ?? null,
    orderId: entity.order_id ?? null,
    amountPaise: entity.amount ?? null,
    currency: entity.currency ?? INR_CURRENCY,
    status: entity.status ?? null,
    captured: entity.captured ?? null,
    refundStatus: entity.refund_status ?? null,
    feePaise: entity.fee ?? null,
    taxPaise: entity.tax ?? null,
    errorCode: entity.error_code ?? null,
    errorDescription: entity.error_description ?? null,
    createdAtUnix: entity.created_at ?? null
  };
}

function sanitizeRefundSnapshot(entity: Record<string, unknown>): GatewayMetadata {
  return {
    id: entity.id ?? null,
    amountPaise: entity.amount ?? null,
    currency: entity.currency ?? INR_CURRENCY,
    paymentId: entity.payment_id ?? null,
    speedProcessed: entity.speed_processed ?? null,
    status: entity.status ?? null,
    createdAtUnix: entity.created_at ?? null
  };
}

function isCapturedGatewayPayment(payment: RazorpayPaymentEntity): boolean {
  return payment.status === "captured" || payment.captured === true || payment.captured === 1;
}

function assertGatewayPaymentMatchesRecord(
  gatewayPayment: RazorpayPaymentEntity,
  payment: {
    razorpayOrderId: string | null;
    amount: Prisma.Decimal | number;
    currency: string;
  }
): void {
  if (!gatewayPayment.id) {
    throw new ServiceError(400, "Invalid payment response from Razorpay.");
  }

  if (!payment.razorpayOrderId || gatewayPayment.order_id !== payment.razorpayOrderId) {
    throw new ServiceError(400, "Payment order mismatch.");
  }

  if (
    typeof gatewayPayment.amount !== "number" ||
    gatewayPayment.amount !== toPaise(toNumber(payment.amount))
  ) {
    throw new ServiceError(400, "Payment amount mismatch.");
  }

  if (typeof gatewayPayment.currency !== "string" || gatewayPayment.currency !== payment.currency) {
    throw new ServiceError(400, "Payment currency mismatch.");
  }
}

async function resolveAuditActorId(fallbackUserId?: string): Promise<string> {
  if (fallbackUserId) {
    return fallbackUserId;
  }

  if (auditFallbackActorId) {
    return auditFallbackActorId;
  }

  const adminRole = await prisma.userRole.findFirst({
    where: {
      role: "ADMIN",
      isActive: true
    },
    select: {
      userId: true
    }
  });

  if (!adminRole) {
    throw new ServiceError(500, "No user is available for audit logging.");
  }

  auditFallbackActorId = adminRole.userId;
  return adminRole.userId;
}

async function createAuditLog(
  client: PrismaWriter,
  {
    actorId,
    fallbackUserId,
    action,
    resourceType,
    resourceId,
    oldValue,
    newValue,
    ipAddress,
    userAgent
  }: {
    actorId?: string;
    fallbackUserId?: string;
    action: string;
    resourceType: string;
    resourceId: string;
    oldValue?: Prisma.InputJsonValue | null;
    newValue?: Prisma.InputJsonValue | null;
    ipAddress?: string;
    userAgent?: string;
  }
): Promise<void> {
  await client.auditLog.create({
    data: {
      actorId: actorId ?? (await resolveAuditActorId(fallbackUserId)),
      action,
      resourceType,
      resourceId,
      oldValue: oldValue ?? undefined,
      newValue: newValue ?? undefined,
      ipAddress,
      userAgent
    }
  });
}

async function reserveIdempotencyLock(key: string): Promise<boolean> {
  try {
    const response = await redis.set(key, "1", "EX", IDP_LOCK_TTL_SECONDS, "NX");
    return response === "OK";
  } catch {
    return true;
  }
}

async function releaseIdempotencyLock(key: string): Promise<void> {
  try {
    await redis.del(key);
  } catch {
    // Ignore Redis cleanup failures.
  }
}

function getRefundDetails(payment: {
  gatewayResponse: Prisma.JsonValue | null;
  amount: Prisma.Decimal | number;
  status: PaymentStatus;
}) {
  const metadata = getGatewayMetadata(payment.gatewayResponse);
  return {
    originalPaymentRecordId:
      typeof metadata.originalPaymentRecordId === "string" ? metadata.originalPaymentRecordId : null,
    category: typeof metadata.category === "string" ? metadata.category : null,
    refundId: typeof metadata.refundId === "string" ? metadata.refundId : null,
    amount: toNumber(payment.amount),
    status: payment.status
  };
}

async function getRelatedRefundPayments(originalPayment: {
  id: string;
  orderId: string | null;
  userId: string;
}) {
  if (!originalPayment.orderId) {
    return [];
  }

  const refunds = await prisma.payment.findMany({
    where: {
      orderId: originalPayment.orderId,
      userId: originalPayment.userId,
      type: PaymentType.REFUND
    }
  });

  return refunds.filter(
    (refund) => getRefundDetails(refund).originalPaymentRecordId === originalPayment.id
  );
}

async function getSuccessfulAdvancePaymentForOrder(orderId: string) {
  return prisma.payment.findFirst({
    where: {
      orderId,
      type: PaymentType.ADVANCE,
      status: {
        in: [PaymentStatus.SUCCESS, PaymentStatus.REFUNDED]
      }
    },
    orderBy: {
      createdAt: "desc"
    }
  });
}

async function getPendingAdvancePaymentForOrder(orderId: string, userId: string) {
  return prisma.payment.findFirst({
    where: {
      orderId,
      userId,
      type: PaymentType.ADVANCE,
      status: PaymentStatus.PENDING
    },
    orderBy: {
      createdAt: "desc"
    }
  });
}

async function getPendingSubscriptionPaymentForUser(userId: string) {
  return prisma.payment.findFirst({
    where: {
      orderId: null,
      userId,
      type: PaymentType.SUBSCRIPTION,
      status: PaymentStatus.PENDING
    },
    orderBy: {
      createdAt: "desc"
    }
  });
}

function isReusablePendingSubscriptionPayment(
  payment: {
    createdAt: Date;
    razorpayOrderId: string | null;
    gatewayResponse: Prisma.JsonValue | null;
  },
  planKey: BorrowBoxPlusPlanKey
) {
  if (!payment.razorpayOrderId) {
    return false;
  }

  const paymentAgeMs = Date.now() - payment.createdAt.getTime();
  if (paymentAgeMs > PENDING_PAYMENT_REUSE_WINDOW_MS) {
    return false;
  }

  return getSubscriptionPlanFromMetadata(payment.gatewayResponse).key === planKey;
}

async function invalidatePendingSubscriptionPayment(
  payment: {
    id: string;
    gatewayResponse: Prisma.JsonValue | null;
  },
  reason: string
) {
  await prisma.payment.update({
    where: {
      id: payment.id
    },
    data: {
      status: PaymentStatus.FAILED,
      gatewayResponse: mergeGatewayMetadata(payment.gatewayResponse, {
        invalidatedAt: new Date().toISOString(),
        invalidationReason: reason
      })
    }
  });
}

async function activateBorrowBoxPlusSubscription(
  tx: Prisma.TransactionClient,
  payment: {
    id: string;
    userId: string;
    amount: Prisma.Decimal | number;
    currency: string;
    gatewayResponse: Prisma.JsonValue | null;
  },
  {
    actorId,
    fallbackUserId,
    ipAddress,
    userAgent
  }: {
    actorId?: string;
    fallbackUserId: string;
    ipAddress?: string;
    userAgent?: string;
  }
): Promise<SubscriptionPaymentResult> {
  const plan = getSubscriptionPlanFromMetadata(payment.gatewayResponse);
  const existingSubscription = await tx.subscription.findUnique({
    where: {
      userId: payment.userId
    }
  });
  const now = new Date();
  const isActiveExtension =
    existingSubscription?.status === SubscriptionStatus.ACTIVE &&
    existingSubscription.expiresAt.getTime() >= now.getTime();
  const baseDate = isActiveExtension ? existingSubscription!.expiresAt : now;
  const nextExpiresAt = addBorrowBoxPlusDuration(baseDate, plan.key);
  const startsAt = isActiveExtension && existingSubscription ? existingSubscription.startsAt : now;
  const action = isActiveExtension ? "extended" : "activated";

  const nextSubscription = existingSubscription
    ? await tx.subscription.update({
        where: {
          userId: payment.userId
        },
        data: {
          planName: plan.name,
          price: toNumber(payment.amount),
          currency: payment.currency,
          startsAt,
          expiresAt: nextExpiresAt,
          status: SubscriptionStatus.ACTIVE,
          autoRenew: false,
          cancelledAt: null
        }
      })
    : await tx.subscription.create({
        data: {
          userId: payment.userId,
          planName: plan.name,
          price: toNumber(payment.amount),
          currency: payment.currency,
          startsAt,
          expiresAt: nextExpiresAt,
          status: SubscriptionStatus.ACTIVE,
          autoRenew: false
        }
      });

  await createAuditLog(tx, {
    actorId,
    fallbackUserId,
    action: action === "extended" ? "SUBSCRIPTION_EXTENDED" : "SUBSCRIPTION_ACTIVATED",
    resourceType: "SUBSCRIPTION",
    resourceId: nextSubscription.id,
    oldValue: existingSubscription
      ? {
          status: existingSubscription.status,
          expiresAt: existingSubscription.expiresAt.toISOString(),
          autoRenew: existingSubscription.autoRenew
        }
      : null,
    newValue: {
      status: nextSubscription.status,
      expiresAt: nextSubscription.expiresAt.toISOString(),
      autoRenew: nextSubscription.autoRenew,
      paymentId: payment.id
    },
    ipAddress,
    userAgent
  });

  return {
    id: nextSubscription.id,
    planKey: plan.key,
    planName: nextSubscription.planName,
    price: toNumber(nextSubscription.price),
    currency: nextSubscription.currency,
    status: nextSubscription.status,
    startsAt: nextSubscription.startsAt.toISOString(),
    expiresAt: nextSubscription.expiresAt.toISOString(),
    autoRenew: nextSubscription.autoRenew,
    action
  };
}

async function sendSubscriptionPurchaseNotifications(
  userId: string,
  subscription: SubscriptionPaymentResult
): Promise<void> {
  const user = await prisma.user.findUnique({
    where: {
      id: userId
    },
    select: {
      name: true
    }
  });
  const formattedExpiry = new Intl.DateTimeFormat("en-IN", {
    dateStyle: "medium"
  }).format(new Date(subscription.expiresAt));

  await Promise.all([
    createUserNotifications({
      userIds: [userId],
      type: "PAYMENT",
      title:
        subscription.action === "extended"
          ? `${subscription.planName} extended`
          : `${subscription.planName} activated`,
      body: `Your subscription is active until ${formattedExpiry}. Auto-renew stays off until recurring billing is enabled.`,
      metadata: {
        path: "/subscription",
        subscriptionId: subscription.id
      }
    }),
    createAdminNotifications({
      type: "PAYMENT",
      title: "Subscription payment captured",
      body: `${user?.name ?? "A renter"} ${subscription.action === "extended" ? "extended" : "purchased"} ${subscription.planName}.`,
      metadata: {
        path: "/subscriptions",
        subscriptionId: subscription.id,
        subscriberId: userId
      },
      excludeUserId: userId
    })
  ]);
}

function mapRazorpayRefundStatus(status: unknown): PaymentStatus {
  if (status === "processed") {
    return PaymentStatus.SUCCESS;
  }

  if (status === "failed") {
    return PaymentStatus.FAILED;
  }

  return PaymentStatus.PENDING;
}

async function finalizeRefundRecord(
  tx: Prisma.TransactionClient,
  refundPayment: {
    id: string;
    amount: Prisma.Decimal | number;
    status: PaymentStatus;
    gatewayResponse: Prisma.JsonValue | null;
  },
  originalPayment: {
    id: string;
    amount: Prisma.Decimal | number;
    refundedAmount: Prisma.Decimal | number;
    status: PaymentStatus;
  },
  gatewayUpdates: GatewayMetadata,
  fallbackUserId: string,
  actorId?: string
) {
  if (refundPayment.status === PaymentStatus.SUCCESS) {
    return refundPayment;
  }

  const refundAmount = toNumber(refundPayment.amount);
  const nextRefundedAmount = roundCurrency(toNumber(originalPayment.refundedAmount) + refundAmount);
  const originalAmount = toNumber(originalPayment.amount);
  const nextOriginalStatus =
    nextRefundedAmount >= originalAmount ? PaymentStatus.REFUNDED : originalPayment.status;

  const updatedRefund = await tx.payment.update({
    where: { id: refundPayment.id },
    data: {
      status: PaymentStatus.SUCCESS,
      completedAt: new Date(),
      gatewayResponse: mergeGatewayMetadata(refundPayment.gatewayResponse, gatewayUpdates)
    }
  });

  await tx.payment.update({
    where: { id: originalPayment.id },
    data: {
      refundedAmount: nextRefundedAmount,
      status: nextOriginalStatus
    }
  });

  await createAuditLog(tx, {
    actorId,
    fallbackUserId,
    action: "PAYMENT_REFUND_PROCESSED",
    resourceType: "PAYMENT",
    resourceId: updatedRefund.id,
    oldValue: {
      status: refundPayment.status
    },
    newValue: {
      status: PaymentStatus.SUCCESS,
      refundedAmount: nextRefundedAmount
    }
  });

  return updatedRefund;
}

async function markPaymentSuccessful(
  tx: Prisma.TransactionClient,
  payment: {
    id: string;
    userId: string;
  },
  order: { id: string } | null,
  {
    razorpayPaymentId,
    razorpaySignature,
    gatewayUpdates,
    actorId,
    fallbackUserId,
    action,
    ipAddress,
    userAgent
  }: {
    razorpayPaymentId: string;
    razorpaySignature?: string;
    gatewayUpdates: GatewayMetadata;
    actorId?: string;
    fallbackUserId: string;
    action: string;
    ipAddress?: string;
    userAgent?: string;
  }
) : Promise<SuccessfulPaymentResult> {
  const currentPayment = await tx.payment.findUnique({
    where: {
      id: payment.id
    }
  });

  if (!currentPayment) {
    throw new ServiceError(404, "Payment not found.");
  }

  const currentOrder = order
    ? await tx.order.findUnique({
        where: {
          id: order.id
        },
        select: {
          id: true,
          status: true
        }
      })
    : null;

  if (
    currentPayment.status === PaymentStatus.SUCCESS &&
    currentPayment.razorpayPaymentId === razorpayPaymentId
  ) {
    return {
      paymentStatus: currentPayment.status,
      orderStatus: currentOrder?.status ?? null,
      subscription: null
    };
  }

  const nextOrderStatus =
    currentOrder &&
    currentOrder.status !== OrderStatus.CANCELLED &&
    currentOrder.status !== OrderStatus.COMPLETED
      ? OrderStatus.CONFIRMED
      : currentOrder?.status ?? null;

  await tx.payment.update({
    where: { id: payment.id },
    data: {
      status: PaymentStatus.SUCCESS,
      razorpayPaymentId,
      razorpaySignature,
      completedAt: new Date(),
      gatewayResponse: mergeGatewayMetadata(currentPayment.gatewayResponse, gatewayUpdates)
    }
  });

  if (
    currentOrder &&
    nextOrderStatus === OrderStatus.CONFIRMED &&
    currentOrder.status !== OrderStatus.CONFIRMED
  ) {
    await tx.order.update({
      where: { id: currentOrder.id },
      data: {
        status: OrderStatus.CONFIRMED
      }
    });
  }

  const subscription =
    currentPayment.type === PaymentType.SUBSCRIPTION
      ? await activateBorrowBoxPlusSubscription(tx, currentPayment, {
          actorId,
          fallbackUserId,
          ipAddress,
          userAgent
        })
      : null;

  await createAuditLog(tx, {
    actorId,
    fallbackUserId,
    action,
    resourceType: "PAYMENT",
    resourceId: payment.id,
    oldValue: {
      status: currentPayment.status,
      orderStatus: currentOrder?.status ?? null
    },
    newValue: {
      status: PaymentStatus.SUCCESS,
      orderStatus: nextOrderStatus,
      razorpayPaymentId
    },
    ipAddress,
    userAgent
  });

  return {
    paymentStatus: PaymentStatus.SUCCESS,
    orderStatus: nextOrderStatus,
    subscription
  };
}

async function initiateRefundAgainstPayment(
  {
    actorId,
    originalPayment,
    amount,
    category,
    reason,
    fallbackUserId,
    ipAddress,
    userAgent
  }: {
    actorId: string;
    originalPayment: {
      id: string;
      orderId: string | null;
      userId: string;
      amount: Prisma.Decimal | number;
      refundedAmount: Prisma.Decimal | number;
      currency: string;
      razorpayPaymentId: string | null;
    };
    amount: number;
    category: string;
    reason?: string;
    fallbackUserId: string;
    ipAddress?: string;
    userAgent?: string;
  }
) {
  if (!originalPayment.razorpayPaymentId) {
    throw new ServiceError(400, "Razorpay payment is not available for refunds.");
  }

  const existingRefunds = await getRelatedRefundPayments(originalPayment);
  const pendingReservedAmount = roundCurrency(
    existingRefunds
      .filter((refund) => refund.status === PaymentStatus.PENDING)
      .reduce((sum, refund) => sum + toNumber(refund.amount), 0)
  );
  const nextRefundTotal = roundCurrency(
    toNumber(originalPayment.refundedAmount) + pendingReservedAmount + amount
  );

  if (nextRefundTotal > toNumber(originalPayment.amount)) {
    throw new ServiceError(400, "Refund amount cannot exceed the original payment amount.");
  }

  const refundResponse = (await getRazorpayClient().payments.refund(originalPayment.razorpayPaymentId, {
    amount: toPaise(amount),
    notes: {
      originalPaymentRecordId: originalPayment.id,
      category,
      ...(reason ? { reason } : {})
    }
  })) as {
    id: string;
    amount: number;
    currency: string;
    payment_id?: string;
    status?: string;
    created_at?: number;
  };

  const refundStatus = mapRazorpayRefundStatus(refundResponse.status);
  const refundPayment = await prisma.$transaction(async (tx) => {
    const createdRefund = await tx.payment.create({
      data: {
        orderId: originalPayment.orderId ?? undefined,
        userId: originalPayment.userId,
        type: PaymentType.REFUND,
        amount,
        currency: originalPayment.currency,
        razorpayPaymentId: originalPayment.razorpayPaymentId,
        status: refundStatus,
        refundReason: reason,
        gatewayResponse: {
          originalPaymentRecordId: originalPayment.id,
          refundId: refundResponse.id,
          category,
          source: "RAZORPAY_API",
          snapshot: sanitizeRefundSnapshot(refundResponse as unknown as Record<string, unknown>)
        },
        completedAt: refundStatus === PaymentStatus.SUCCESS ? new Date() : undefined
      }
    });

    if (refundStatus === PaymentStatus.SUCCESS) {
      const nextRefundedAmount = roundCurrency(
        toNumber(originalPayment.refundedAmount) + amount
      );
      const nextOriginalStatus =
        nextRefundedAmount >= toNumber(originalPayment.amount)
          ? PaymentStatus.REFUNDED
          : PaymentStatus.SUCCESS;

      await tx.payment.update({
        where: { id: originalPayment.id },
        data: {
          refundedAmount: nextRefundedAmount,
          status: nextOriginalStatus
        }
      });
    }

    await createAuditLog(tx, {
      actorId,
      fallbackUserId,
      action: "PAYMENT_REFUND_INITIATED",
      resourceType: "PAYMENT",
      resourceId: createdRefund.id,
      oldValue: null,
      newValue: {
        amount,
        category,
        status: refundStatus
      },
      ipAddress,
      userAgent
    });

    return createdRefund;
  });

  return {
    id: refundPayment.id,
    status: refundPayment.status,
    amount: toNumber(refundPayment.amount),
    currency: refundPayment.currency,
    refundId: refundResponse.id
  };
}

export async function initiatePayment(
  actor: Actor,
  payload: unknown,
  ipAddress?: string,
  userAgent?: string
) {
  ensureRole(actor, "RENTER");

  const input = initiatePaymentSchema.parse(payload);
  if (input.renterId !== actor.id) {
    throw new ServiceError(403, "Forbidden");
  }

  const order = await prisma.order.findUnique({
    where: { id: input.orderId },
    select: {
      id: true,
      renterId: true,
      totalAmount: true,
      status: true
    }
  });

  if (!order) {
    throw new ServiceError(404, "Order not found.");
  }

  if (order.renterId !== actor.id) {
    throw new ServiceError(403, "Forbidden");
  }

  if (
    order.status === OrderStatus.CANCELLED ||
    order.status === OrderStatus.COMPLETED
  ) {
    throw new ServiceError(409, "Payments cannot be initiated for this order.");
  }

  const existingSuccessfulPayment = await prisma.payment.findFirst({
    where: {
      orderId: order.id,
      userId: actor.id,
      type: PaymentType.ADVANCE,
      status: PaymentStatus.SUCCESS
    },
    orderBy: {
      createdAt: "desc"
    }
  });

  if (existingSuccessfulPayment) {
    return {
      alreadyPaid: true,
      paymentId: existingSuccessfulPayment.id,
      razorpayOrderId: existingSuccessfulPayment.razorpayOrderId,
      keyId: requireEnv("RAZORPAY_KEY_ID"),
      amountPaise: toPaise(toNumber(existingSuccessfulPayment.amount)),
      currency: existingSuccessfulPayment.currency
    };
  }

  const derivedIdempotencyKey =
    input.idempotencyKey ?? `order:${order.id}:renter:${actor.id}:advance`;
  const idempotencyLockKey = `payment:initiate:${derivedIdempotencyKey}`;
  const lockAcquired = await reserveIdempotencyLock(idempotencyLockKey);

  if (!lockAcquired) {
    const pendingPayment = await getPendingAdvancePaymentForOrder(order.id, actor.id);
    if (pendingPayment) {
      return {
        alreadyPaid: false,
        paymentId: pendingPayment.id,
        razorpayOrderId: pendingPayment.razorpayOrderId,
        keyId: requireEnv("RAZORPAY_KEY_ID"),
        amountPaise: toPaise(toNumber(pendingPayment.amount)),
        currency: pendingPayment.currency
      };
    }

    throw new ServiceError(409, "A payment is already being initiated for this order.");
  }

  try {
    const existingPendingPayment = await getPendingAdvancePaymentForOrder(order.id, actor.id);
    if (existingPendingPayment?.razorpayOrderId) {
      return {
        alreadyPaid: false,
        paymentId: existingPendingPayment.id,
        razorpayOrderId: existingPendingPayment.razorpayOrderId,
        keyId: requireEnv("RAZORPAY_KEY_ID"),
        amountPaise: toPaise(toNumber(existingPendingPayment.amount)),
        currency: existingPendingPayment.currency
      };
    }

    const amountRupees = roundCurrency(toNumber(order.totalAmount));
    const amountPaise = toPaise(amountRupees);
    const razorpayOrder = (await getRazorpayClient().orders.create({
      amount: amountPaise,
      currency: INR_CURRENCY,
      receipt: `order_${order.id.slice(0, 18)}`,
      notes: {
        orderId: order.id,
        renterId: actor.id,
        idempotencyKey: derivedIdempotencyKey
      }
    })) as {
      id: string;
      amount: number;
      currency: string;
      status?: string;
      created_at?: number;
    };

    const payment = await prisma.payment.create({
      data: {
        orderId: order.id,
        userId: actor.id,
        type: PaymentType.ADVANCE,
        amount: amountRupees,
        currency: INR_CURRENCY,
        razorpayOrderId: razorpayOrder.id,
        status: PaymentStatus.PENDING,
        gatewayResponse: {
          context: PAYMENT_CONTEXT_ADVANCE,
          idempotencyKey: derivedIdempotencyKey,
          snapshot: {
            id: razorpayOrder.id,
            amountPaise: razorpayOrder.amount,
            currency: razorpayOrder.currency,
            status: razorpayOrder.status ?? "created",
            createdAtUnix: razorpayOrder.created_at ?? null
          }
        }
      }
    });

    await createAuditLog(prisma, {
      actorId: actor.id,
      action: "PAYMENT_INITIATED",
      resourceType: "PAYMENT",
      resourceId: payment.id,
      oldValue: null,
      newValue: {
        status: payment.status,
        amount: amountRupees,
        razorpayOrderId: razorpayOrder.id
      },
      ipAddress,
      userAgent
    });

    return {
      alreadyPaid: false,
      paymentId: payment.id,
      razorpayOrderId: razorpayOrder.id,
      keyId: requireEnv("RAZORPAY_KEY_ID"),
      amountPaise,
      currency: INR_CURRENCY
    };
  } finally {
    await releaseIdempotencyLock(idempotencyLockKey);
  }
}

export async function initiateSubscriptionPayment(
  actor: Actor,
  payload: unknown,
  ipAddress?: string,
  userAgent?: string
) {
  ensureRole(actor, "RENTER");

  const input = initiateSubscriptionPaymentSchema.parse(payload);
  if (input.renterId !== actor.id) {
    throw new ServiceError(403, "Forbidden");
  }
  const selectedPlan = getBorrowBoxPlusPlan(input.planKey);

  const derivedIdempotencyKey =
    input.idempotencyKey ?? `subscription:${actor.id}:borrowbox-plus:${selectedPlan.key}`;
  const idempotencyLockKey = `payment:initiate:${derivedIdempotencyKey}`;
  const lockAcquired = await reserveIdempotencyLock(idempotencyLockKey);

  if (!lockAcquired) {
    const pendingPayment = await getPendingSubscriptionPaymentForUser(actor.id);
    if (
      pendingPayment &&
      isReusablePendingSubscriptionPayment(pendingPayment, selectedPlan.key)
    ) {
      const pendingPlan = getSubscriptionPlanFromMetadata(pendingPayment.gatewayResponse);
      return {
        paymentId: pendingPayment.id,
        razorpayOrderId: pendingPayment.razorpayOrderId,
        keyId: requireEnv("RAZORPAY_KEY_ID"),
        amountPaise: toPaise(toNumber(pendingPayment.amount)),
        currency: pendingPayment.currency,
        planKey: pendingPlan.key,
        planName: pendingPlan.name,
        price: toNumber(pendingPayment.amount),
        durationDays: pendingPlan.durationDays
      };
    }

    throw new ServiceError(409, "A subscription payment is already being initiated.");
  }

  try {
    const existingPendingPayment = await getPendingSubscriptionPaymentForUser(actor.id);
    if (
      existingPendingPayment &&
      isReusablePendingSubscriptionPayment(existingPendingPayment, selectedPlan.key)
    ) {
      const pendingPlan = getSubscriptionPlanFromMetadata(existingPendingPayment.gatewayResponse);
      return {
        paymentId: existingPendingPayment.id,
        razorpayOrderId: existingPendingPayment.razorpayOrderId,
        keyId: requireEnv("RAZORPAY_KEY_ID"),
        amountPaise: toPaise(toNumber(existingPendingPayment.amount)),
        currency: existingPendingPayment.currency,
        planKey: pendingPlan.key,
        planName: pendingPlan.name,
        price: toNumber(existingPendingPayment.amount),
        durationDays: pendingPlan.durationDays
      };
    }

    if (existingPendingPayment) {
      const previousPlan = getSubscriptionPlanFromMetadata(existingPendingPayment.gatewayResponse);
      const invalidationReason =
        previousPlan.key !== selectedPlan.key
          ? "Superseded by a newer subscription plan selection."
          : "Previous subscription checkout expired before completion.";

      await invalidatePendingSubscriptionPayment(existingPendingPayment, invalidationReason);
    }

    const amountRupees = selectedPlan.price;
    const amountPaise = toPaise(amountRupees);
    let razorpayOrder: {
      id: string;
      amount: number;
      currency: string;
      status?: string;
      created_at?: number;
    };
    try {
      razorpayOrder = (await getRazorpayClient().orders.create({
        amount: amountPaise,
        currency: selectedPlan.currency,
        receipt: `sub_${actor.id.slice(0, 8)}_${Date.now().toString().slice(-8)}`,
        notes: {
          renterId: actor.id,
          planKey: selectedPlan.key,
          planName: selectedPlan.name,
          durationDays: String(selectedPlan.durationDays),
          idempotencyKey: derivedIdempotencyKey
        }
      })) as {
        id: string;
        amount: number;
        currency: string;
        status?: string;
        created_at?: number;
      };
    } catch (error) {
      if (error instanceof ServiceError && error.statusCode < 500) {
        throw error;
      }

      throw new ServiceError(503, "BorrowBox Plus checkout is temporarily unavailable. Please try again shortly.");
    }

    const payment = await prisma.payment.create({
      data: {
        userId: actor.id,
        type: PaymentType.SUBSCRIPTION,
        amount: amountRupees,
        currency: selectedPlan.currency,
        razorpayOrderId: razorpayOrder.id,
        status: PaymentStatus.PENDING,
        gatewayResponse: {
          context: PAYMENT_CONTEXT_SUBSCRIPTION,
          planKey: selectedPlan.key,
          planName: selectedPlan.name,
          durationDays: selectedPlan.durationDays,
          idempotencyKey: derivedIdempotencyKey,
          snapshot: {
            id: razorpayOrder.id,
            amountPaise: razorpayOrder.amount,
            currency: razorpayOrder.currency,
            status: razorpayOrder.status ?? "created",
            createdAtUnix: razorpayOrder.created_at ?? null
          }
        }
      }
    });

    await createAuditLog(prisma, {
      actorId: actor.id,
      action: "PAYMENT_INITIATED",
      resourceType: "PAYMENT",
      resourceId: payment.id,
      oldValue: null,
      newValue: {
        status: payment.status,
        type: payment.type,
        amount: amountRupees,
        razorpayOrderId: razorpayOrder.id,
        planKey: selectedPlan.key,
        planName: selectedPlan.name
      },
      ipAddress,
      userAgent
    });

    return {
      paymentId: payment.id,
      razorpayOrderId: razorpayOrder.id,
      keyId: requireEnv("RAZORPAY_KEY_ID"),
      amountPaise,
      currency: selectedPlan.currency,
      planKey: selectedPlan.key,
      planName: selectedPlan.name,
      price: selectedPlan.price,
      durationDays: selectedPlan.durationDays
    };
  } finally {
    await releaseIdempotencyLock(idempotencyLockKey);
  }
}

export async function verifyPayment(
  actor: Actor,
  payload: unknown,
  ipAddress?: string,
  userAgent?: string
) {
  const input = verifyPaymentSchema.parse(payload);
  const expectedSignature = crypto
    .createHmac("sha256", requireEnv("RAZORPAY_KEY_SECRET"))
    .update(`${input.razorpayOrderId}|${input.razorpayPaymentId}`)
    .digest("hex");

  if (!safeCompareHexSignature(input.razorpaySignature, expectedSignature)) {
    throw new ServiceError(400, "Invalid payment signature.");
  }

  const payment = await prisma.payment.findFirst({
    where: {
      razorpayOrderId: input.razorpayOrderId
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

  if (!payment) {
    throw new ServiceError(404, "Payment not found.");
  }

  const isAdmin = actor.roles.includes("ADMIN");
  if (payment.userId !== actor.id && !isAdmin) {
    throw new ServiceError(403, "Forbidden");
  }

  if (
    payment.status === PaymentStatus.SUCCESS &&
    payment.razorpayPaymentId === input.razorpayPaymentId
  ) {
    return {
      paymentId: payment.id,
      paymentStatus: payment.status,
      orderStatus: payment.order?.status ?? null,
      subscription: null
    };
  }

  let gatewayPayment: RazorpayPaymentEntity;
  try {
    gatewayPayment = (await getRazorpayClient().payments.fetch(
      input.razorpayPaymentId
    )) as RazorpayPaymentEntity;
  } catch {
    throw new ServiceError(502, "Could not verify the payment with Razorpay.");
  }

  if (gatewayPayment.id !== input.razorpayPaymentId) {
    throw new ServiceError(400, "Payment record mismatch.");
  }

  assertGatewayPaymentMatchesRecord(gatewayPayment, payment);

  if (!isCapturedGatewayPayment(gatewayPayment)) {
    throw new ServiceError(409, "Payment has not been captured yet.");
  }

  const result = await prisma.$transaction(async (tx) =>
    markPaymentSuccessful(tx, payment, payment.order, {
      razorpayPaymentId: input.razorpayPaymentId,
      razorpaySignature: input.razorpaySignature,
      gatewayUpdates: {
        verifiedAt: new Date().toISOString(),
        verification: {
          razorpayOrderId: input.razorpayOrderId,
          razorpayPaymentId: input.razorpayPaymentId
        },
        snapshot: sanitizePaymentSnapshot(gatewayPayment as unknown as Record<string, unknown>)
      },
      actorId: actor.id,
      fallbackUserId: payment.userId,
      action: "PAYMENT_VERIFIED",
      ipAddress,
      userAgent
    })
  );

  if (result.subscription) {
    await sendSubscriptionPurchaseNotifications(payment.userId, result.subscription);
  }

  return {
    paymentId: payment.id,
    paymentStatus: result.paymentStatus,
    orderStatus: result.orderStatus,
    subscription: result.subscription
  };
}

export async function processWebhook(
  rawBody: Buffer | string,
  signatureHeader: string | undefined,
  ipAddress?: string,
  userAgent?: string
): Promise<ParsedWebhookResult> {
  const rawPayload = validateWebhookSignature(rawBody, signatureHeader);

  let parsedBody: Record<string, unknown>;
  try {
    parsedBody = JSON.parse(rawPayload.toString("utf8")) as Record<string, unknown>;
  } catch {
    throw new ServiceError(400, "Invalid Razorpay webhook payload.");
  }
  const event = typeof parsedBody.event === "string" ? parsedBody.event : "";
  const payload = (parsedBody.payload ?? {}) as Record<string, unknown>;

  if (event === "payment.captured") {
    const paymentEntity = ((payload.payment ?? {}) as Record<string, unknown>)
      .entity as Record<string, unknown> | undefined;
    const razorpayOrderId =
      typeof paymentEntity?.order_id === "string" ? paymentEntity.order_id : null;
    const razorpayPaymentId = typeof paymentEntity?.id === "string" ? paymentEntity.id : null;

    if (!razorpayOrderId || !razorpayPaymentId) {
      return { received: true, event, processed: false };
    }

    const payment = await prisma.payment.findFirst({
      where: {
        razorpayOrderId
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

    if (!payment) {
      return { received: true, event, processed: false };
    }

    try {
      assertGatewayPaymentMatchesRecord(
        paymentEntity as RazorpayPaymentEntity,
        payment
      );
    } catch {
      return { received: true, event, processed: false };
    }

    if (!isCapturedGatewayPayment(paymentEntity as RazorpayPaymentEntity)) {
      return { received: true, event, processed: false };
    }

    const result = await prisma.$transaction(async (tx) =>
      markPaymentSuccessful(tx, payment, payment.order, {
        razorpayPaymentId,
        gatewayUpdates: {
          webhookEvent: event,
          snapshot: sanitizePaymentSnapshot(paymentEntity ?? {})
        },
        fallbackUserId: payment.userId,
        action: "PAYMENT_CAPTURED_WEBHOOK",
        ipAddress,
        userAgent
      })
    );

    if (result.subscription) {
      await sendSubscriptionPurchaseNotifications(payment.userId, result.subscription);
    }

    return { received: true, event, processed: true };
  }

  if (event === "payment.failed") {
    const paymentEntity = ((payload.payment ?? {}) as Record<string, unknown>)
      .entity as Record<string, unknown> | undefined;
    const razorpayOrderId =
      typeof paymentEntity?.order_id === "string" ? paymentEntity.order_id : null;
    const razorpayPaymentId = typeof paymentEntity?.id === "string" ? paymentEntity.id : null;

    if (!razorpayOrderId) {
      return { received: true, event, processed: false };
    }

    const payment = await prisma.payment.findFirst({
      where: {
        razorpayOrderId
      }
    });

    if (!payment) {
      return { received: true, event, processed: false };
    }

    if (
      payment.status === PaymentStatus.SUCCESS ||
      payment.status === PaymentStatus.REFUNDED
    ) {
      return { received: true, event, processed: true };
    }

    try {
      assertGatewayPaymentMatchesRecord(
        paymentEntity as RazorpayPaymentEntity,
        payment
      );
    } catch {
      return { received: true, event, processed: false };
    }

    await prisma.$transaction(async (tx) => {
      await tx.payment.update({
        where: { id: payment.id },
        data: {
          status: PaymentStatus.FAILED,
          razorpayPaymentId: razorpayPaymentId ?? payment.razorpayPaymentId,
          gatewayResponse: mergeGatewayMetadata(payment.gatewayResponse, {
            webhookEvent: event,
            snapshot: sanitizePaymentSnapshot(paymentEntity ?? {})
          })
        }
      });

      await createAuditLog(tx, {
        fallbackUserId: payment.userId,
        action: "PAYMENT_FAILED_WEBHOOK",
        resourceType: "PAYMENT",
        resourceId: payment.id,
        oldValue: {
          status: payment.status
        },
        newValue: {
          status: PaymentStatus.FAILED
        },
        ipAddress,
        userAgent
      });
    });

    return { received: true, event, processed: true };
  }

  if (event === "refund.processed") {
    const refundEntity = ((payload.refund ?? {}) as Record<string, unknown>)
      .entity as Record<string, unknown> | undefined;
    const refundId = typeof refundEntity?.id === "string" ? refundEntity.id : null;
    const originalRazorpayPaymentId =
      typeof refundEntity?.payment_id === "string" ? refundEntity.payment_id : null;
    const refundAmountPaise = typeof refundEntity?.amount === "number" ? refundEntity.amount : null;

    if (!refundId || !originalRazorpayPaymentId || refundAmountPaise === null) {
      return { received: true, event, processed: false };
    }

    const originalPayment = await prisma.payment.findFirst({
      where: {
        razorpayPaymentId: originalRazorpayPaymentId,
        type: {
          not: PaymentType.REFUND
        }
      }
    });

    if (!originalPayment) {
      return { received: true, event, processed: false };
    }

    const refundAmount = fromPaise(refundAmountPaise);
    const relatedRefunds = await getRelatedRefundPayments(originalPayment);
    const matchingRefund = relatedRefunds.find(
      (refund) => getRefundDetails(refund).refundId === refundId
    );

    await prisma.$transaction(async (tx) => {
      const refundPayment =
        matchingRefund ??
        (await tx.payment.create({
          data: {
            orderId: originalPayment.orderId ?? undefined,
            userId: originalPayment.userId,
            type: PaymentType.REFUND,
            amount: refundAmount,
            currency: originalPayment.currency,
            razorpayPaymentId: originalRazorpayPaymentId,
            status: PaymentStatus.PENDING,
            gatewayResponse: {
              originalPaymentRecordId: originalPayment.id,
              refundId,
              category: REFUND_CATEGORY_GENERIC,
              source: "WEBHOOK_AUTO_CREATE"
            }
          }
        }));

      await finalizeRefundRecord(
        tx,
        refundPayment,
        originalPayment,
        {
          webhookEvent: event,
          snapshot: sanitizeRefundSnapshot(refundEntity ?? {})
        },
        originalPayment.userId
      );
    });

    return { received: true, event, processed: true };
  }

  return { received: true, event, processed: false };
}

export async function initiateRefund(
  actor: Actor,
  payload: unknown,
  ipAddress?: string,
  userAgent?: string
) {
  ensureRole(actor, "ADMIN");

  const input = initiateRefundSchema.parse(payload);
  const originalPayment = await prisma.payment.findUnique({
    where: { id: input.paymentId }
  });

  if (!originalPayment) {
    throw new ServiceError(404, "Payment not found.");
  }

  if (
    (originalPayment.status !== PaymentStatus.SUCCESS &&
      originalPayment.status !== PaymentStatus.REFUNDED) ||
    originalPayment.type === PaymentType.REFUND
  ) {
    throw new ServiceError(409, "This payment cannot be refunded.");
  }

  return initiateRefundAgainstPayment({
    actorId: actor.id,
    originalPayment,
    amount: roundCurrency(input.amount),
    category: REFUND_CATEGORY_GENERIC,
    reason: input.reason,
    fallbackUserId: originalPayment.userId,
    ipAddress,
    userAgent
  });
}

export async function releaseDeposit(
  actor: Actor,
  payload: unknown,
  ipAddress?: string,
  userAgent?: string
) {
  ensureRole(actor, "ADMIN");

  const input = releaseDepositSchema.parse(payload);
  const order = await prisma.order.findUnique({
    where: { id: input.orderId },
    select: {
      id: true,
      renterId: true,
      securityDeposit: true,
      penaltyAmount: true,
      status: true,
      actualReturnDatetime: true
    }
  });

  if (!order) {
    throw new ServiceError(404, "Order not found.");
  }

  if (order.status !== OrderStatus.COMPLETED && !order.actualReturnDatetime) {
    throw new ServiceError(409, "Security deposit can only be released after successful return.");
  }

  const originalPayment = await getSuccessfulAdvancePaymentForOrder(order.id);
  if (!originalPayment) {
    throw new ServiceError(404, "No successful payment found for this order.");
  }

  const relatedRefunds = await getRelatedRefundPayments(originalPayment);
  const releasedDepositAlready = roundCurrency(
    relatedRefunds
      .filter((refund) => {
        const details = getRefundDetails(refund);
        return (
          details.category === REFUND_CATEGORY_DEPOSIT_RELEASE &&
          (refund.status === PaymentStatus.PENDING || refund.status === PaymentStatus.SUCCESS)
        );
      })
      .reduce((sum, refund) => sum + toNumber(refund.amount), 0)
  );

  const remainingDeposit = roundCurrency(
    Math.max(
      toNumber(order.securityDeposit) - toNumber(order.penaltyAmount) - releasedDepositAlready,
      0
    )
  );

  if (remainingDeposit <= 0) {
    throw new ServiceError(409, "No security deposit is available to release.");
  }

  return initiateRefundAgainstPayment({
    actorId: actor.id,
    originalPayment,
    amount: remainingDeposit,
    category: REFUND_CATEGORY_DEPOSIT_RELEASE,
    reason: input.notes ?? "security deposit released",
    fallbackUserId: order.renterId,
    ipAddress,
    userAgent
  });
}

export async function deductDeposit(
  actor: Actor,
  payload: unknown,
  ipAddress?: string,
  userAgent?: string
) {
  ensureRole(actor, "ADMIN");

  const input = deductDepositSchema.parse(payload);
  const order = await prisma.order.findUnique({
    where: { id: input.orderId },
    include: {
      tool: {
        select: {
          priceHourly: true,
          priceDaily: true
        }
      }
    }
  });

  if (!order) {
    throw new ServiceError(404, "Order not found.");
  }

  if (order.status === OrderStatus.CANCELLED) {
    throw new ServiceError(409, "Security deposit cannot be deducted for a cancelled order.");
  }

  const relatedRefunds = (await prisma.payment.findMany({
    where: {
      orderId: order.id,
      userId: order.renterId,
      type: PaymentType.REFUND
    }
  })).filter((refund) => getRefundDetails(refund).category === REFUND_CATEGORY_DEPOSIT_RELEASE);

  const releasedDepositReserved = roundCurrency(
    relatedRefunds
      .filter(
        (refund) =>
          refund.status === PaymentStatus.PENDING || refund.status === PaymentStatus.SUCCESS
      )
      .reduce((sum, refund) => sum + toNumber(refund.amount), 0)
  );

  const hourlyRate =
    order.tool.priceHourly !== null
      ? toNumber(order.tool.priceHourly)
      : roundCurrency(toNumber(order.tool.priceDaily) / 24);
  const deductionAmount = roundCurrency(
    input.amount ?? hourlyRate * (input.extraHours ?? 0)
  );
  const remainingHeldDeposit = roundCurrency(
    Math.max(
      toNumber(order.securityDeposit) - toNumber(order.penaltyAmount) - releasedDepositReserved,
      0
    )
  );

  if (deductionAmount > remainingHeldDeposit) {
    throw new ServiceError(400, "Deduction amount exceeds the remaining security deposit.");
  }

  const penaltyPayment = await prisma.$transaction(async (tx) => {
    const updatedOrder = await tx.order.update({
      where: { id: order.id },
      data: {
        penaltyAmount: roundCurrency(toNumber(order.penaltyAmount) + deductionAmount)
      }
    });

    const penalty = await tx.payment.create({
      data: {
        orderId: order.id,
        userId: order.renterId,
        type: PaymentType.PENALTY,
        amount: deductionAmount,
        currency: INR_CURRENCY,
        status: PaymentStatus.SUCCESS,
        completedAt: new Date(),
        gatewayResponse: {
          context: PAYMENT_CONTEXT_DEPOSIT_DEDUCTION,
          reason: input.reason,
          ...(input.extraHours ? { extraHours: input.extraHours, hourlyRate } : {})
        }
      }
    });

    await createAuditLog(tx, {
      actorId: actor.id,
      fallbackUserId: order.renterId,
      action: "SECURITY_DEPOSIT_DEDUCTED",
      resourceType: "PAYMENT",
      resourceId: penalty.id,
      oldValue: {
        penaltyAmount: toNumber(order.penaltyAmount)
      },
      newValue: {
        penaltyAmount: toNumber(updatedOrder.penaltyAmount),
        deductedAmount: deductionAmount
      },
      ipAddress,
      userAgent
    });

    return { penalty, updatedOrder };
  });

  return {
    id: penaltyPayment.penalty.id,
    amount: toNumber(penaltyPayment.penalty.amount),
    remainingDeposit: roundCurrency(
      Math.max(
        toNumber(order.securityDeposit) - toNumber(penaltyPayment.updatedOrder.penaltyAmount),
        0
      )
    ),
    reason: input.reason
  };
}

export async function getTransactions(_actor: Actor, query: unknown) {
  const input = transactionsQuerySchema.parse(query);
  const [sortField, sortDirection] = input.sort.split(":") as [
    "createdAt" | "amount",
    "asc" | "desc"
  ];

  const where: Prisma.PaymentWhereInput = {
    ...(input.status ? { status: input.status } : {}),
    ...(input.type ? { type: input.type } : {}),
    ...(input.userId ? { userId: input.userId } : {}),
    ...(input.userSearch
      ? {
          user: {
            OR: [
              {
                name: {
                  contains: input.userSearch,
                  mode: "insensitive"
                }
              },
              {
                email: {
                  contains: input.userSearch,
                  mode: "insensitive"
                }
              }
            ]
          }
        }
      : {}),
    ...(input.orderId ? { orderId: input.orderId } : {}),
    ...(input.dateFrom && input.dateTo
      ? {
          createdAt: {
            gte: input.dateFrom,
            lte: input.dateTo
          }
        }
      : {})
  };

  const [total, payments, totalCollectedAggregate, totalRefundedAggregate, failedPayments] = await Promise.all([
    prisma.payment.count({ where }),
    prisma.payment.findMany({
      where,
      skip: (input.page - 1) * input.limit,
      take: input.limit,
      orderBy: {
        [sortField]: sortDirection
      },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true
          }
        }
      }
    }),
    prisma.payment.aggregate({
      where: {
        ...where,
        status: PaymentStatus.SUCCESS,
        type: {
          not: PaymentType.REFUND
        }
      },
      _sum: {
        amount: true
      }
    }),
    prisma.payment.aggregate({
      where: {
        ...where,
        type: PaymentType.REFUND,
        status: PaymentStatus.SUCCESS
      },
      _sum: {
        amount: true
      }
    }),
    prisma.payment.count({
      where: {
        ...where,
        status: PaymentStatus.FAILED
      }
    })
  ]);

  const totalCollected = toNumber(totalCollectedAggregate._sum.amount);
  const totalRefunded = toNumber(totalRefundedAggregate._sum.amount);

  return {
    items: payments.map((payment) => ({
      id: payment.id,
      orderId: payment.orderId,
      userId: payment.user.id,
      userName: payment.user.name,
      userEmail: payment.user.email,
      amount: toNumber(payment.amount),
      currency: payment.currency,
      type: payment.type,
      status: payment.status,
      razorpayOrderId: payment.razorpayOrderId,
      createdAt: payment.createdAt.toISOString(),
      initiatedAt: payment.initiatedAt.toISOString(),
      completedAt: payment.completedAt?.toISOString() ?? null,
      refundedAmount: toNumber(payment.refundedAmount),
      refundReason: payment.refundReason
    })),
    summary: {
      totalCollected,
      totalRefunded,
      platformNet: roundCurrency(totalCollected - totalRefunded),
      failedPayments
    },
    total,
    page: input.page,
    limit: input.limit,
    totalPages: Math.max(Math.ceil(total / input.limit), 1)
  };
}
