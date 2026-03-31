import type { Request, Response } from "express";

import { handleControllerError, ServiceError } from "../utils/service-error";
import { buildUploadedFileUrl } from "../utils/uploads";

function serializeUpload(req: Request) {
  if (!req.file) {
    throw new ServiceError(400, "Please choose an image file to upload.");
  }

  return {
    url: buildUploadedFileUrl(req, req.file.path),
    fileName: req.file.filename,
    mimeType: req.file.mimetype,
    size: req.file.size
  };
}

export async function uploadKycImageHandler(req: Request, res: Response): Promise<void> {
  try {
    res.status(201).json(serializeUpload(req));
  } catch (error) {
    handleControllerError(res, error);
  }
}

export async function uploadToolImageHandler(req: Request, res: Response): Promise<void> {
  try {
    res.status(201).json(serializeUpload(req));
  } catch (error) {
    handleControllerError(res, error);
  }
}
