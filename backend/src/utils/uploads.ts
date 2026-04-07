import crypto from "crypto";
import { mkdirSync, writeFileSync } from "fs";
import path from "path";
import type { Request, RequestHandler } from "express";
import multer from "multer";

import { ServiceError } from "./service-error";

type LocalUploadScope = "kyc";
type MemoryUploadScope = "tool-images" | "tool-videos";

const ALLOWED_IMAGE_MIME_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  // "image/jpg" is not an official IANA MIME type (the correct one is "image/jpeg"),
  // but some browsers and HTTP clients send it. Kept here as a defensive measure.
  "image/jpg"
]);

const ALLOWED_VIDEO_MIME_TYPES = new Set(["video/mp4", "video/quicktime"]);
const TOOL_VIDEO_MAX_BYTES = 50 * 1024 * 1024;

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

function getSafeVideoExtension(originalName: string, mimeType: string) {
  const normalizedExtension = path.extname(originalName).toLowerCase();

  if (normalizedExtension === ".mov") {
    return ".mov";
  }

  if (normalizedExtension === ".mp4") {
    return ".mp4";
  }

  return mimeType === "video/quicktime" ? ".mov" : ".mp4";
}

function createLocalImageUploader(scope: LocalUploadScope) {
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

function createMemoryUploader(scope: MemoryUploadScope) {
  const isVideoScope = scope === "tool-videos";

  return multer({
    storage: multer.memoryStorage(),
    limits: {
      fileSize: isVideoScope ? TOOL_VIDEO_MAX_BYTES : 5 * 1024 * 1024
    },
    fileFilter: (_req, file, callback) => {
      if (isVideoScope) {
        if (!ALLOWED_VIDEO_MIME_TYPES.has(file.mimetype)) {
          callback(new ServiceError(400, "Only MP4 or MOV videos are allowed."));
          return;
        }

        callback(null, true);
        return;
      }

      if (!ALLOWED_IMAGE_MIME_TYPES.has(file.mimetype)) {
        callback(new ServiceError(400, "Only JPG, PNG, or WEBP images are allowed."));
        return;
      }

      callback(null, true);
    }
  });
}

function runSingleUpload(
  uploader: multer.Multer,
  options: {
    fileTypeLabel: string;
    fileSizeLabel: string;
  }
): RequestHandler {
  const upload = uploader.single("file");

  return (req, res, next) => {
    upload(req, res, (error) => {
      if (!error) {
        next();
        return;
      }

      if (error instanceof multer.MulterError) {
        if (error.code === "LIMIT_FILE_SIZE") {
          next(new ServiceError(413, `${options.fileTypeLabel} upload must be ${options.fileSizeLabel} or smaller.`));
          return;
        }

        next(new ServiceError(400, error.message));
        return;
      }

      next(error);
    });
  };
}

export const uploadKycImage = runSingleUpload(createLocalImageUploader("kyc"), {
  fileTypeLabel: "Image",
  fileSizeLabel: "5 MB"
});

export const uploadToolImage = runSingleUpload(createMemoryUploader("tool-images"), {
  fileTypeLabel: "Image",
  fileSizeLabel: "5 MB"
});

export const uploadToolVideo = runSingleUpload(createMemoryUploader("tool-videos"), {
  fileTypeLabel: "Video",
  fileSizeLabel: "50 MB"
});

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

export function persistBufferedUpload(
  req: Request,
  scope: MemoryUploadScope,
  file: Express.Multer.File
) {
  const userId = req.user?.id ?? "anonymous";
  const destinationPath = path.join(uploadsRootPath, scope, userId);
  mkdirSync(destinationPath, { recursive: true });

  const { baseName, extension } = sanitizeFileBaseName(file.originalname);
  const safeExtension =
    scope === "tool-videos"
      ? getSafeVideoExtension(file.originalname, file.mimetype)
      : extension;
  const uniqueSuffix = `${Date.now()}-${crypto.randomUUID()}`;
  const fileName = `${baseName}-${uniqueSuffix}${safeExtension}`;
  const absoluteFilePath = path.join(destinationPath, fileName);

  writeFileSync(absoluteFilePath, file.buffer);

  return {
    url: buildUploadedFileUrl(req, absoluteFilePath),
    fileName,
    mimeType: file.mimetype,
    size: file.size
  };
}
