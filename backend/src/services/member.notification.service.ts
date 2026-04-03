import { NotificationType, Prisma } from "@prisma/client";
import { z } from "zod";

import { serializeNotification } from "../utils/notifications";
import { prisma } from "../utils/prisma";
import { ServiceError } from "../utils/service-error";

type Actor = {
  id: string;
  roles: string[];
};

const MEMBER_ROLES = ["OWNER", "RENTER", "DELIVERY_AGENT"] as const;

const notificationsQuerySchema = z.object({
  type: z.nativeEnum(NotificationType).optional(),
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(100).default(20)
});

function ensureMember(actor: Actor): void {
  const hasMemberRole = MEMBER_ROLES.some((role) => actor.roles.includes(role));

  if (!hasMemberRole) {
    throw new ServiceError(403, "Forbidden");
  }
}

export async function getMemberNotifications(actor: Actor, query: unknown) {
  ensureMember(actor);

  const input = notificationsQuerySchema.parse(query);
  const where: Prisma.NotificationWhereInput = {
    userId: actor.id,
    ...(input.type ? { type: input.type } : {})
  };

  const [total, notifications, unreadCount] = await Promise.all([
    prisma.notification.count({ where }),
    prisma.notification.findMany({
      where,
      orderBy: {
        createdAt: "desc"
      },
      skip: (input.page - 1) * input.limit,
      take: input.limit
    }),
    prisma.notification.count({
      where: {
        userId: actor.id,
        isRead: false
      }
    })
  ]);

  return {
    items: notifications.map((notification) => serializeNotification(notification)),
    total,
    page: input.page,
    limit: input.limit,
    totalPages: Math.max(Math.ceil(total / input.limit), 1),
    unreadCount
  };
}

export async function markMemberNotificationRead(actor: Actor, notificationId: string) {
  ensureMember(actor);

  const id = z.string().uuid().parse(notificationId);
  const notification = await prisma.notification.findFirst({
    where: {
      id,
      userId: actor.id
    }
  });

  if (!notification) {
    throw new ServiceError(404, "Notification not found.");
  }

  if (notification.isRead) {
    return serializeNotification(notification);
  }

  const updated = await prisma.notification.update({
    where: {
      id
    },
    data: {
      isRead: true,
      readAt: new Date()
    }
  });

  return serializeNotification(updated);
}

export async function markAllMemberNotificationsRead(actor: Actor) {
  ensureMember(actor);

  await prisma.notification.updateMany({
    where: {
      userId: actor.id,
      isRead: false
    },
    data: {
      isRead: true,
      readAt: new Date()
    }
  });

  return {
    success: true
  };
}
