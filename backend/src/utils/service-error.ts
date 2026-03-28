import { Response } from "express";
import { ZodError } from "zod";

import { logError } from "./logger";

export class ServiceError extends Error {
  public readonly statusCode: number;
  public readonly details?: unknown;

  constructor(statusCode: number, message: string, details?: unknown) {
    super(message);
    this.name = "ServiceError";
    this.statusCode = statusCode;
    this.details = details;
  }
}

export function handleControllerError(res: Response, error: unknown): void {
  if (error instanceof ServiceError) {
    res.status(error.statusCode).json({
      message: error.message,
      ...(error.details !== undefined ? { details: error.details } : {})
    });
    return;
  }

  if (error instanceof ZodError) {
    res.status(400).json({
      message: "Invalid input",
      errors: error.flatten()
    });
    return;
  }

  logError("Unhandled controller error", error, {
    requestId: res.locals.requestId as string | undefined
  });
  res.status(500).json({ message: "Internal Server Error" });
}
