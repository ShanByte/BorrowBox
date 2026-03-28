import crypto from "crypto";
import fs from "fs";
import path from "path";
import { NextFunction, Request, Response } from "express";
import winston from "winston";

declare global {
  namespace Express {
    interface Request {
      requestId?: string;
    }
  }
}

const sensitiveKeys = new Set(["password", "token", "refreshToken", "otp", "cardNumber"]);
const logDirectory = path.resolve(process.cwd(), "logs");

fs.mkdirSync(logDirectory, { recursive: true });

function scrubValue(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map((item) => scrubValue(item));
  }

  if (value && typeof value === "object") {
    if (value instanceof Error) {
      return {
        name: value.name,
        message: value.message,
        stack: value.stack
      };
    }

    return Object.entries(value as Record<string, unknown>).reduce<Record<string, unknown>>(
      (accumulator, [key, nestedValue]) => {
        accumulator[key] = sensitiveKeys.has(key) ? "[REDACTED]" : scrubValue(nestedValue);
        return accumulator;
      },
      {}
    );
  }

  return value;
}

export function scrubSensitive<T>(payload: T): T {
  return scrubValue(payload) as T;
}

const scrubFormat = winston.format((info) => {
  for (const [key, value] of Object.entries(info)) {
    info[key] = scrubSensitive(value);
  }

  return info;
})();

export const logger = winston.createLogger({
  level: process.env.NODE_ENV === "production" ? "info" : "debug",
  format: winston.format.combine(
    scrubFormat,
    winston.format.errors({ stack: true }),
    winston.format.timestamp(),
    winston.format.json()
  ),
  transports: [
    ...(process.env.NODE_ENV !== "production"
      ? [
          new winston.transports.Console({
            level: "debug"
          })
        ]
      : []),
    new winston.transports.File({
      filename: path.join(logDirectory, "error.log"),
      level: "error"
    }),
    new winston.transports.File({
      filename: path.join(logDirectory, "combined.log")
    })
  ]
});

export const winstonStream = {
  write(message: string) {
    const trimmed = message.trim();

    if (!trimmed) {
      return;
    }

    try {
      const parsed = JSON.parse(trimmed) as Record<string, unknown>;
      const logMessage =
        typeof parsed.message === "string" && parsed.message.length > 0
          ? parsed.message
          : "HTTP request";

      logger.info(logMessage, parsed);
    } catch {
      logger.info("HTTP request", { message: trimmed });
    }
  }
};

export function attachRequestId(req: Request, res: Response, next: NextFunction): void {
  const incomingRequestId = req.get("x-request-id");
  const requestId =
    typeof incomingRequestId === "string" && incomingRequestId.trim().length > 0
      ? incomingRequestId.trim()
      : crypto.randomUUID();

  req.requestId = requestId;
  res.locals.requestId = requestId;
  res.setHeader("X-Request-Id", requestId);
  next();
}

export function logError(
  message: string,
  error: unknown,
  metadata: Record<string, unknown> = {}
): void {
  if (error instanceof Error) {
    logger.error(message, {
      ...metadata,
      error: {
        name: error.name,
        message: error.message,
        stack: error.stack
      }
    });
    return;
  }

  logger.error(message, {
    ...metadata,
    error
  });
}
