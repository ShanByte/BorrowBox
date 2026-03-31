import {
  NotificationType,
  OrderStatus,
  ReviewType,
  type ChatMessageType,
  type DisputeStatus
} from "@prisma/client";
import { z } from "zod";

import { createAdminNotifications, createUserNotifications } from "../utils/notifications";
import { prisma } from "../utils/prisma";
import { ServiceError } from "../utils/service-error";
import {
  emitOrderChatMessage,
  emitOrderDisputeUpdate
} from "../utils/socket";

type Actor = {
  id: string;
  roles: string[];
};

const orderChatMessageSchema = z.object({
  body: z.string().trim().min(1).max(1200)
});

const orderDisputeSchema = z.object({
  title: z.string().trim().min(5).max(120),
  description: z.string().trim().min(20).max(2000)
});

const ownerReviewSchema = z.object({
  renterRating: z.coerce.number().int().min(1).max(5),
  renterComment: z.string().trim().max(1000).optional()
});

function parseOrderId(orderId: string) {
  return z.string().uuid().parse(orderId);
}

function canAccessOrder(
  actor: Actor,
  order: {
    ownerId: string;
    renterId: string;
  }
) {
  return actor.roles.includes("ADMIN") || order.ownerId === actor.id || order.renterId === actor.id;
}

async function getAccessibleOrder(actor: Actor, orderId: string) {
  const id = parseOrderId(orderId);
  const order = await prisma.order.findUnique({
    where: { id },
    select: {
      id: true,
      status: true,
      ownerId: true,
      renterId: true,
      tool: {
        select: {
          id: true,
          name: true
        }
      },
      owner: {
        select: {
          id: true,
          name: true,
          email: true,
          avatarUrl: true
        }
      },
      renter: {
        select: {
          id: true,
          name: true,
          email: true,
          avatarUrl: true
        }
      }
    }
  });

  if (!order) {
    throw new ServiceError(404, "Order not found.");
  }

  if (!canAccessOrder(actor, order)) {
    throw new ServiceError(403, "Forbidden");
  }

  return order;
}

function serializeChatMessage(message: {
  id: string;
  orderId: string;
  type: ChatMessageType;
  body: string;
  createdAt: Date;
  sender: {
    id: string;
    name: string;
    avatarUrl: string | null;
  };
}) {
  return {
    id: message.id,
    orderId: message.orderId,
    type: message.type,
    body: message.body,
    createdAt: message.createdAt.toISOString(),
    sender: message.sender
  };
}

function serializeDispute(dispute: {
  id: string;
  orderId: string;
  status: DisputeStatus;
  title: string;
  description: string;
  resolution: string | null;
  resolutionNotes: string | null;
  createdAt: Date;
  updatedAt: Date;
  resolvedAt: Date | null;
  filedBy: {
    id: string;
    name: string;
    email: string;
  };
  resolvedBy: {
    id: string;
    name: string;
    email: string;
  } | null;
}) {
  return {
    id: dispute.id,
    orderId: dispute.orderId,
    status: dispute.status,
    title: dispute.title,
    description: dispute.description,
    resolution: dispute.resolution,
    resolutionNotes: dispute.resolutionNotes,
    createdAt: dispute.createdAt.toISOString(),
    updatedAt: dispute.updatedAt.toISOString(),
    resolvedAt: dispute.resolvedAt?.toISOString() ?? null,
    filedBy: dispute.filedBy,
    resolvedBy: dispute.resolvedBy
  };
}

export async function listOrderChatMessages(actor: Actor, orderId: string) {
  const order = await getAccessibleOrder(actor, orderId);
  const items = await prisma.orderChatMessage.findMany({
    where: {
      orderId: order.id
    },
    orderBy: {
      createdAt: "asc"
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
  });

  return {
    items: items.map(serializeChatMessage)
  };
}

export async function createOrderChatMessage(
  actor: Actor,
  orderId: string,
  payload: unknown,
  ipAddress?: string,
  userAgent?: string
) {
  const order = await getAccessibleOrder(actor, orderId);
  const input = orderChatMessageSchema.parse(payload);

  if (actor.id !== order.ownerId && actor.id !== order.renterId) {
    throw new ServiceError(403, "Only renters and owners can send order messages.");
  }

  const message = await prisma.$transaction(async (tx) => {
    const nextMessage = await tx.orderChatMessage.create({
      data: {
        orderId: order.id,
        senderId: actor.id,
        body: input.body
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
    });

    await tx.auditLog.create({
      data: {
        actorId: actor.id,
        action: "ORDER_CHAT_MESSAGE_SENT",
        resourceType: "ORDER",
        resourceId: order.id,
        newValue: {
          messageId: nextMessage.id,
          senderId: actor.id,
          messageType: nextMessage.type
        },
        ipAddress,
        userAgent
      }
    });

    return nextMessage;
  });

  const senderName = actor.id === order.owner.id ? order.owner.name : order.renter.name;
  await createUserNotifications({
    userIds: [order.ownerId, order.renterId].filter((userId) => userId !== actor.id),
    type: NotificationType.CHAT,
    title: `New message on ${order.tool.name}`,
    body: `${senderName}: ${input.body.slice(0, 120)}`,
    metadata: {
      orderId: order.id
    }
  });

  const serializedMessage = serializeChatMessage(message);
  emitOrderChatMessage(order.id, serializedMessage);
  return serializedMessage;
}

export async function getOrderDispute(actor: Actor, orderId: string) {
  const order = await getAccessibleOrder(actor, orderId);
  const dispute = await prisma.orderDispute.findUnique({
    where: {
      orderId: order.id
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

  return {
    dispute: dispute ? serializeDispute(dispute) : null
  };
}

export async function fileOrderDispute(
  actor: Actor,
  orderId: string,
  payload: unknown,
  ipAddress?: string,
  userAgent?: string
) {
  const order = await getAccessibleOrder(actor, orderId);
  const input = orderDisputeSchema.parse(payload);

  if (actor.id !== order.ownerId && actor.id !== order.renterId) {
    throw new ServiceError(403, "Only the renter or owner can file a dispute.");
  }

  if (order.status === OrderStatus.CANCELLED) {
    throw new ServiceError(409, "Cancelled orders cannot be disputed.");
  }

  const existingDispute = await prisma.orderDispute.findUnique({
    where: {
      orderId: order.id
    }
  });

  if (existingDispute) {
    throw new ServiceError(409, "A dispute already exists for this order.");
  }

  const actingUser = actor.id === order.owner.id ? order.owner : order.renter;
  const otherPartyId = actor.id === order.ownerId ? order.renterId : order.ownerId;
  const otherPartyName = actor.id === order.ownerId ? order.renter.name : order.owner.name;

  const result = await prisma.$transaction(async (tx) => {
    const dispute = await tx.orderDispute.create({
      data: {
        orderId: order.id,
        filedById: actor.id,
        title: input.title,
        description: input.description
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

    await tx.order.update({
      where: {
        id: order.id
      },
      data: {
        status: OrderStatus.DISPUTED
      }
    });

    const systemMessage = await tx.orderChatMessage.create({
      data: {
        orderId: order.id,
        senderId: actor.id,
        type: "SYSTEM",
        body: `${actingUser.name} opened a dispute: ${input.title}`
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
    });

    await tx.auditLog.create({
      data: {
        actorId: actor.id,
        action: "ORDER_DISPUTE_FILED",
        resourceType: "ORDER",
        resourceId: order.id,
        newValue: {
          disputeId: dispute.id,
          title: dispute.title,
          filedById: actor.id
        },
        ipAddress,
        userAgent
      }
    });

    return { dispute, systemMessage };
  });

  await createUserNotifications({
    userIds: [otherPartyId],
    type: NotificationType.DISPUTE,
    title: `Dispute opened for ${order.tool.name}`,
    body: `${actingUser.name} opened a dispute on this order. Please review the issue details.`,
    metadata: {
      orderId: order.id
    }
  });

  await createAdminNotifications({
    type: NotificationType.DISPUTE,
    title: `Dispute opened for ${order.tool.name}`,
    body: `${actingUser.name} filed a dispute involving ${otherPartyName}.`,
    metadata: {
      path: `/orders/${order.id}`,
      orderId: order.id
    }
  });

  const serializedDispute = serializeDispute(result.dispute);
  emitOrderDisputeUpdate(order.id, serializedDispute);
  emitOrderChatMessage(order.id, serializeChatMessage(result.systemMessage));

  return {
    dispute: serializedDispute
  };
}

export async function getOwnerReviewStatus(actor: Actor, orderId: string) {
  parseOrderId(orderId);

  if (!actor.roles.includes("OWNER")) {
    throw new ServiceError(403, "Forbidden");
  }

  const order = await prisma.order.findUnique({
    where: { id: orderId },
    include: {
      tool: {
        select: {
          id: true,
          name: true
        }
      },
      renter: {
        select: {
          id: true,
          name: true,
          avatarUrl: true
        }
      },
      reviews: {
        where: {
          reviewerId: actor.id,
          reviewType: ReviewType.OWNER_TO_RENTER
        },
        select: {
          id: true,
          rating: true,
          comment: true,
          createdAt: true
        }
      }
    }
  });

  if (!order || order.ownerId !== actor.id) {
    throw new ServiceError(404, "Order not found.");
  }

  const existingReview = order.reviews[0] ?? null;

  return {
    eligible: order.status === OrderStatus.COMPLETED && !existingReview,
    reason:
      order.status !== OrderStatus.COMPLETED
        ? "Owner reviews become available once the order is completed."
        : existingReview
          ? "You have already reviewed this renter."
          : null,
    order: {
      id: order.id,
      status: order.status,
      tool: order.tool,
      renter: order.renter
    },
    existingReview: existingReview
      ? {
          id: existingReview.id,
          rating: existingReview.rating,
          comment: existingReview.comment,
          createdAt: existingReview.createdAt.toISOString()
        }
      : null
  };
}

export async function submitOwnerReview(
  actor: Actor,
  orderId: string,
  payload: unknown,
  ipAddress?: string,
  userAgent?: string
) {
  parseOrderId(orderId);

  if (!actor.roles.includes("OWNER")) {
    throw new ServiceError(403, "Forbidden");
  }

  const input = ownerReviewSchema.parse(payload);
  const order = await prisma.order.findUnique({
    where: { id: orderId },
    include: {
      reviews: {
        where: {
          reviewerId: actor.id,
          reviewType: ReviewType.OWNER_TO_RENTER
        },
        select: {
          id: true
        }
      },
      renter: {
        select: {
          id: true,
          name: true
        }
      }
    }
  });

  if (!order || order.ownerId !== actor.id) {
    throw new ServiceError(404, "Order not found.");
  }

  if (order.status !== OrderStatus.COMPLETED) {
    throw new ServiceError(409, "Owner reviews can only be submitted after the order is completed.");
  }

  if (order.reviews.length > 0) {
    throw new ServiceError(409, "You have already reviewed this renter.");
  }

  const review = await prisma.$transaction(async (tx) => {
    const nextReview = await tx.review.create({
      data: {
        orderId: order.id,
        reviewerId: actor.id,
        revieweeId: order.renterId,
        rating: input.renterRating,
        comment: input.renterComment?.trim() || null,
        reviewType: ReviewType.OWNER_TO_RENTER
      }
    });

    await tx.auditLog.create({
      data: {
        actorId: actor.id,
        action: "OWNER_REVIEW_SUBMITTED",
        resourceType: "ORDER",
        resourceId: order.id,
        newValue: {
          reviewId: nextReview.id,
          renterRating: nextReview.rating
        },
        ipAddress,
        userAgent
      }
    });

    return nextReview;
  });

  await createUserNotifications({
    userIds: [order.renterId],
    type: NotificationType.BOOKING,
    title: "Owner feedback added",
    body: `${order.renter.name}, the owner has left feedback on your completed order.`,
    metadata: {
      orderId: order.id
    }
  });

  return {
    orderId: order.id,
    submitted: true,
    review: {
      id: review.id,
      rating: review.rating,
      comment: review.comment,
      createdAt: review.createdAt.toISOString()
    }
  };
}
