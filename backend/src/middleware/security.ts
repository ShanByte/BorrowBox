import crypto from "crypto";
import helmet from "helmet";
import { NextFunction, Request, RequestHandler, Response } from "express";

const CSRF_COOKIE_NAME = "csrfToken";
const CSRF_HEADER_NAME = "x-csrf-token";
const MUTATING_METHODS = new Set(["POST", "PATCH", "DELETE"]);

function isProduction(): boolean {
  return process.env.NODE_ENV === "production";
}

function getConfiguredOrigin(rawUrl: string | undefined): string | null {
  const value = rawUrl?.trim();

  if (!value) {
    return null;
  }

  try {
    return new URL(value).origin;
  } catch {
    return null;
  }
}

function getAllowedMediaOrigins(): string[] {
  const configuredOrigins = [
    getConfiguredOrigin(process.env.SUPABASE_URL),
    "https://images.unsplash.com",
    "https://plus.unsplash.com"
  ].filter((value): value is string => Boolean(value));

  return Array.from(new Set(configuredOrigins));
}

function createCsrfToken(): string {
  return crypto.randomBytes(32).toString("hex");
}

function isWebhookRequest(req: Request): boolean {
  return req.originalUrl === "/api/payments/webhook";
}

function safeCompare(left: string, right: string): boolean {
  const leftBuffer = Buffer.from(left, "utf8");
  const rightBuffer = Buffer.from(right, "utf8");

  if (leftBuffer.length !== rightBuffer.length) {
    return false;
  }

  return crypto.timingSafeEqual(leftBuffer, rightBuffer);
}

function setCsrfCookie(res: Response, token: string): void {
  res.cookie(CSRF_COOKIE_NAME, token, {
    httpOnly: false,
    sameSite: "strict",
    secure: isProduction(),
    path: "/"
  });
}

const csrfMiddleware: RequestHandler = (req, res, next) => {
  if (isWebhookRequest(req)) {
    next();
    return;
  }

  if (req.method === "GET") {
    const existingToken = req.cookies?.[CSRF_COOKIE_NAME];
    const csrfToken =
      typeof existingToken === "string" && existingToken.length > 0
        ? existingToken
        : createCsrfToken();

    setCsrfCookie(res, csrfToken);
    res.locals.csrfToken = csrfToken;
    next();
    return;
  }

  if (MUTATING_METHODS.has(req.method)) {
    const cookieToken = req.cookies?.[CSRF_COOKIE_NAME];
    const headerToken = req.get(CSRF_HEADER_NAME);

    if (typeof cookieToken !== "string" || cookieToken.length === 0) {
      const freshToken = createCsrfToken();
      setCsrfCookie(res, freshToken);
      res.status(403).json({
        message: "CSRF token missing. A new token has been issued — please retry the request."
      });
      return;
    }

    if (
      typeof headerToken !== "string" ||
      headerToken.length === 0 ||
      !safeCompare(cookieToken, headerToken)
    ) {
      res.status(403).json({ message: "Invalid CSRF token" });
      return;
    }
  }

  next();
};

export function securityMiddleware(): RequestHandler[] {
  const mediaOrigins = getAllowedMediaOrigins();

  return [
    helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          imgSrc: [
            "'self'",
            "data:",
            "blob:",
            "https://cdn.razorpay.com",
            "https://cdn.cloudinary.com",
            "https://*.amazonaws.com",
            "https://*.tile.openstreetmap.org",
            ...mediaOrigins
          ],
          mediaSrc: ["'self'", "blob:", ...mediaOrigins],
          connectSrc: ["'self'", "https://api.razorpay.com", "https://checkout.razorpay.com", "ws:", "wss:"],
          scriptSrc: ["'self'", "https://checkout.razorpay.com"],
          frameSrc: ["'self'", "https://api.razorpay.com", "https://checkout.razorpay.com"],
          styleSrc: ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com"],
          fontSrc: ["'self'", "https://fonts.gstatic.com", "data:"],
          frameAncestors: ["'none'"]
        }
      },
      frameguard: {
        action: "deny"
      },
      noSniff: true,
      referrerPolicy: {
        policy: "no-referrer"
      },
      hsts: isProduction()
        ? {
            maxAge: 31536000,
            includeSubDomains: true
          }
        : false
    }),
    (_req: Request, res: Response, next: NextFunction) => {
      res.setHeader("X-Content-Type-Options", "nosniff");
      res.setHeader("X-Frame-Options", "DENY");
      res.setHeader("Referrer-Policy", "no-referrer");
      next();
    },
    csrfMiddleware
  ];
}
