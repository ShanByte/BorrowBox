import { Notification, NotificationType, Prisma } from "@prisma/client";

import { prisma } from "./prisma";
import { emitNotificationNew } from "./socket";

type NotificationWithPath = Notification & {
  metadata: Prisma.JsonValue | null;
};

type CreateAdminNotificationsInput = {
  type: NotificationType;
  title: string;
  body: string;
  metadata?: Prisma.InputJsonValue;
  sentVia?: string[];
  excludeUserId?: string;
};

function getMetadataPath(metadata: Prisma.JsonValue | null | undefined): string | null {
  if (!metadata || typeof metadata !== "object" || Array.isArray(metadata)) {
    return null;
  }

  const pathValue = (metadata as Record<string, unknown>).path;
  return typeof pathValue === "string" ? pathValue : null;
}

export function serializeNotification(notification: NotificationWithPath) {
  return {
    id: notification.id,
    title: notification.title,
    body: notification.body,
    type: notification.type,
    isRead: notification.isRead,
    createdAt: notification.createdAt.toISOString(),
    readAt: notification.readAt?.toISOString() ?? null,
    path: getMetadataPath(notification.metadata),
    metadata:
      notification.metadata && typeof notification.metadata === "object" && !Array.isArray(notification.metadata)
        ? notification.metadata
        : null
  };
}

async function getActiveAdminIds(excludeUserId?: string): Promise<string[]> {
  const admins = await prisma.user.findMany({
    where: {
      deletedAt: null,
      ...(excludeUserId ? { id: { not: excludeUserId } } : {}),
      roles: {
        some: {
          role: "ADMIN",
          isActive: true
        }
      }
    },
    select: {
      id: true
    }
  });

  return admins.map((admin) => admin.id);
}

type CreateUserNotificationsInput = {
  userIds: string[];
  type: NotificationType;
  title: string;
  body: string;
  metadata?: Prisma.InputJsonValue;
  sentVia?: string[];
};

export async function createUserNotifications({
  userIds,
  type,
  title,
  body,
  metadata,
  sentVia
}: CreateUserNotificationsInput): Promise<void> {
  const uniqueUserIds = Array.from(new Set(userIds.filter(Boolean)));

  for (const userId of uniqueUserIds) {
    const notification = await prisma.notification.create({
      data: {
        userId,
        title,
        body,
        type,
        metadata: metadata ?? undefined,
        sentVia: sentVia ?? ["IN_APP"]
      }
    });

    emitNotificationNew(userId, serializeNotification(notification));
  }
}

export async function createAdminNotifications({
  type,
  title,
  body,
  metadata,
  sentVia,
  excludeUserId
}: CreateAdminNotificationsInput): Promise<void> {
  const adminIds = await getActiveAdminIds(excludeUserId);
  await createUserNotifications({
    userIds: adminIds,
    type,
    title,
    body,
    metadata,
    sentVia
  });
}
