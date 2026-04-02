import { prisma } from "./prisma";

const DELIVERY_ONLINE_WINDOW_MS = 30 * 60 * 1000;

export function getDeliveryOnlineStatus(
  isDeliveryOnline: boolean,
  lastSeenAt: Date | null
): "ONLINE" | "OFFLINE" {
  if (!isDeliveryOnline || !lastSeenAt) {
    return "OFFLINE";
  }

  return Date.now() - lastSeenAt.getTime() <= DELIVERY_ONLINE_WINDOW_MS
    ? "ONLINE"
    : "OFFLINE";
}

export async function touchDeliveryPresence(userId: string): Promise<void> {
  await prisma.user.updateMany({
    where: {
      id: userId,
      deletedAt: null
    },
    data: {
      deliveryLastSeenAt: new Date()
    }
  });
}

export async function touchDeliveryPresenceForRoles(
  userId: string,
  roles: string[]
): Promise<void> {
  if (!roles.includes("DELIVERY_AGENT")) {
    return;
  }

  await touchDeliveryPresence(userId);
}
