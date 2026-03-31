import type { Server as HttpServer } from "http";

import { Server } from "socket.io";

import { getFrontendUrls } from "./frontend-url";
import { verifyAccessToken } from "./jwt";
import { prisma } from "./prisma";

let io: Server | null = null;

type SocketUser = {
  id: string;
  email: string;
  name: string;
  roles: string[];
};

function getCookieValue(cookieHeader: string | undefined, name: string): string | null {
  if (!cookieHeader) {
    return null;
  }

  const cookies = cookieHeader.split(";").map((part) => part.trim());
  const target = cookies.find((cookie) => cookie.startsWith(`${name}=`));

  if (!target) {
    return null;
  }

  return decodeURIComponent(target.slice(name.length + 1));
}

function getOrderRoom(orderId: string) {
  return `order:${orderId}`;
}

async function canJoinOrderRoom(user: SocketUser, orderId: string): Promise<boolean> {
  if (user.roles.includes("ADMIN")) {
    return true;
  }

  const order = await prisma.order.findFirst({
    where: {
      id: orderId,
      OR: [{ ownerId: user.id }, { renterId: user.id }]
    },
    select: {
      id: true
    }
  });

  return Boolean(order);
}

export function initSocketServer(server: HttpServer): Server {
  if (io) {
    return io;
  }

  io = new Server(server, {
    cors: {
      origin: getFrontendUrls(),
      credentials: true
    }
  });

  io.use(async (socket, next) => {
    try {
      const token = getCookieValue(socket.handshake.headers.cookie, "accessToken");
      if (!token) {
        next(new Error("Unauthorized"));
        return;
      }

      const payload = verifyAccessToken(token);
      const user = await prisma.user.findFirst({
        where: {
          id: payload.userId,
          deletedAt: null
        },
        select: {
          email: true,
          name: true,
          isFrozen: true,
          roles: {
            where: {
              isActive: true
            },
            select: {
              role: true
            }
          }
        }
      });

      if (!user || user.isFrozen) {
        next(new Error("Unauthorized"));
        return;
      }

      socket.data.user = {
        id: payload.userId,
        email: user.email,
        name: user.name,
        roles: user.roles.map((role) => role.role)
      } satisfies SocketUser;
      next();
    } catch {
      next(new Error("Unauthorized"));
    }
  });

  io.on("connection", (socket) => {
    const user = socket.data.user as SocketUser | undefined;

    if (user) {
      socket.join(`user:${user.id}`);

      user.roles.forEach((role) => {
        socket.join(`role:${role}`);
      });
    }

    socket.emit("system:connected", {
      connected: true,
      at: new Date().toISOString(),
      userId: user?.id ?? null
    });

    socket.on("order:join", async (orderId: string, callback?: (result: { ok: boolean; message?: string }) => void) => {
      try {
        if (!user || typeof orderId !== "string") {
          callback?.({ ok: false, message: "Unauthorized" });
          return;
        }

        const allowed = await canJoinOrderRoom(user, orderId);
        if (!allowed) {
          callback?.({ ok: false, message: "Forbidden" });
          return;
        }

        await socket.join(getOrderRoom(orderId));
        callback?.({ ok: true });
      } catch {
        callback?.({ ok: false, message: "Could not join room" });
      }
    });

    socket.on("order:leave", (orderId: string) => {
      if (typeof orderId !== "string") {
        return;
      }

      void socket.leave(getOrderRoom(orderId));
    });

    socket.on(
      "chat:typing",
      async (
        payload: { orderId?: string; isTyping?: boolean },
        callback?: (result: { ok: boolean; message?: string }) => void
      ) => {
        try {
          if (!user || typeof payload?.orderId !== "string") {
            callback?.({ ok: false, message: "Unauthorized" });
            return;
          }

          const allowed = await canJoinOrderRoom(user, payload.orderId);
          if (!allowed) {
            callback?.({ ok: false, message: "Forbidden" });
            return;
          }

          socket.to(getOrderRoom(payload.orderId)).emit("chat:typing", {
            orderId: payload.orderId,
            isTyping: Boolean(payload.isTyping),
            user: {
              id: user.id,
              email: user.email,
              name: user.name
            }
          });

          callback?.({ ok: true });
        } catch {
          callback?.({ ok: false, message: "Could not emit typing state" });
        }
      }
    );
  });

  return io;
}

export function emitDeliveryUpdate(payload: unknown): void {
  io?.to("role:ADMIN").emit("delivery:update", payload);

  const orderId =
    payload && typeof payload === "object" && "orderId" in payload && typeof payload.orderId === "string"
      ? payload.orderId
      : null;

  if (orderId) {
    io?.to(getOrderRoom(orderId)).emit("delivery:update", payload);
  }
}

export function emitNotificationNew(userId: string, payload: unknown): void {
  io?.to(`user:${userId}`).emit("notification:new", payload);
}

export function emitOrderChatMessage(orderId: string, payload: unknown): void {
  io?.to(getOrderRoom(orderId)).emit("chat:message", payload);
}

export function emitOrderDisputeUpdate(orderId: string, payload: unknown): void {
  io?.to(getOrderRoom(orderId)).emit("dispute:update", payload);
}
