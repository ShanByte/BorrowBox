import crypto from "crypto";
import { mkdirSync } from "fs";
import path from "path";
import type { Request, RequestHandler } from "express";
import multer from "multer";

import { ServiceError } from "./service-error";

type UploadScope = "kyc" | "tools";

const ALLOWED_IMAGE_MIME_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/jpg"
]);

export const uploadsRootPath = path.resolve(__dirname, "../uploads");

function sanitizeFileBaseName(originalName: string) {
  const extension = path.extname(originalName).toLowerCase();
  const rawBaseName = path.basename(originalName, extension);
  const safeBaseName = rawBaseName
    .replace(/[^a-zA-Z0-9-_]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 40);

  return {
    baseName: safeBaseName || "image",
    extension: extension || ".jpg"
  };
}

function createScopedUploader(scope: UploadScope) {
  return multer({
    storage: multer.diskStorage({
      destination: (req, _file, callback) => {
        const userId = req.user?.id ?? "anonymous";
        const destinationPath = path.join(uploadsRootPath, scope, userId);
        mkdirSync(destinationPath, { recursive: true });
        callback(null, destinationPath);
      },
      filename: (_req, file, callback) => {
        const { baseName, extension } = sanitizeFileBaseName(file.originalname);
        const uniqueSuffix = `${Date.now()}-${crypto.randomUUID()}`;
        callback(null, `${baseName}-${uniqueSuffix}${extension}`);
      }
    }),
    limits: {
      fileSize: 5 * 1024 * 1024
    },
    fileFilter: (_req, file, callback) => {
      if (!ALLOWED_IMAGE_MIME_TYPES.has(file.mimetype)) {
        callback(new ServiceError(400, "Only JPG, PNG, or WEBP images are allowed."));
        return;
      }

      callback(null, true);
    }
  });
}

function runSingleUpload(scope: UploadScope): RequestHandler {
  const uploader = createScopedUploader(scope).single("file");

  return (req, res, next) => {
    uploader(req, res, (error) => {
      if (!error) {
        next();
        return;
      }

      if (error instanceof multer.MulterError) {
        if (error.code === "LIMIT_FILE_SIZE") {
          next(new ServiceError(413, "Image upload must be 5 MB or smaller."));
          return;
        }

        next(new ServiceError(400, error.message));
        return;
      }

      next(error);
    });
  };
}

export const uploadKycImage = runSingleUpload("kyc");
export const uploadToolImage = runSingleUpload("tools");

export function buildUploadedFileUrl(req: Request, absoluteFilePath: string): string {
  const relativePath = path.relative(uploadsRootPath, absoluteFilePath).replace(/\\/g, "/");
  const forwardedProto = req.get("x-forwarded-proto")?.split(",")[0]?.trim();
  const protocol = forwardedProto || req.protocol;
  const host = req.get("x-forwarded-host") || req.get("host");

  if (!host) {
    return `/uploads/${relativePath}`;
  }

  return `${protocol}://${host}/uploads/${relativePath}`;
}
