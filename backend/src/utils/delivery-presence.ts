import { prisma } from "./prisma";

const DELIVERY_ONLINE_WINDOW_MS = 30 * 60 * 1000;

// Throttle presence updates to avoid a DB write on every /auth/me call.
// Only update if the last touch was more than 5 minutes ago.
const PRESENCE_THROTTLE_MS = 5 * 60 * 1000;
const lastTouchTimestamps = new Map<string, number>();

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
  const now = Date.now();
  const lastTouch = lastTouchTimestamps.get(userId) ?? 0;

  if (now - lastTouch < PRESENCE_THROTTLE_MS) {
    return;
  }

  lastTouchTimestamps.set(userId, now);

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
