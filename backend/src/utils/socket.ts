import type { Server as HttpServer } from "http";

import { Server } from "socket.io";

import { verifyAccessToken } from "./jwt";
import { prisma } from "./prisma";

let io: Server | null = null;

type SocketUser = {
  id: string;
  email: string;
  roles: string[];
};

function getAllowedOrigin(): string {
  return (process.env.FRONTEND_URL || "http://localhost:5173").replace(/\/+$/, "");
}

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

export function initSocketServer(server: HttpServer): Server {
  if (io) {
    return io;
  }

  io = new Server(server, {
    cors: {
      origin: getAllowedOrigin(),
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
  });

  return io;
}

export function emitDeliveryUpdate(payload: unknown): void {
  io?.to("role:ADMIN").emit("delivery:update", payload);
}

export function emitNotificationNew(userId: string, payload: unknown): void {
  io?.to(`user:${userId}`).emit("notification:new", payload);
}
