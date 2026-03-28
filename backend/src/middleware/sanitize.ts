import { NextFunction, Request, Response } from "express";
import sanitizeHtml from "sanitize-html";

function sanitizeValue(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map((item) => sanitizeValue(item));
  }

  if (value && typeof value === "object") {
    return Object.entries(value as Record<string, unknown>).reduce<Record<string, unknown>>(
      (accumulator, [key, nestedValue]) => {
        accumulator[key] = sanitizeValue(nestedValue);
        return accumulator;
      },
      {}
    );
  }

  if (typeof value === "string") {
    const trimmed = value.trim();

    return sanitizeHtml(trimmed, {
      allowedTags: [],
      allowedAttributes: {}
    });
  }

  return value;
}

export function sanitizeInput(req: Request, _res: Response, next: NextFunction): void {
  if (req.body && typeof req.body === "object" && !Buffer.isBuffer(req.body)) {
    req.body = sanitizeValue(req.body);
  }

  next();
}
