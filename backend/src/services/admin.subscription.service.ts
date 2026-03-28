import { Prisma, SubscriptionStatus } from "@prisma/client";
import { z } from "zod";

import { createAdminNotifications } from "../utils/notifications";
import { prisma } from "../utils/prisma";
import { ServiceError } from "../utils/service-error";

type Actor = {
  id: string;
  roles: string[];
};

const subscriptionsQuerySchema = z.object({
  filter: z.enum(["all", "active", "expired", "expiringSoon"]).default("all"),
  q: z.string().trim().min(1).optional(),
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(100).default(20)
});

const toggleAutoRenewSchema = z.object({
  autoRenew: z.coerce.boolean()
});

const extendSubscriptionSchema = z.object({
  days: z.coerce.number().int().positive().max(365).default(30)
});

function ensureAdmin(actor: Actor): void {
  if (!actor.roles.includes("ADMIN")) {
    throw new ServiceError(403, "Forbidden");
  }
}

function toNumber(value: Prisma.Decimal | number | null | undefined): number {
  if (value === null || value === undefined) {
    return 0;
  }

  return Number(value);
}

function getEffectiveSubscriptionStatus(subscription: {
  status: SubscriptionStatus;
  expiresAt: Date;
}): SubscriptionStatus {
  if (
    subscription.status === SubscriptionStatus.ACTIVE &&
    subscription.expiresAt.getTime() < Date.now()
  ) {
    return SubscriptionStatus.EXPIRED;
  }

  return subscription.status;
}

function getSubscriptionWhere(
  filter: "all" | "active" | "expired" | "expiringSoon",
  q?: string
): Prisma.SubscriptionWhereInput {
  const now = new Date();
  const inThirtyDays = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);

  return {
    ...(q
      ? {
          OR: [
            {
              user: {
                name: {
                  contains: q,
                  mode: "insensitive"
                }
              }
            },
            {
              user: {
                email: {
                  contains: q,
                  mode: "insensitive"
                }
              }
            },
            {
              planName: {
                contains: q,
                mode: "insensitive"
              }
            }
          ]
        }
      : {}),
    ...(filter === "active"
      ? {
          status: SubscriptionStatus.ACTIVE,
          expiresAt: {
            gte: now
          }
        }
      : {}),
    ...(filter === "expired"
      ? {
          OR: [
            {
              status: SubscriptionStatus.EXPIRED
            },
            {
              status: SubscriptionStatus.ACTIVE,
              expiresAt: {
                lt: now
              }
            }
          ]
        }
      : {}),
    ...(filter === "expiringSoon"
      ? {
          status: SubscriptionStatus.ACTIVE,
          expiresAt: {
            gte: now,
            lte: inThirtyDays
          }
        }
      : {})
  };
}

export async function getSubscriptions(actor: Actor, query: unknown) {
  ensureAdmin(actor);

  const input = subscriptionsQuerySchema.parse(query);
  const now = new Date();
  const inSevenDays = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
  const monthEnd = new Date(now.getFullYear(), now.getMonth() + 1, 1);
  const where = getSubscriptionWhere(input.filter, input.q);

  const [total, subscriptions, revenueAggregate, activeSubscribers, expiredThisMonth, urgentExpiring] =
    await Promise.all([
      prisma.subscription.count({ where }),
      prisma.subscription.findMany({
        where,
        include: {
          user: {
            select: {
              id: true,
              name: true,
              email: true
            }
          }
        },
        orderBy: {
          expiresAt: "asc"
        },
        skip: (input.page - 1) * input.limit,
        take: input.limit
      }),
      prisma.subscription.aggregate({
        _sum: {
          price: true
        }
      }),
      prisma.subscription.count({
        where: {
          status: SubscriptionStatus.ACTIVE,
          expiresAt: {
            gte: now
          }
        }
      }),
      prisma.subscription.count({
        where: {
          OR: [
            {
              status: SubscriptionStatus.EXPIRED,
              expiresAt: {
                gte: monthStart,
                lt: monthEnd
              }
            },
            {
              status: SubscriptionStatus.ACTIVE,
              expiresAt: {
                gte: monthStart,
                lt: now
              }
            }
          ]
        }
      }),
      prisma.subscription.findMany({
        where: {
          status: SubscriptionStatus.ACTIVE,
          expiresAt: {
            gte: now,
            lte: inSevenDays
          }
        },
        include: {
          user: {
            select: {
              id: true,
              name: true,
              email: true
            }
          }
        },
        orderBy: {
          expiresAt: "asc"
        }
      })
    ]);

  return {
    summary: {
      activeSubscribers,
      expiredThisMonth,
      totalRevenue: toNumber(revenueAggregate._sum.price),
      expiringSoonCount: urgentExpiring.length
    },
    warningItems: urgentExpiring.map((subscription) => ({
      id: subscription.id,
      user: {
        id: subscription.user.id,
        name: subscription.user.name,
        email: subscription.user.email
      },
      expiresAt: subscription.expiresAt.toISOString()
    })),
    items: subscriptions.map((subscription) => ({
      id: subscription.id,
      user: {
        id: subscription.user.id,
        name: subscription.user.name,
        email: subscription.user.email
      },
      planName: subscription.planName,
      price: toNumber(subscription.price),
      currency: subscription.currency,
      startsAt: subscription.startsAt.toISOString(),
      expiresAt: subscription.expiresAt.toISOString(),
      status: getEffectiveSubscriptionStatus(subscription),
      autoRenew: subscription.autoRenew,
      daysUntilExpiry: Math.ceil(
        (subscription.expiresAt.getTime() - now.getTime()) / (24 * 60 * 60 * 1000)
      )
    })),
    total,
    page: input.page,
    limit: input.limit,
    totalPages: Math.max(Math.ceil(total / input.limit), 1)
  };
}

export async function toggleSubscriptionAutoRenew(
  actor: Actor,
  subscriptionId: string,
  payload: unknown,
  ipAddress?: string,
  userAgent?: string
) {
  ensureAdmin(actor);

  const id = z.string().uuid().parse(subscriptionId);
  const input = toggleAutoRenewSchema.parse(payload);
  const subscription = await prisma.subscription.findUnique({
    where: { id },
    include: {
      user: {
        select: {
          id: true,
          name: true
        }
      }
    }
  });

  if (!subscription) {
    throw new ServiceError(404, "Subscription not found.");
  }

  const updated = await prisma.$transaction(async (tx) => {
    const next = await tx.subscription.update({
      where: { id },
      data: {
        autoRenew: input.autoRenew
      }
    });

    await tx.auditLog.create({
      data: {
        actorId: actor.id,
        action: "SUBSCRIPTION_AUTORENEW_UPDATED",
        resourceType: "SUBSCRIPTION",
        resourceId: id,
        oldValue: {
          autoRenew: subscription.autoRenew
        },
        newValue: {
          autoRenew: next.autoRenew
        },
        ipAddress,
        userAgent
      }
    });

    return next;
  });

  await createAdminNotifications({
    type: "PAYMENT",
    title: "Subscription updated",
    body: `${subscription.user.name}'s auto-renew is now ${updated.autoRenew ? "enabled" : "disabled"}.`,
    metadata: {
      path: "/subscriptions",
      subscriptionId: updated.id
    }
  });

  return {
    id: updated.id,
    autoRenew: updated.autoRenew
  };
}

export async function revokeSubscription(
  actor: Actor,
  subscriptionId: string,
  ipAddress?: string,
  userAgent?: string
) {
  ensureAdmin(actor);

  const id = z.string().uuid().parse(subscriptionId);
  const subscription = await prisma.subscription.findUnique({
    where: { id },
    include: {
      user: {
        select: {
          id: true,
          name: true
        }
      }
    }
  });

  if (!subscription) {
    throw new ServiceError(404, "Subscription not found.");
  }

  if (subscription.status === SubscriptionStatus.CANCELLED) {
    return {
      id: subscription.id,
      status: subscription.status
    };
  }

  const updated = await prisma.$transaction(async (tx) => {
    const next = await tx.subscription.update({
      where: { id },
      data: {
        status: SubscriptionStatus.CANCELLED,
        autoRenew: false,
        cancelledAt: new Date()
      }
    });

    await tx.auditLog.create({
      data: {
        actorId: actor.id,
        action: "SUBSCRIPTION_REVOKED",
        resourceType: "SUBSCRIPTION",
        resourceId: id,
        oldValue: {
          status: subscription.status,
          autoRenew: subscription.autoRenew
        },
        newValue: {
          status: next.status,
          autoRenew: next.autoRenew
        },
        ipAddress,
        userAgent
      }
    });

    return next;
  });

  await createAdminNotifications({
    type: "PAYMENT",
    title: "Subscription revoked",
    body: `${subscription.user.name}'s subscription was revoked.`,
    metadata: {
      path: "/subscriptions",
      subscriptionId: updated.id
    }
  });

  return {
    id: updated.id,
    status: updated.status
  };
}

export async function extendSubscription(
  actor: Actor,
  subscriptionId: string,
  payload: unknown,
  ipAddress?: string,
  userAgent?: string
) {
  ensureAdmin(actor);

  const id = z.string().uuid().parse(subscriptionId);
  const input = extendSubscriptionSchema.parse(payload ?? {});
  const subscription = await prisma.subscription.findUnique({
    where: { id },
    include: {
      user: {
        select: {
          id: true,
          name: true
        }
      }
    }
  });

  if (!subscription) {
    throw new ServiceError(404, "Subscription not found.");
  }

  const baseDate =
    subscription.expiresAt.getTime() > Date.now() ? subscription.expiresAt : new Date();
  const nextExpiresAt = new Date(baseDate.getTime() + input.days * 24 * 60 * 60 * 1000);

  const updated = await prisma.$transaction(async (tx) => {
    const next = await tx.subscription.update({
      where: { id },
      data: {
        expiresAt: nextExpiresAt,
        status: SubscriptionStatus.ACTIVE,
        cancelledAt: null
      }
    });

    await tx.auditLog.create({
      data: {
        actorId: actor.id,
        action: "SUBSCRIPTION_EXTENDED",
        resourceType: "SUBSCRIPTION",
        resourceId: id,
        oldValue: {
          status: subscription.status,
          expiresAt: subscription.expiresAt.toISOString()
        },
        newValue: {
          status: next.status,
          expiresAt: next.expiresAt.toISOString(),
          daysExtended: input.days
        },
        ipAddress,
        userAgent
      }
    });

    return next;
  });

  await createAdminNotifications({
    type: "PAYMENT",
    title: "Subscription extended",
    body: `${subscription.user.name}'s subscription was extended by ${input.days} days.`,
    metadata: {
      path: "/subscriptions",
      subscriptionId: updated.id
    }
  });

  return {
    id: updated.id,
    status: updated.status,
    expiresAt: updated.expiresAt.toISOString()
  };
}
