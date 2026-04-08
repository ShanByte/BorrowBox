import type { Request, Response } from "express";

import { handleControllerError, ServiceError } from "../utils/service-error";
import {
  isSupabaseStorageConfigured,
  uploadFileToSupabase,
  type SupabaseUploadScope
} from "../utils/supabase-storage";
import { buildUploadedFileUrl, persistBufferedUpload } from "../utils/uploads";

function ensureFile(req: Request, fileTypeLabel: string) {
  if (!req.file) {
    throw new ServiceError(400, `Please choose a ${fileTypeLabel} file to upload.`);
  }

  return req.file;
}

function ensureAuthenticatedUserId(req: Request) {
  const userId = req.user?.id;

  if (!userId) {
    throw new ServiceError(401, "Unauthorized");
  }

  return userId;
}

function serializeLocalUpload(req: Request, fileTypeLabel: string) {
  const file = ensureFile(req, fileTypeLabel);

  return {
    url: buildUploadedFileUrl(req, file.path),
    fileName: file.filename,
    mimeType: file.mimetype,
    size: file.size
  };
}

async function serializeResilientToolUpload(
  req: Request,
  fileTypeLabel: string,
  scope: SupabaseUploadScope
) {
  const file = ensureFile(req, fileTypeLabel);
  const userId = ensureAuthenticatedUserId(req);
  const allowLocalFallback = process.env.NODE_ENV !== "production";

  if (isSupabaseStorageConfigured()) {
    try {
      return await uploadFileToSupabase(scope, userId, file);
    } catch (error) {
      if (!allowLocalFallback) {
        throw new ServiceError(
          503,
          `BorrowBox could not store this ${fileTypeLabel} in shared media storage. Please try again once storage is available.`
        );
      }
    }
  } else if (!allowLocalFallback) {
    throw new ServiceError(
      503,
      `Shared tool ${fileTypeLabel} storage is not configured for this deployment.`
    );
  }

  const localScope = scope === "tool-video" ? "tool-videos" : "tool-images";
  return persistBufferedUpload(req, localScope, file);
}

export async function uploadKycImageHandler(req: Request, res: Response): Promise<void> {
  try {
    res.status(201).json(serializeLocalUpload(req, "image"));
  } catch (error) {
    handleControllerError(res, error);
  }
}

export async function uploadToolImageHandler(req: Request, res: Response): Promise<void> {
  try {
    const payload = await serializeResilientToolUpload(req, "image", "tool-image");
    res.status(201).json(payload);
  } catch (error) {
    handleControllerError(res, error);
  }
}

export async function uploadToolVideoHandler(req: Request, res: Response): Promise<void> {
  try {
    const payload = await serializeResilientToolUpload(req, "video", "tool-video");
    res.status(201).json(payload);
  } catch (error) {
    handleControllerError(res, error);
  }
}
