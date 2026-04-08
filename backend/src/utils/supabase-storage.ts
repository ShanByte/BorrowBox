import crypto from "crypto";
import path from "path";
import type { Express } from "express";

import { ServiceError } from "./service-error";

export type SupabaseUploadScope = "tool-image" | "tool-video";

const DEFAULT_BUCKETS: Record<SupabaseUploadScope, string> = {
  "tool-image": "tool-images",
  "tool-video": "tool-videos"
};

export function isSupabaseStorageConfigured(): boolean {
  return Boolean(
    process.env.SUPABASE_URL?.trim() && process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()
  );
}

function getRequiredEnv(name: string): string {
  const value = process.env[name]?.trim();

  if (!value) {
    throw new ServiceError(500, `${name} is not configured.`);
  }

  return value;
}

function getSupabaseUrl() {
  return getRequiredEnv("SUPABASE_URL").replace(/\/+$/, "");
}

function getStorageBucket(scope: SupabaseUploadScope) {
  const envName =
    scope === "tool-image"
      ? "SUPABASE_STORAGE_BUCKET_TOOL_IMAGES"
      : "SUPABASE_STORAGE_BUCKET_TOOL_VIDEOS";

  return process.env[envName]?.trim() || DEFAULT_BUCKETS[scope];
}

function sanitizeFileBaseName(originalName: string, fallbackBaseName: string) {
  const extension = path.extname(originalName).toLowerCase();
  const rawBaseName = path.basename(originalName, extension);
  const safeBaseName = rawBaseName
    .replace(/[^a-zA-Z0-9-_]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 40);

  return {
    baseName: safeBaseName || fallbackBaseName,
    extension
  };
}

function getSafeVideoExtension(file: Express.Multer.File) {
  const normalizedExtension = path.extname(file.originalname).toLowerCase();

  if (normalizedExtension === ".mov") {
    return ".mov";
  }

  if (normalizedExtension === ".mp4") {
    return ".mp4";
  }

  return file.mimetype === "video/quicktime" ? ".mov" : ".mp4";
}

function buildStorageObjectPath(scope: SupabaseUploadScope, userId: string, file: Express.Multer.File) {
  const { baseName } = sanitizeFileBaseName(
    file.originalname,
    scope === "tool-video" ? "tool-video" : "tool-image"
  );
  const extension =
    scope === "tool-video"
      ? getSafeVideoExtension(file)
      : path.extname(file.originalname).toLowerCase() || ".jpg";
  const now = new Date();
  const year = String(now.getUTCFullYear());
  const month = String(now.getUTCMonth() + 1).padStart(2, "0");
  const uniqueSuffix = `${Date.now()}-${crypto.randomUUID()}`;

  return `${userId}/${year}/${month}/${baseName}-${uniqueSuffix}${extension}`;
}

function encodeStoragePath(storagePath: string) {
  return storagePath
    .split("/")
    .map((segment) => encodeURIComponent(segment))
    .join("/");
}

async function parseSupabaseError(response: Response): Promise<string> {
  const contentType = response.headers.get("content-type") ?? "";

  if (contentType.includes("application/json")) {
    try {
      const payload = (await response.json()) as {
        message?: string;
        error?: string;
      };
      return payload.message || payload.error || "Supabase storage upload failed.";
    } catch {
      return "Supabase storage upload failed.";
    }
  }

  try {
    const text = await response.text();
    return text || "Supabase storage upload failed.";
  } catch {
    return "Supabase storage upload failed.";
  }
}

export async function uploadFileToSupabase(
  scope: SupabaseUploadScope,
  userId: string,
  file: Express.Multer.File
) {
  const supabaseUrl = getSupabaseUrl();
  const serviceRoleKey = getRequiredEnv("SUPABASE_SERVICE_ROLE_KEY");
  const bucket = getStorageBucket(scope);
  const objectPath = buildStorageObjectPath(scope, userId, file);
  const encodedPath = encodeStoragePath(objectPath);
  const uploadUrl = `${supabaseUrl}/storage/v1/object/${bucket}/${encodedPath}`;
  // Create a zero-copy Uint8Array view instead of Uint8Array.from() which copies the entire buffer.
  const body = new Uint8Array(file.buffer.buffer, file.buffer.byteOffset, file.buffer.byteLength) as unknown as BodyInit;

  const response = await fetch(uploadUrl, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${serviceRoleKey}`,
      apikey: serviceRoleKey,
      "Content-Type": file.mimetype,
      "x-upsert": "false"
    },
    body
  });

  if (!response.ok) {
    throw new ServiceError(response.status, await parseSupabaseError(response));
  }

  return {
    url: `${supabaseUrl}/storage/v1/object/public/${bucket}/${encodedPath}`,
    fileName: path.basename(objectPath),
    mimeType: file.mimetype,
    size: file.size,
    bucket,
    path: objectPath
  };
}
