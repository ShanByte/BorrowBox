import { Prisma, ReviewType, SubscriptionStatus } from "@prisma/client";
import { z } from "zod";

import { estimateCoordinatesFromAddress, normalizePincode } from "../utils/location-estimate";
import { getEffectivePlatformSettings } from "../utils/platform-settings";
import { prisma } from "../utils/prisma";
import { ServiceError } from "../utils/service-error";
import { BORROWBOX_PLUS_PLAN, BORROWBOX_PLUS_PLANS } from "../utils/subscription-plan";

type Actor = {
  id: string;
  roles: string[];
};

const SAVED_ADDRESS_LIMIT = 8;

const updateRenterProfileSchema = z.object({
  name: z.string().trim().min(1).max(100),
  avatarUrl: z.string().trim().url().optional().or(z.literal(""))
});

const savedAddressSchemaBase = z.object({
  label: z.string().trim().min(1).max(60),
  addressText: z.string().trim().min(3).max(300),
  city: z.string().trim().min(2).max(100).optional(),
  pincode: z.string().trim().min(4).max(12).transform((value) => normalizePincode(value)).optional(),
  latitude: z.coerce.number().min(-90).max(90).optional(),
  longitude: z.coerce.number().min(-180).max(180).optional(),
  isDefault: z.coerce.boolean().optional(),
  deliveryNotes: z.string().trim().max(300).optional()
});

const savedAddressSchema = savedAddressSchemaBase.superRefine((value, ctx) => {
  const hasLatitude = value.latitude !== undefined;
  const hasLongitude = value.longitude !== undefined;

  if (hasLatitude !== hasLongitude) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["latitude"],
      message: "latitude and longitude must be provided together."
    });
  }
});

const savedAddressUpdateSchema = savedAddressSchemaBase
  .partial()
  .superRefine((value, ctx) => {
    const hasLatitude = value.latitude !== undefined;
    const hasLongitude = value.longitude !== undefined;

    if (hasLatitude !== hasLongitude) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["latitude"],
        message: "latitude and longitude must be provided together."
      });
    }
  })
  .refine((value) => Object.keys(value).length > 0, {
    message: "Provide at least one field to update."
  });

const renterReviewSchema = z.object({
  ownerRating: z.coerce.number().int().min(1).max(5),
  ownerComment: z.string().trim().max(1000).optional(),
  toolRating: z.coerce.number().int().min(1).max(5),
  toolComment: z.string().trim().max(1000).optional()
});

function ensureRenter(actor: Actor): void {
  if (!actor.roles.includes("RENTER")) {
    throw new ServiceError(403, "Forbidden");
  }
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

function serializeSavedAddress(address: {
  id: string;
  label: string;
  addressText: string;
  city: string | null;
  pincode: string | null;
  latitude: Prisma.Decimal | number;
  longitude: Prisma.Decimal | number;
  isDefault: boolean;
  deliveryNotes: string | null;
  createdAt: Date;
  updatedAt: Date;
}) {
  return {
    id: address.id,
    label: address.label,
    addressText: address.addressText,
    city: address.city,
    pincode: address.pincode,
    latitude: toNumber(address.latitude),
    longitude: toNumber(address.longitude),
    isDefault: address.isDefault,
    deliveryNotes: address.deliveryNotes,
    createdAt: address.createdAt.toISOString(),
    updatedAt: address.updatedAt.toISOString()
  };
}

function resolveSavedAddressCoordinates(input: {
  addressText: string;
  city?: string | null;
  pincode?: string | null;
  latitude?: number;
  longitude?: number;
}) {
  if (input.latitude !== undefined && input.longitude !== undefined) {
    return {
      latitude: input.latitude,
      longitude: input.longitude
    };
  }

  return estimateCoordinatesFromAddress({
    addressText: input.addressText,
    city: input.city,
    pincode: input.pincode
  });
}

export async function getRenterProfile(actor: Actor) {
  ensureRenter(actor);

  const [user, latestKyc, recentOrders] = await Promise.all([
    prisma.user.findUnique({
      where: { id: actor.id },
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        avatarUrl: true,
        isEmailVerified: true,
        isPhoneVerified: true,
        createdAt: true,
        roles: {
          where: {
            isActive: true
          },
          select: {
            role: true
          }
        },
        savedAddresses: {
          orderBy: [{ isDefault: "desc" }, { updatedAt: "desc" }],
          take: SAVED_ADDRESS_LIMIT,
          select: {
            id: true,
            label: true,
            addressText: true,
            city: true,
            pincode: true,
            latitude: true,
            longitude: true,
            isDefault: true,
            deliveryNotes: true,
            createdAt: true,
            updatedAt: true
          }
        }
      }
    }),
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
        createdAt: true,
        rejectionReason: true
      }
    }),
    prisma.order.findMany({
      where: {
        renterId: actor.id
      },
      orderBy: {
        createdAt: "desc"
      },
      take: 5,
      select: {
        id: true,
        deliveryAddress: true,
        deliveryLat: true,
        deliveryLng: true,
        createdAt: true
      }
    })
  ]);

  if (!user) {
    throw new ServiceError(404, "Profile not found.");
  }

  return {
    id: user.id,
    name: user.name,
    email: user.email,
    phone: user.phone,
    avatarUrl: user.avatarUrl,
    isEmailVerified: user.isEmailVerified,
    isPhoneVerified: user.isPhoneVerified,
    createdAt: user.createdAt.toISOString(),
    roles: user.roles.map((role) => role.role),
    kyc: latestKyc
      ? {
          id: latestKyc.id,
          status: latestKyc.status,
          createdAt: latestKyc.createdAt.toISOString(),
          rejectionReason: latestKyc.rejectionReason
        }
      : null,
    savedAddresses: user.savedAddresses.map(serializeSavedAddress),
    recentDeliveryAddresses: recentOrders.map((order) => ({
      id: order.id,
      addressText: order.deliveryAddress,
      latitude: toNumber(order.deliveryLat),
      longitude: toNumber(order.deliveryLng),
      createdAt: order.createdAt.toISOString()
    }))
  };
}

export async function updateRenterProfile(
  actor: Actor,
  payload: unknown,
  ipAddress?: string,
  userAgent?: string
) {
  ensureRenter(actor);

  const input = updateRenterProfileSchema.parse(payload);
  const updatedUser = await prisma.$transaction(async (tx) => {
    const nextUser = await tx.user.update({
      where: { id: actor.id },
      data: {
        name: input.name,
        avatarUrl: input.avatarUrl?.trim() ? input.avatarUrl.trim() : null
      },
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        avatarUrl: true,
        isEmailVerified: true,
        isPhoneVerified: true,
        updatedAt: true
      }
    });

    await tx.auditLog.create({
      data: {
        actorId: actor.id,
        action: "RENTER_PROFILE_UPDATED",
        resourceType: "USER",
        resourceId: actor.id,
        newValue: {
          name: nextUser.name,
          avatarUrl: nextUser.avatarUrl
        },
        ipAddress,
        userAgent
      }
    });

    return nextUser;
  });

  return {
    ...updatedUser,
    updatedAt: updatedUser.updatedAt.toISOString()
  };
}

export async function listSavedAddresses(actor: Actor) {
  ensureRenter(actor);

  const addresses = await prisma.savedAddress.findMany({
    where: {
      userId: actor.id
    },
    orderBy: [{ isDefault: "desc" }, { updatedAt: "desc" }]
  });

  return {
    items: addresses.map(serializeSavedAddress)
  };
}

export async function createSavedAddress(
  actor: Actor,
  payload: unknown,
  ipAddress?: string,
  userAgent?: string
) {
  ensureRenter(actor);

  const input = savedAddressSchema.parse(payload);
  const existingCount = await prisma.savedAddress.count({
    where: {
      userId: actor.id
    }
  });

  if (existingCount >= SAVED_ADDRESS_LIMIT) {
    throw new ServiceError(409, "You have reached the saved address limit.");
  }

  const address = await prisma.$transaction(async (tx) => {
    const shouldBeDefault = input.isDefault ?? existingCount === 0;
    const coordinates = resolveSavedAddressCoordinates(input);

    if (shouldBeDefault) {
      await tx.savedAddress.updateMany({
        where: { userId: actor.id },
        data: { isDefault: false }
      });
    }

    const nextAddress = await tx.savedAddress.create({
      data: {
        userId: actor.id,
        label: input.label,
        addressText: input.addressText,
        city: input.city?.trim() || null,
        pincode: input.pincode?.trim() || null,
        latitude: coordinates.latitude,
        longitude: coordinates.longitude,
        isDefault: shouldBeDefault,
        deliveryNotes: input.deliveryNotes?.trim() || null
      }
    });

    await tx.auditLog.create({
      data: {
        actorId: actor.id,
        action: "SAVED_ADDRESS_CREATED",
        resourceType: "SAVED_ADDRESS",
        resourceId: nextAddress.id,
        newValue: {
          label: nextAddress.label,
          isDefault: nextAddress.isDefault
        },
        ipAddress,
        userAgent
      }
    });

    return nextAddress;
  });

  return serializeSavedAddress(address);
}

export async function updateSavedAddress(
  actor: Actor,
  addressId: string,
  payload: unknown,
  ipAddress?: string,
  userAgent?: string
) {
  ensureRenter(actor);

  const id = z.string().uuid().parse(addressId);
  const input = savedAddressUpdateSchema.parse(payload);

  const existing = await prisma.savedAddress.findFirst({
    where: {
      id,
      userId: actor.id
    }
  });

  if (!existing) {
    throw new ServiceError(404, "Saved address not found.");
  }

  const updatedAddress = await prisma.$transaction(async (tx) => {
    const shouldBeDefault = input.isDefault === true;
    const nextAddressText = input.addressText ?? existing.addressText;
    const nextCity = input.city !== undefined ? input.city?.trim() || null : existing.city;
    const nextPincode =
      input.pincode !== undefined ? input.pincode?.trim() || null : existing.pincode;
    const coordinates =
      input.latitude !== undefined && input.longitude !== undefined
        ? {
            latitude: input.latitude,
            longitude: input.longitude
          }
        : input.addressText !== undefined || input.city !== undefined || input.pincode !== undefined
          ? estimateCoordinatesFromAddress({
              addressText: nextAddressText,
              city: nextCity,
              pincode: nextPincode
            })
          : null;

    if (shouldBeDefault) {
      await tx.savedAddress.updateMany({
        where: {
          userId: actor.id,
          id: {
            not: id
          }
        },
        data: { isDefault: false }
      });
    }

    const nextAddress = await tx.savedAddress.update({
      where: { id },
      data: {
        ...(input.label !== undefined ? { label: input.label } : {}),
        ...(input.addressText !== undefined ? { addressText: input.addressText } : {}),
        ...(input.city !== undefined ? { city: input.city?.trim() || null } : {}),
        ...(input.pincode !== undefined ? { pincode: input.pincode?.trim() || null } : {}),
        ...(coordinates ? { latitude: coordinates.latitude, longitude: coordinates.longitude } : {}),
        ...(input.deliveryNotes !== undefined
          ? { deliveryNotes: input.deliveryNotes?.trim() || null }
          : {}),
        ...(input.isDefault !== undefined ? { isDefault: input.isDefault } : {})
      }
    });

    await tx.auditLog.create({
      data: {
        actorId: actor.id,
        action: "SAVED_ADDRESS_UPDATED",
        resourceType: "SAVED_ADDRESS",
        resourceId: id,
        oldValue: {
          label: existing.label,
          isDefault: existing.isDefault
        },
        newValue: {
          label: nextAddress.label,
          isDefault: nextAddress.isDefault
        },
        ipAddress,
        userAgent
      }
    });

    return nextAddress;
  });

  return serializeSavedAddress(updatedAddress);
}

export async function deleteSavedAddress(
  actor: Actor,
  addressId: string,
  ipAddress?: string,
  userAgent?: string
) {
  ensureRenter(actor);

  const id = z.string().uuid().parse(addressId);
  const address = await prisma.savedAddress.findFirst({
    where: {
      id,
      userId: actor.id
    }
  });

  if (!address) {
    throw new ServiceError(404, "Saved address not found.");
  }

  await prisma.$transaction(async (tx) => {
    await tx.savedAddress.delete({
      where: { id }
    });

    if (address.isDefault) {
      const nextAddress = await tx.savedAddress.findFirst({
        where: { userId: actor.id },
        orderBy: {
          updatedAt: "desc"
        }
      });

      if (nextAddress) {
        await tx.savedAddress.update({
          where: { id: nextAddress.id },
          data: {
            isDefault: true
          }
        });
      }
    }

    await tx.auditLog.create({
      data: {
        actorId: actor.id,
        action: "SAVED_ADDRESS_DELETED",
        resourceType: "SAVED_ADDRESS",
        resourceId: id,
        oldValue: {
          label: address.label,
          isDefault: address.isDefault
        },
        ipAddress,
        userAgent
      }
    });
  });

  return {
    id,
    deleted: true
  };
}

export async function getRenterSubscriptionSummary(actor: Actor) {
  ensureRenter(actor);

  const [settings, subscription, orderAggregate] = await Promise.all([
    getEffectivePlatformSettings(),
    prisma.subscription.findUnique({
      where: {
        userId: actor.id
      }
    }),
    prisma.order.aggregate({
      where: {
        renterId: actor.id,
        status: {
          not: "CANCELLED"
        }
      },
      _count: {
        id: true
      },
      _sum: {
        platformFeeRenter: true,
        totalAmount: true
      }
    })
  ]);

  const currentSubscription =
    subscription && subscription.status === SubscriptionStatus.ACTIVE && subscription.expiresAt >= new Date()
      ? subscription
      : null;

  const totalPlatformFeesPaid = toNumber(orderAggregate._sum.platformFeeRenter);
  const bookingCount = orderAggregate._count.id;
  const averageFeePerBooking = bookingCount > 0 ? totalPlatformFeesPaid / bookingCount : 0;
  const breakEvenBookings = averageFeePerBooking > 0
    ? Math.ceil(BORROWBOX_PLUS_PLAN.annualPrice / averageFeePerBooking)
    : null;
  const projectedAnnualSavings = roundCurrency(Math.max(totalPlatformFeesPaid, settings.platformFeeRenter * 400));
  const projectedMonthlySavings = roundCurrency(projectedAnnualSavings / 12);
  const monthlyBreakEvenBookings = averageFeePerBooking > 0
    ? Math.ceil(BORROWBOX_PLUS_PLANS.monthly.price / averageFeePerBooking)
    : null;

  return {
    plan: {
      name: BORROWBOX_PLUS_PLANS.annual.familyName,
      annualPrice: BORROWBOX_PLUS_PLAN.annualPrice,
      currency: BORROWBOX_PLUS_PLAN.currency,
      renterFeePercentWaived: settings.platformFeeRenter
    },
    plans: {
      monthly: {
        key: BORROWBOX_PLUS_PLANS.monthly.key,
        name: BORROWBOX_PLUS_PLANS.monthly.name,
        billingLabel: BORROWBOX_PLUS_PLANS.monthly.billingLabel,
        price: BORROWBOX_PLUS_PLANS.monthly.price,
        currency: BORROWBOX_PLUS_PLANS.monthly.currency,
        durationDays: BORROWBOX_PLUS_PLANS.monthly.durationDays,
        projectedSavings: projectedMonthlySavings,
        breakEvenBookings: monthlyBreakEvenBookings
      },
      annual: {
        key: BORROWBOX_PLUS_PLANS.annual.key,
        name: BORROWBOX_PLUS_PLANS.annual.name,
        billingLabel: BORROWBOX_PLUS_PLANS.annual.billingLabel,
        price: BORROWBOX_PLUS_PLANS.annual.price,
        currency: BORROWBOX_PLUS_PLANS.annual.currency,
        durationDays: BORROWBOX_PLUS_PLANS.annual.durationDays,
        projectedSavings: projectedAnnualSavings,
        breakEvenBookings
      }
    },
    currentSubscription: currentSubscription
      ? {
          id: currentSubscription.id,
          planName: currentSubscription.planName,
          price: toNumber(currentSubscription.price),
          currency: currentSubscription.currency,
          startsAt: currentSubscription.startsAt.toISOString(),
          expiresAt: currentSubscription.expiresAt.toISOString(),
          status: currentSubscription.status,
          autoRenew: currentSubscription.autoRenew
        }
      : null,
    savings: {
      lifetimeBookings: bookingCount,
      platformFeesPaid: totalPlatformFeesPaid,
      projectedAnnualSavings,
      projectedMonthlySavings,
      breakEvenBookings,
      monthlyBreakEvenBookings
    }
  };
}

export async function getRenterReviewStatus(actor: Actor, orderId: string) {
  ensureRenter(actor);

  const id = z.string().uuid().parse(orderId);
  const order = await prisma.order.findUnique({
    where: { id },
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
      owner: {
        select: {
          id: true,
          name: true,
          avatarUrl: true
        }
      },
      reviews: {
        where: {
          reviewerId: actor.id
        },
        select: {
          id: true,
          reviewType: true,
          rating: true,
          comment: true,
          createdAt: true
        }
      }
    }
  });

  if (!order || order.renterId !== actor.id) {
    throw new ServiceError(404, "Order not found.");
  }

  const ownerReview = order.reviews.find((review) => review.reviewType === ReviewType.RENTER_TO_OWNER);
  const toolReview = order.reviews.find((review) => review.reviewType === ReviewType.TOOL_REVIEW);
  const eligible = order.status === "COMPLETED" && !ownerReview && !toolReview;

  return {
    eligible,
    reason:
      order.status !== "COMPLETED"
        ? "Reviews become available once the rental is completed."
        : ownerReview || toolReview
          ? "This order has already been reviewed."
          : null,
    order: {
      id: order.id,
      status: order.status,
      endDatetime: order.endDatetime.toISOString(),
      actualReturnDatetime: order.actualReturnDatetime?.toISOString() ?? null,
      tool: {
        id: order.tool.id,
        name: order.tool.name,
        image: order.tool.images[0]?.url ?? null
      },
      owner: order.owner
    },
    existingReview: ownerReview || toolReview
      ? {
          ownerReview: ownerReview
            ? {
                id: ownerReview.id,
                rating: ownerReview.rating,
                comment: ownerReview.comment,
                createdAt: ownerReview.createdAt.toISOString()
              }
            : null,
          toolReview: toolReview
            ? {
                id: toolReview.id,
                rating: toolReview.rating,
                comment: toolReview.comment,
                createdAt: toolReview.createdAt.toISOString()
              }
            : null
        }
      : null
  };
}

export async function submitRenterReview(
  actor: Actor,
  orderId: string,
  payload: unknown,
  ipAddress?: string,
  userAgent?: string
) {
  ensureRenter(actor);

  const id = z.string().uuid().parse(orderId);
  const input = renterReviewSchema.parse(payload);
  const order = await prisma.order.findUnique({
    where: { id },
    include: {
      reviews: {
        where: {
          reviewerId: actor.id
        },
        select: {
          id: true,
          reviewType: true
        }
      }
    }
  });

  if (!order || order.renterId !== actor.id) {
    throw new ServiceError(404, "Order not found.");
  }

  if (order.status !== "COMPLETED") {
    throw new ServiceError(409, "Reviews can only be submitted after the order is completed.");
  }

  if (order.reviews.length > 0) {
    throw new ServiceError(409, "You have already reviewed this order.");
  }

  const reviewResult = await prisma.$transaction(async (tx) => {
    const ownerReview = await tx.review.create({
      data: {
        orderId: order.id,
        reviewerId: actor.id,
        revieweeId: order.ownerId,
        rating: input.ownerRating,
        comment: input.ownerComment?.trim() || null,
        reviewType: ReviewType.RENTER_TO_OWNER
      }
    });

    const toolReview = await tx.review.create({
      data: {
        orderId: order.id,
        reviewerId: actor.id,
        revieweeId: order.ownerId,
        toolId: order.toolId,
        rating: input.toolRating,
        comment: input.toolComment?.trim() || null,
        reviewType: ReviewType.TOOL_REVIEW
      }
    });

    await tx.auditLog.create({
      data: {
        actorId: actor.id,
        action: "RENTER_REVIEW_SUBMITTED",
        resourceType: "ORDER",
        resourceId: order.id,
        newValue: {
          ownerReviewId: ownerReview.id,
          toolReviewId: toolReview.id,
          ownerRating: ownerReview.rating,
          toolRating: toolReview.rating
        },
        ipAddress,
        userAgent
      }
    });

    return {
      ownerReview,
      toolReview
    };
  });

  return {
    orderId: order.id,
    submitted: true,
    ownerReview: {
      id: reviewResult.ownerReview.id,
      rating: reviewResult.ownerReview.rating
    },
    toolReview: {
      id: reviewResult.toolReview.id,
      rating: reviewResult.toolReview.rating
    }
  };
}
