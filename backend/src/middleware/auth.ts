import { Request, Response, NextFunction } from "express";

import { prisma } from "../utils/prisma";
import { verifyAccessToken, AccessPayload } from "../utils/jwt";

const COOKIE_NAME = "accessToken";

export interface AuthUser {
  id: string;
  email: string;
  roles: string[];
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}

export async function authenticate(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  const token = req.cookies?.[COOKIE_NAME];
  if (!token) {
    res.status(401).json({ message: "Unauthorized" });
    return;
  }

  try {
    const payload = verifyAccessToken(token) as AccessPayload;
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

    if (!user) {
      res.status(401).json({ message: "Unauthorized" });
      return;
    }

    if (user.isFrozen) {
      res.status(403).json({ message: "Account suspended" });
      return;
    }

    req.user = {
      id: payload.userId,
      email: user.email,
      roles: user.roles.map((role) => role.role)
    };
    next();
  } catch {
    res.status(401).json({ message: "Unauthorized" });
  }
}

export function requireRole(...roles: string[]) {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({ message: "Unauthorized" });
      return;
    }
    const hasRole = roles.some((r) => req.user!.roles.includes(r));
    if (!hasRole) {
      res.status(403).json({ message: "Forbidden" });
      return;
    }
    next();
  };
}
