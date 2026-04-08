import { createHash } from "crypto";
import {
  ApprovalStatus,
  KycStatus,
  NotificationType,
  PricingMode,
  Prisma,
  ToolCondition
} from "@prisma/client";
import { z } from "zod";

import { estimateCoordinatesFromAddress, normalizePincode } from "../utils/location-estimate";
import { prisma } from "../utils/prisma";
import { redis } from "../utils/redis";
import { logger } from "../utils/logger";
import { createAdminNotifications, createUserNotifications } from "../utils/notifications";
import {
  buildAvailabilityForDate,
  normalizeToolPricing,
  ORDER_BLOCK_REASON_PREFIX
} from "../utils/rental-modes";
import { ServiceError } from "../utils/service-error";
import { fetchToolImageSuggestion } from "../utils/unsplash";

const SEARCH_CACHE_PREFIX = "tool-search:";
const SEARCH_CACHE_TTL_SECONDS = 120;
const NINETY_DAYS_MS = 90 * 24 * 60 * 60 * 1000;
const MIN_OWNER_TOOL_IMAGES = 1;
const REQUIRED_TOOL_VIDEO_MESSAGE =
  "Please upload a demo video to help renters understand how this tool works.";
const TOOL_MEDIA_UPLOAD_PATH_PREFIXES = ["/uploads/", "/storage/v1/object/public/"] as const;
const TOOL_IMAGE_EXTERNAL_HOSTS = new Set(["images.unsplash.com", "plus.unsplash.com"]);
const LOCAL_MEDIA_HOSTS = new Set(["localhost", "127.0.0.1", "::1"]);

type Actor = {
  id: string;
  roles: string[];
};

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

function getConfiguredOrigins(...rawUrls: Array<string | undefined>): string[] {
  const origins = rawUrls
    .flatMap((value) => (value ?? "").split(","))
    .map((value) => getConfiguredOrigin(value))
    .filter((value): value is string => Boolean(value));

  return Array.from(new Set(origins));
}

function normalizeRelativeMediaPath(value: string): string {
  const trimmed = value.trim();

  if (!trimmed) {
    return "";
  }

  return `/${trimmed.replace(/^[./]+/, "")}`;
}

function isToolUploadPath(pathname: string): boolean {
  return TOOL_MEDIA_UPLOAD_PATH_PREFIXES.some((prefix) => pathname.startsWith(prefix));
}

function isAllowedToolMediaOrigin(origin: string): boolean {
  const allowedOrigins = getConfiguredOrigins(
    process.env.RENDER_EXTERNAL_URL,
    process.env.FRONTEND_URL,
    process.env.SUPABASE_URL
  );

  return allowedOrigins.includes(origin);
}

function isAllowedToolImageUrl(url: string): boolean {
  const normalizedRelativePath = normalizeRelativeMediaPath(url);
  if (isToolUploadPath(normalizedRelativePath)) {
    return true;
  }

  try {
    const parsed = new URL(url.trim());

    if (TOOL_IMAGE_EXTERNAL_HOSTS.has(parsed.hostname)) {
      return true;
    }

    if (LOCAL_MEDIA_HOSTS.has(parsed.hostname) && isToolUploadPath(parsed.pathname)) {
      return true;
    }

    return isAllowedToolMediaOrigin(parsed.origin) && isToolUploadPath(parsed.pathname);
  } catch {
    return false;
  }
}

function isAllowedToolVideoUrl(url: string): boolean {
  const normalizedRelativePath = normalizeRelativeMediaPath(url);
  if (isToolUploadPath(normalizedRelativePath)) {
    return true;
  }

  try {
    const parsed = new URL(url.trim());

    if (LOCAL_MEDIA_HOSTS.has(parsed.hostname) && isToolUploadPath(parsed.pathname)) {
      return true;
    }

    return isAllowedToolMediaOrigin(parsed.origin) && isToolUploadPath(parsed.pathname);
  } catch {
    return false;
  }
}

function assertSharedToolMediaUrls(input: { images?: string[]; videoUrl?: string }): void {
  if (input.images?.some((url) => !isAllowedToolImageUrl(url))) {
    throw new ServiceError(
      400,
      "Tool images must use BorrowBox shared uploads or the approved Unsplash source."
    );
  }

  if (input.videoUrl && !isAllowedToolVideoUrl(input.videoUrl)) {
    throw new ServiceError(
      400,
      "Tool videos must use BorrowBox shared uploads so every account can view them safely."
    );
  }
}

const optionalNumber = z.preprocess((value) => {
  if (value === "" || value === null || value === undefined) {
    return undefined;
  }

  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : value;
}, z.number().positive().optional());

const optionalNonNegativeNumber = z.preprocess((value) => {
  if (value === "" || value === null || value === undefined) {
    return undefined;
  }

  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : value;
}, z.number().nonnegative().optional());

const optionalBoolean = z.preprocess((value) => {
  if (value === "" || value === null || value === undefined) {
    return undefined;
  }

  if (typeof value === "boolean") {
    return value;
  }

  if (value === "true") {
    return true;
  }

  if (value === "false") {
    return false;
  }

  return value;
}, z.boolean().optional());

const optionalUuidArray = z.preprocess((value) => {
  if (value === "" || value === null || value === undefined) {
    return undefined;
  }

  if (Array.isArray(value)) {
    return value
      .flatMap((item) => String(item).split(","))
      .map((item) => item.trim())
      .filter(Boolean);
  }

  if (typeof value === "string") {
    return value
      .split(",")
      .map((item) => item.trim())
      .filter(Boolean);
  }

  return value;
}, z.array(z.string().uuid()).min(1).optional());

const toolSearchSchema = z
  .object({
    q: z.string().trim().min(1).optional(),
    categoryId: z.string().uuid().optional(),
    categoryIds: optionalUuidArray,
    city: z.string().trim().min(1).optional(),
    minPrice: optionalNonNegativeNumber,
    maxPrice: optionalNonNegativeNumber,
    minRating: optionalNonNegativeNumber,
    condition: z.nativeEnum(ToolCondition).optional(),
    lat: z.coerce.number().min(-90).max(90).optional(),
    lng: z.coerce.number().min(-180).max(180).optional(),
    radiusKm: optionalNonNegativeNumber,
    availableNow: optionalBoolean,
    availableFrom: z.coerce.date().optional(),
    availableTo: z.coerce.date().optional(),
    page: z.coerce.number().int().positive().default(1),
    limit: z.coerce.number().int().positive().max(50).default(12),
    sort: z.enum(["price_asc", "price_desc", "distance", "rating"]).default("price_asc")
  })
  .superRefine((value, ctx) => {
    const hasLat = value.lat !== undefined;
    const hasLng = value.lng !== undefined;

    if (hasLat !== hasLng) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["lat"],
        message: "Both lat and lng are required together."
      });
    }

    if (value.sort === "distance" && (!hasLat || !hasLng)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["sort"],
        message: "Distance sorting requires lat and lng."
      });
    }

    if ((value.availableFrom && !value.availableTo) || (!value.availableFrom && value.availableTo)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["availableFrom"],
        message: "availableFrom and availableTo must be provided together."
      });
    }

    if (value.availableFrom && value.availableTo && value.availableTo <= value.availableFrom) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["availableTo"],
        message: "availableTo must be after availableFrom."
      });
    }

    if (
      value.minPrice !== undefined &&
      value.maxPrice !== undefined &&
      value.minPrice > value.maxPrice
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["minPrice"],
        message: "minPrice cannot be greater than maxPrice."
      });
    }

    if (value.minRating !== undefined && value.minRating > 5) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["minRating"],
        message: "minRating must be less than or equal to 5."
      });
    }
  });

const toolWriteSchemaBase = z.object({
  categoryId: z.string().uuid(),
  name: z.string().trim().min(2).max(120),
  description: z.string().trim().max(4000).optional(),
  modelNumber: z.string().trim().max(120).optional(),
  sizeDescription: z.string().trim().max(200).optional(),
  weightKg: optionalNumber,
  condition: z.nativeEnum(ToolCondition).default(ToolCondition.GOOD),
  pricingMode: z.nativeEnum(PricingMode).optional(),
  dayPricingEnabled: optionalBoolean,
  hourlyPricingEnabled: optionalBoolean,
  slotPricingEnabled: optionalBoolean,
  dayRate: optionalNumber,
  hourlyRate: optionalNumber,
  slotRate: optionalNumber,
  slotLabel: z.string().trim().max(80).optional(),
  priceHourly: optionalNumber,
  priceDaily: optionalNumber,
  securityDeposit: z.coerce.number().nonnegative(),
  addressText: z.string().trim().min(5).max(300),
  city: z.string().trim().min(2).max(100),
  pincode: z.string().trim().min(4).max(12).transform((value) => normalizePincode(value)),
  latitude: z.coerce.number().min(-90).max(90).optional(),
  longitude: z.coerce.number().min(-180).max(180).optional(),
  isAvailable: z.coerce.boolean().optional(),
  images: z.array(z.string().url()).max(10).optional(),
  videoUrl: z.string().url().optional()
});

function normalizeToolPricingInput(value: {
  pricingMode?: PricingMode;
  dayPricingEnabled?: boolean;
  hourlyPricingEnabled?: boolean;
  slotPricingEnabled?: boolean;
  dayRate?: number;
  hourlyRate?: number;
  slotRate?: number;
  slotLabel?: string;
  priceHourly?: number;
  priceDaily?: number;
}) {
  const legacyHourlyRate = value.priceHourly;
  const legacyDailyRate = value.priceDaily;
  const dayRate = value.dayRate ?? legacyDailyRate;
  const hourlyRate =
    value.hourlyRate ??
    (value.pricingMode === PricingMode.HOURLY || value.pricingMode === undefined
      ? legacyHourlyRate
      : value.hourlyRate);
  const slotRate =
    value.slotRate ??
    (value.pricingMode === PricingMode.SLOT_BASED ? legacyHourlyRate : value.slotRate);
  const dayEnabled =
    value.dayPricingEnabled ??
    (value.pricingMode === PricingMode.DAILY || dayRate !== undefined);
  const hourlyEnabled =
    value.hourlyPricingEnabled ??
    (
      value.pricingMode === PricingMode.HOURLY ||
      (value.pricingMode !== PricingMode.SLOT_BASED && legacyHourlyRate !== undefined) ||
      value.hourlyRate !== undefined
    );
  const slotEnabled =
    value.slotPricingEnabled ??
    (value.pricingMode === PricingMode.SLOT_BASED || value.slotRate !== undefined);
  const preferredMode =
    value.pricingMode ??
    (dayEnabled ? PricingMode.DAILY : hourlyEnabled ? PricingMode.HOURLY : PricingMode.SLOT_BASED);
  const enabledRates = [
    dayEnabled && dayRate !== undefined ? dayRate : null,
    hourlyEnabled && hourlyRate !== undefined ? hourlyRate : null,
    slotEnabled && slotRate !== undefined ? slotRate : null
  ].filter((rate): rate is number => rate !== null);

  return {
    preferredMode,
    dayEnabled,
    hourlyEnabled,
    slotEnabled,
    dayRate,
    hourlyRate,
    slotRate,
    slotLabel: value.slotLabel?.trim() || "Morning / Afternoon / Evening",
    startingPrice: enabledRates.length > 0 ? Math.min(...enabledRates) : undefined
  };
}

function buildPersistedToolPricingData(value: {
  pricingMode?: PricingMode;
  dayPricingEnabled?: boolean;
  hourlyPricingEnabled?: boolean;
  slotPricingEnabled?: boolean;
  dayRate?: number;
  hourlyRate?: number;
  slotRate?: number;
  slotLabel?: string;
  priceHourly?: number;
  priceDaily?: number;
}) {
  const pricing = normalizeToolPricingInput(value);

  if (!pricing.startingPrice) {
    throw new ServiceError(400, "At least one pricing mode with a rate is required.");
  }

  return {
    pricingMode: pricing.preferredMode,
    dayPricingEnabled: pricing.dayEnabled,
    hourlyPricingEnabled: pricing.hourlyEnabled,
    slotPricingEnabled: pricing.slotEnabled,
    dayRate: pricing.dayRate ?? null,
    hourlyRate: pricing.hourlyRate ?? null,
    slotRate: pricing.slotRate ?? null,
    slotLabel: pricing.slotEnabled ? pricing.slotLabel : null,
    priceDaily: pricing.dayRate ?? pricing.startingPrice,
    priceHourly: pricing.hourlyRate ?? (pricing.slotEnabled ? pricing.slotRate ?? null : null)
  };
}

const createToolSchema = toolWriteSchemaBase.superRefine((value, ctx) => {
  if (!value.videoUrl) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["videoUrl"],
      message: REQUIRED_TOOL_VIDEO_MESSAGE
    });
  }

  const pricing = normalizeToolPricingInput(value);

  if (!pricing.dayEnabled && !pricing.hourlyEnabled && !pricing.slotEnabled) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["dayPricingEnabled"],
      message: "At least one pricing mode must be enabled."
    });
  }

  if (pricing.dayEnabled && pricing.dayRate === undefined) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["dayRate"],
      message: "A day rate is required when day pricing is enabled."
    });
  }

  if (pricing.hourlyEnabled && pricing.hourlyRate === undefined) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["hourlyRate"],
      message: "An hourly rate is required when hourly pricing is enabled."
    });
  }

  if (pricing.slotEnabled && pricing.slotRate === undefined) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["slotRate"],
      message: "A slot rate is required when slot pricing is enabled."
    });
  }

  const hasLatitude = value.latitude !== undefined;
  const hasLongitude = value.longitude !== undefined;
  if (hasLatitude !== hasLongitude) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["latitude"],
      message: "latitude and longitude must be provided together."
    });
  }
});

const updateToolSchemaBase = toolWriteSchemaBase
  .partial()
  .extend({
    approvalStatus: z.nativeEnum(ApprovalStatus).optional(),
    rejectionReason: z.string().trim().min(10).max(500).optional()
  });

const updateToolSchema = updateToolSchemaBase
  .refine((value) => Object.keys(value).length > 0, {
    message: "At least one field is required."
  })
  .superRefine((value, ctx) => {
    if (value.images !== undefined && value.images.length < MIN_OWNER_TOOL_IMAGES) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["images"],
        message: `At least ${MIN_OWNER_TOOL_IMAGES} images are required before submitting a listing.`
      });
    }

    if (value.videoUrl !== undefined && !value.videoUrl) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["videoUrl"],
        message: REQUIRED_TOOL_VIDEO_MESSAGE
      });
    }

    const hasLatitude = value.latitude !== undefined;
    const hasLongitude = value.longitude !== undefined;
    if (hasLatitude !== hasLongitude) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["latitude"],
        message: "latitude and longitude must be provided together."
      });
    }
  });

const rejectToolSchema = z.object({
  reason: z.string().trim().min(10).max(500)
});

const adminToolListSchema = z.object({
  q: z.string().trim().min(1).optional(),
  categoryId: z.string().uuid().optional(),
  approvalStatus: z.nativeEnum(ApprovalStatus).optional(),
  city: z.string().trim().min(1).optional(),
  isAvailable: z.preprocess((value) => {
    if (value === "" || value === null || value === undefined) {
      return undefined;
    }

    if (typeof value === "boolean") {
      return value;
    }

    if (value === "true") {
      return true;
    }

    if (value === "false") {
      return false;
    }

    return value;
  }, z.boolean().optional()),
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(100).default(20)
});

const toolAvailabilityQuerySchema = z.object({
  date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(),
  lookaheadDays: z.coerce.number().int().positive().max(31).default(14)
});

type ToolSearchInput = z.infer<typeof toolSearchSchema>;
function toNumber(value: Prisma.Decimal | number | null | undefined): number {
  if (value === null || value === undefined) {
    return 0;
  }

  return Number(value);
}

function roundCurrency(value: number): number {
  return Number(value.toFixed(2));
}

function haversineKm(
  latitudeA: number,
  longitudeA: number,
  latitudeB: number,
  longitudeB: number
): number {
  const earthRadiusKm = 6371;
  const toRadians = (value: number) => (value * Math.PI) / 180;
  const deltaLat = toRadians(latitudeB - latitudeA);
  const deltaLng = toRadians(longitudeB - longitudeA);
  const latA = toRadians(latitudeA);
  const latB = toRadians(latitudeB);

  const a =
    Math.sin(deltaLat / 2) ** 2 +
    Math.cos(latA) * Math.cos(latB) * Math.sin(deltaLng / 2) ** 2;

  return earthRadiusKm * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function buildToolSearchCacheKey(input: ToolSearchInput): string {
  const normalized = {
    ...input,
    availableFrom: input.availableFrom?.toISOString() ?? null,
    availableTo: input.availableTo?.toISOString() ?? null
  };

  const hash = createHash("sha256").update(JSON.stringify(normalized)).digest("hex");
  return `${SEARCH_CACHE_PREFIX}${hash}`;
}

async function getCachedValue<T>(key: string): Promise<T | null> {
  try {
    const value = await redis.get(key);
    return value ? (JSON.parse(value) as T) : null;
  } catch {
    return null;
  }
}

async function setCachedValue(key: string, value: unknown): Promise<void> {
  try {
    await redis.setex(key, SEARCH_CACHE_TTL_SECONDS, JSON.stringify(value));
  } catch {
    // Ignore cache failures.
  }
}

async function invalidateToolSearchCache(): Promise<void> {
  try {
    const stream = redis.scanStream({
      match: `${SEARCH_CACHE_PREFIX}*`,
      count: 100
    });

    stream.on("data", (keys: string[]) => {
      if (keys.length > 0) {
        void redis.del(...keys);
      }
    });

    await new Promise<void>((resolve, reject) => {
      stream.on("end", resolve);
      stream.on("error", reject);
    });
  } catch {
    // Ignore cache invalidation failures.
  }
}

function getPrimaryImageUrl(
  images: Array<{ url: string; isPrimary: boolean; orderIndex: number }>
): string | null {
  if (images.length === 0) {
    return null;
  }

  const [primary] = [...images].sort((left, right) => {
    if (left.isPrimary === right.isPrimary) {
      return left.orderIndex - right.orderIndex;
    }

    return left.isPrimary ? -1 : 1;
  });

  return primary?.url ?? null;
}

function getImageRequirementMessage() {
  return `At least ${MIN_OWNER_TOOL_IMAGES} image is required before submitting a listing.`;
}

async function resolveListingImageUrls(input: {
  toolName: string;
  categoryName?: string | null;
  providedImages?: string[];
}): Promise<string[]> {
  if (input.providedImages && input.providedImages.length > 0) {
    return input.providedImages;
  }

  const suggestion = await fetchToolImageSuggestion(input.toolName, input.categoryName ?? undefined);
  return suggestion ? [suggestion.imageUrl] : [];
}

async function buildOwnerStats(
  ownerIds: string[]
): Promise<Map<string, { avgRating: number; totalReviews: number; kycVerified: boolean }>> {
  if (ownerIds.length === 0) {
    return new Map();
  }

  const [reviews, approvedKycDocuments] = await Promise.all([
    prisma.review.findMany({
      where: {
        revieweeId: { in: ownerIds }
      },
      select: {
        revieweeId: true,
        rating: true
      }
    }),
    prisma.kycDocument.findMany({
      where: {
        userId: { in: ownerIds },
        status: KycStatus.APPROVED
      },
      select: {
        userId: true
      },
      distinct: ["userId"]
    })
  ]);

  const buckets = new Map<string, { totalReviews: number; ratingSum: number }>();
  const approvedOwnerIds = new Set(approvedKycDocuments.map((document) => document.userId));
  reviews.forEach((review) => {
    const current = buckets.get(review.revieweeId) ?? { totalReviews: 0, ratingSum: 0 };
    current.totalReviews += 1;
    current.ratingSum += review.rating;
    buckets.set(review.revieweeId, current);
  });

  const stats = new Map<string, { avgRating: number; totalReviews: number; kycVerified: boolean }>();
  ownerIds.forEach((ownerId) => {
    const bucket = buckets.get(ownerId);
    stats.set(ownerId, {
      avgRating: bucket ? roundCurrency(bucket.ratingSum / bucket.totalReviews) : 0,
      totalReviews: bucket?.totalReviews ?? 0,
      kycVerified: approvedOwnerIds.has(ownerId)
    });
  });

  return stats;
}

async function buildToolReviewStatsMap(
  toolIds: string[]
): Promise<
  Map<
    string,
    {
      avgRating: number;
      totalReviews: number;
      ratingBreakdown: Record<1 | 2 | 3 | 4 | 5, number>;
    }
  >
> {
  if (toolIds.length === 0) {
    return new Map();
  }

  const reviews = await prisma.review.findMany({
    where: {
      toolId: { in: toolIds }
    },
    select: {
      toolId: true,
      rating: true
    }
  });

  const buckets = new Map<
    string,
    {
      count: number;
      sum: number;
      ratingBreakdown: Record<1 | 2 | 3 | 4 | 5, number>;
    }
  >();
  reviews.forEach((review) => {
    if (!review.toolId) {
      return;
    }

    const current = buckets.get(review.toolId) ?? {
      count: 0,
      sum: 0,
      ratingBreakdown: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 }
    };
    current.count += 1;
    current.sum += review.rating;
    current.ratingBreakdown[review.rating as 1 | 2 | 3 | 4 | 5] += 1;
    buckets.set(review.toolId, current);
  });

  const ratings = new Map<
    string,
    {
      avgRating: number;
      totalReviews: number;
      ratingBreakdown: Record<1 | 2 | 3 | 4 | 5, number>;
    }
  >();
  toolIds.forEach((toolId) => {
    const bucket = buckets.get(toolId);
    ratings.set(toolId, {
      avgRating: bucket ? roundCurrency(bucket.sum / bucket.count) : 0,
      totalReviews: bucket?.count ?? 0,
      ratingBreakdown: bucket?.ratingBreakdown ?? { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 }
    });
  });

  return ratings;
}

async function ensureToolCategoryExists(categoryId: string): Promise<void> {
  const category = await prisma.toolCategory.findUnique({
    where: { id: categoryId },
    select: { id: true }
  });

  if (!category) {
    throw new ServiceError(404, "Tool category not found.");
  }
}

async function getToolForMutation(toolId: string) {
  const tool = await prisma.tool.findUnique({
    where: { id: toolId },
    include: {
      images: {
        orderBy: [{ isPrimary: "desc" }, { orderIndex: "asc" }]
      },
      owner: {
        select: {
          id: true,
          name: true
        }
      },
      category: {
        select: {
          id: true,
          name: true
        }
      }
    }
  });

  if (!tool || tool.deletedAt) {
    throw new ServiceError(404, "Tool not found.");
  }

  return tool;
}

async function notifyAdminsOfPendingToolReview(params: {
  toolId: string;
  toolName: string;
  ownerId: string;
  ownerName: string;
  action: "created" | "updated";
}) {
  await createAdminNotifications({
    type: NotificationType.SYSTEM,
    title: params.action === "created" ? "New tool pending approval" : "Updated tool pending approval",
    body:
      params.action === "created"
        ? `${params.ownerName} submitted "${params.toolName}" for marketplace approval.`
        : `${params.ownerName} updated "${params.toolName}" and resubmitted it for review.`,
    metadata: {
      path: "/admin/tools",
      toolId: params.toolId,
      ownerId: params.ownerId
    },
    excludeUserId: params.ownerId
  });
}

async function notifyOwnerOfToolDecision(params: {
  ownerId: string;
  toolId: string;
  toolName: string;
  approved: boolean;
  reason?: string | null;
}) {
  await createUserNotifications({
    userIds: [params.ownerId],
    type: NotificationType.SYSTEM,
    title: params.approved ? "Tool approved" : "Tool rejected",
    body: params.approved
      ? `"${params.toolName}" is now live on the marketplace.`
      : `Your tool "${params.toolName}" was rejected. Reason: ${params.reason ?? "See admin feedback for details."}`,
    metadata: {
      path: "/owner/listings",
      toolId: params.toolId,
      status: params.approved ? ApprovalStatus.APPROVED : ApprovalStatus.REJECTED
    }
  });
}

function resolveToolCoordinates(input: {
  addressText: string;
  city: string;
  pincode: string;
  latitude?: number;
  longitude?: number;
}) {
  if (input.latitude !== undefined && input.longitude !== undefined) {
    return {
      latitude: input.latitude,
      longitude: input.longitude
    };
  }

  return estimateCoordinatesFromAddress({
    addressText: input.addressText,
    city: input.city,
    pincode: input.pincode
  });
}

function assertToolMutationAccess(toolOwnerId: string, actor: Actor): void {
  const isAdmin = actor.roles.includes("ADMIN");
  const isOwner = actor.roles.includes("OWNER");

  if (isAdmin) {
    return;
  }

  if (!isOwner || toolOwnerId !== actor.id) {
    throw new ServiceError(403, "Forbidden");
  }
}

function serializeToolAvailability(
  blocks: Array<{ startDate: Date; endDate: Date; reason: string | null }>
) {
  return blocks.map((block) => ({
    startDate: block.startDate.toISOString(),
    endDate: block.endDate.toISOString(),
    reason: block.reason?.startsWith(ORDER_BLOCK_REASON_PREFIX) ? "BOOKED" : block.reason ?? "BLOCKED"
  }));
}

function serializePricingConfig(tool: {
  pricingMode: PricingMode;
  dayPricingEnabled: boolean;
  hourlyPricingEnabled: boolean;
  slotPricingEnabled: boolean;
  dayRate: Prisma.Decimal | number | null;
  hourlyRate: Prisma.Decimal | number | null;
  slotRate: Prisma.Decimal | number | null;
  slotLabel: string | null;
  priceDaily: Prisma.Decimal | number;
  priceHourly: Prisma.Decimal | number | null;
}) {
  const pricing = normalizeToolPricing(tool);

  return {
    preferredMode: pricing.preferredMode,
    startingPrice: pricing.startingPrice,
    day: pricing.day,
    hour: pricing.hour,
    slot: pricing.slot,
    legacy: {
      pricingMode: pricing.preferredMode,
      priceDaily: pricing.day.rate ?? toNumber(tool.priceDaily),
      priceHourly: pricing.hour.rate ?? toNumber(tool.priceHourly),
      slotLabel: pricing.slot.slotLabel
    }
  };
}

export async function searchTools(query: unknown) {
  const input = toolSearchSchema.parse(query);
  const cacheKey = buildToolSearchCacheKey(input);
  const cached = await getCachedValue<unknown>(cacheKey);

  if (cached) {
    return cached;
  }

  const tools = await prisma.tool.findMany({
    where: {
      approvalStatus: ApprovalStatus.APPROVED,
      deletedAt: null,
      isAvailable: true,
      ...(input.categoryIds?.length
        ? { categoryId: { in: input.categoryIds } }
        : input.categoryId
          ? { categoryId: input.categoryId }
          : {}),
      ...(input.city ? { city: { equals: input.city, mode: "insensitive" } } : {}),
      ...(input.condition ? { condition: input.condition } : {}),
      ...(input.q
        ? {
            OR: [
              { name: { contains: input.q, mode: "insensitive" } },
              { description: { contains: input.q, mode: "insensitive" } }
            ]
          }
        : {})
    },
    include: {
      images: {
        select: {
          url: true,
          isPrimary: true,
          orderIndex: true
        },
        orderBy: [{ isPrimary: "desc" }, { orderIndex: "asc" }]
      },
      owner: {
        select: {
          id: true,
          name: true
        }
      },
      category: {
        select: {
          id: true,
          name: true
        }
      }
    }
  });

  let filteredTools = tools;
  const effectiveAvailableFrom = input.availableNow ? new Date() : input.availableFrom;
  const effectiveAvailableTo = input.availableNow
    ? new Date(Date.now() + 60 * 1000)
    : input.availableTo;

  if (effectiveAvailableFrom && effectiveAvailableTo && tools.length > 0) {
    const overlappingBlocks = await prisma.toolAvailabilityBlock.findMany({
      where: {
        toolId: { in: tools.map((tool) => tool.id) },
        startDate: { lt: effectiveAvailableTo },
        endDate: { gt: effectiveAvailableFrom }
      },
      select: {
        toolId: true
      }
    });

    const blockedToolIds = new Set(overlappingBlocks.map((block) => block.toolId));
    filteredTools = filteredTools.filter((tool) => !blockedToolIds.has(tool.id));
  }

  const ownerStats = await buildOwnerStats(
    Array.from(new Set(filteredTools.map((tool) => tool.owner.id)))
  );
  const toolReviewStats = await buildToolReviewStatsMap(filteredTools.map((tool) => tool.id));

  const toolsWithMetadata = filteredTools
    .map((tool) => {
      const pricing = serializePricingConfig(tool);
      const owner = ownerStats.get(tool.owner.id) ?? {
        avgRating: 0,
        totalReviews: 0,
        kycVerified: false
      };
      const reviewStats = toolReviewStats.get(tool.id) ?? {
        avgRating: 0,
        totalReviews: 0,
        ratingBreakdown: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 }
      };
      const hasCoordinates = input.lat !== undefined && input.lng !== undefined;
      const distanceKm = hasCoordinates
        ? roundCurrency(
            haversineKm(
              input.lat!,
              input.lng!,
              toNumber(tool.latitude),
              toNumber(tool.longitude)
            )
          )
        : null;

      return {
        id: tool.id,
        name: tool.name,
        description: tool.description,
        city: tool.city,
        condition: tool.condition,
        pricing,
        pricingMode: pricing.legacy.pricingMode,
        priceHourly: pricing.legacy.priceHourly,
        priceDaily: pricing.legacy.priceDaily,
        securityDeposit: toNumber(tool.securityDeposit),
        videoUrl: tool.videoUrl,
        primaryImage: getPrimaryImageUrl(tool.images),
        category: tool.category,
        owner: {
          id: tool.owner.id,
          name: tool.owner.name,
          avgRating: owner.avgRating,
          kycVerified: owner.kycVerified
        },
        rating: reviewStats.avgRating,
        reviewCount: reviewStats.totalReviews,
        distanceKm,
        latitude: toNumber(tool.latitude),
        longitude: toNumber(tool.longitude),
        createdAt: tool.createdAt.toISOString()
      };
    })
    .filter((tool) => {
      if (input.minPrice !== undefined && tool.pricing.startingPrice < input.minPrice) {
        return false;
      }

      if (input.maxPrice !== undefined && tool.pricing.startingPrice > input.maxPrice) {
        return false;
      }

      return true;
    })
    .filter((tool) => {
      if (input.radiusKm === undefined || tool.distanceKm === null) {
        return true;
      }

      return tool.distanceKm <= input.radiusKm;
    })
    .filter((tool) => {
      if (input.minRating === undefined) {
        return true;
      }

      return tool.rating >= input.minRating;
    });

  toolsWithMetadata.sort((left, right) => {
    if (input.sort === "price_desc") {
      return right.pricing.startingPrice - left.pricing.startingPrice;
    }

    if (input.sort === "distance") {
      return (left.distanceKm ?? Number.MAX_SAFE_INTEGER) - (right.distanceKm ?? Number.MAX_SAFE_INTEGER);
    }

    if (input.sort === "rating") {
      return right.rating - left.rating;
    }

    return left.pricing.startingPrice - right.pricing.startingPrice;
  });

  const total = toolsWithMetadata.length;
  const totalPages = Math.max(Math.ceil(total / input.limit), 1);
  const startIndex = (input.page - 1) * input.limit;
  const items = toolsWithMetadata.slice(startIndex, startIndex + input.limit);

  const response = {
    items,
    total,
    page: input.page,
    limit: input.limit,
    totalPages
  };

  await setCachedValue(cacheKey, response);
  return response;
}

export async function getToolById(toolId: string) {
  const id = z.string().uuid().parse(toolId);
  const tool = await prisma.tool.findFirst({
    where: {
      id,
      approvalStatus: ApprovalStatus.APPROVED,
      deletedAt: null
    },
    include: {
      images: {
        orderBy: [{ isPrimary: "desc" }, { orderIndex: "asc" }]
      },
      owner: {
        select: {
          id: true,
          name: true,
          avatarUrl: true
        }
      },
      category: {
        select: {
          id: true,
          name: true,
          description: true
        }
      }
    }
  });

  if (!tool) {
    throw new ServiceError(404, "Tool not found.");
  }

  const [ownerStats, recentReviews, upcomingBlocks] = await Promise.all([
    buildOwnerStats([tool.owner.id]),
    prisma.review.findMany({
      where: {
        toolId: tool.id
      },
      orderBy: {
        createdAt: "desc"
      },
      take: 5,
      include: {
        reviewer: {
          select: {
            id: true,
            name: true,
            avatarUrl: true
          }
        }
      }
    }),
    prisma.toolAvailabilityBlock.findMany({
      where: {
        toolId: tool.id,
        endDate: {
          gte: new Date()
        }
      },
      orderBy: {
        startDate: "asc"
      }
    })
  ]);

  const owner = ownerStats.get(tool.owner.id) ?? {
    avgRating: 0,
    totalReviews: 0,
    kycVerified: false
  };
  const toolReviewStats = await buildToolReviewStatsMap([tool.id]);
  const reviewStats = toolReviewStats.get(tool.id) ?? {
    avgRating: 0,
    totalReviews: 0,
    ratingBreakdown: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 }
  };
  const pricing = serializePricingConfig(tool);

  return {
    id: tool.id,
    name: tool.name,
    description: tool.description,
    modelNumber: tool.modelNumber,
    sizeDescription: tool.sizeDescription,
    weightKg: tool.weightKg !== null ? toNumber(tool.weightKg) : null,
    condition: tool.condition,
    pricing,
    pricingMode: pricing.legacy.pricingMode,
    priceHourly: pricing.legacy.priceHourly,
    priceDaily: pricing.legacy.priceDaily,
    securityDeposit: toNumber(tool.securityDeposit),
    videoUrl: tool.videoUrl,
    addressText: tool.addressText,
    city: tool.city,
    pincode: tool.pincode,
    latitude: toNumber(tool.latitude),
    longitude: toNumber(tool.longitude),
    isAvailable: tool.isAvailable,
    approvalStatus: tool.approvalStatus,
    rejectionReason: tool.rejectionReason,
    category: tool.category,
    images: tool.images.map((image) => ({
      id: image.id,
      url: image.url,
      isPrimary: image.isPrimary,
      orderIndex: image.orderIndex
    })),
    owner: {
      id: tool.owner.id,
      name: tool.owner.name,
      avatar: tool.owner.avatarUrl,
      avgRating: owner.avgRating,
      totalReviews: owner.totalReviews,
      kycVerified: owner.kycVerified
    },
    avgRating: reviewStats.avgRating,
    reviewCount: reviewStats.totalReviews,
    ratingBreakdown: reviewStats.ratingBreakdown,
    unavailableRanges: serializeToolAvailability(upcomingBlocks),
    recentReviews: recentReviews.map((review) => ({
      id: review.id,
      rating: review.rating,
      comment: review.comment,
      createdAt: review.createdAt.toISOString(),
      reviewer: {
        id: review.reviewer.id,
        name: review.reviewer.name,
        avatar: review.reviewer.avatarUrl
      }
    })),
    createdAt: tool.createdAt.toISOString(),
    updatedAt: tool.updatedAt.toISOString()
  };
}

export async function createTool(actor: Actor, payload: unknown) {
  if (!actor.roles.includes("OWNER")) {
    throw new ServiceError(403, "Forbidden");
  }

  const input = createToolSchema.parse(payload);
  assertSharedToolMediaUrls({
    images: input.images,
    videoUrl: input.videoUrl
  });
  await ensureToolCategoryExists(input.categoryId);
  const category = await prisma.toolCategory.findUniqueOrThrow({
    where: { id: input.categoryId },
    select: {
      id: true,
      name: true
    }
  });
  const resolvedImages = await resolveListingImageUrls({
    toolName: input.name,
    categoryName: category.name,
    providedImages: input.images
  });
  const coordinates = resolveToolCoordinates(input);
  const pricingData = buildPersistedToolPricingData(input);

  if (resolvedImages.length < MIN_OWNER_TOOL_IMAGES) {
    throw new ServiceError(400, getImageRequirementMessage());
  }

  const tool = await prisma.tool.create({
    data: {
      ownerId: actor.id,
      categoryId: input.categoryId,
      name: input.name,
      description: input.description,
      modelNumber: input.modelNumber,
      sizeDescription: input.sizeDescription,
      weightKg: input.weightKg,
      condition: input.condition,
      ...pricingData,
      securityDeposit: input.securityDeposit,
      videoUrl: input.videoUrl,
      addressText: input.addressText,
      city: input.city,
      pincode: input.pincode,
      latitude: coordinates.latitude,
      longitude: coordinates.longitude,
      isAvailable: input.isAvailable ?? true,
      approvalStatus: ApprovalStatus.PENDING,
      rejectionReason: null,
      ...(resolvedImages.length
        ? {
            images: {
              create: resolvedImages.map((url: string, index: number) => ({
                url,
                isPrimary: index === 0,
                orderIndex: index
              }))
            }
          }
        : {})
    },
    include: {
      images: {
        orderBy: [{ isPrimary: "desc" }, { orderIndex: "asc" }]
      },
      owner: {
        select: {
          id: true,
          name: true
        }
      },
      category: {
        select: {
          id: true,
          name: true
        }
      }
    }
  });

  await invalidateToolSearchCache();
  await notifyAdminsOfPendingToolReview({
    toolId: tool.id,
    toolName: tool.name,
    ownerId: actor.id,
    ownerName: tool.owner.name,
    action: "created"
  });

  logger.info("New tool listing submitted for admin approval", {
    toolId: tool.id,
    toolName: tool.name,
    ownerId: actor.id
  });

  return {
    id: tool.id,
    name: tool.name,
    approvalStatus: tool.approvalStatus,
    pricing: serializePricingConfig(tool),
    pricingMode: pricingData.pricingMode,
    slotLabel: pricingData.slotLabel,
    videoUrl: tool.videoUrl,
    category: tool.category,
    images: tool.images.map((image) => ({
      id: image.id,
      url: image.url,
      isPrimary: image.isPrimary,
      orderIndex: image.orderIndex
    })),
    createdAt: tool.createdAt.toISOString()
  };
}

export async function updateTool(toolId: string, actor: Actor, payload: unknown) {
  const id = z.string().uuid().parse(toolId);
  const input = updateToolSchema.parse(payload);
  assertSharedToolMediaUrls({
    images: input.images,
    videoUrl: input.videoUrl
  });
  const tool = await getToolForMutation(id);

  assertToolMutationAccess(tool.ownerId, actor);

  const isAdmin = actor.roles.includes("ADMIN");
  if (!isAdmin && (input.approvalStatus !== undefined || input.rejectionReason !== undefined)) {
    throw new ServiceError(403, "Owners cannot change approval status.");
  }

  if (input.categoryId) {
    await ensureToolCategoryExists(input.categoryId);
  }

  const nextCategoryName =
    input.categoryId !== undefined
      ? (
          await prisma.toolCategory.findUniqueOrThrow({
            where: { id: input.categoryId },
            select: {
              name: true
            }
          })
        ).name
      : tool.category.name;
  const nextToolName = input.name ?? tool.name;
  const nextImageUrls =
    input.images !== undefined
      ? await resolveListingImageUrls({
          toolName: nextToolName,
          categoryName: nextCategoryName,
          providedImages: input.images
        })
      : tool.images.length > 0
        ? tool.images.map((image) => image.url)
        : await resolveListingImageUrls({
            toolName: nextToolName,
            categoryName: nextCategoryName
          });
  const nextPricingData = buildPersistedToolPricingData({
    pricingMode: input.pricingMode ?? tool.pricingMode,
    dayPricingEnabled: input.dayPricingEnabled ?? tool.dayPricingEnabled,
    hourlyPricingEnabled: input.hourlyPricingEnabled ?? tool.hourlyPricingEnabled,
    slotPricingEnabled: input.slotPricingEnabled ?? tool.slotPricingEnabled,
    dayRate: input.dayRate ?? toNumber(tool.dayRate) ?? undefined,
    hourlyRate: input.hourlyRate ?? toNumber(tool.hourlyRate) ?? undefined,
    slotRate: input.slotRate ?? toNumber(tool.slotRate) ?? undefined,
    slotLabel: input.slotLabel ?? tool.slotLabel ?? undefined,
    priceDaily: input.priceDaily ?? toNumber(tool.priceDaily),
    priceHourly: input.priceHourly ?? toNumber(tool.priceHourly) ?? undefined
  });

  if (!isAdmin) {
    const nextImageCount = nextImageUrls.length;
    const nextVideoUrl = input.videoUrl !== undefined ? input.videoUrl : tool.videoUrl;

    if (nextImageCount < MIN_OWNER_TOOL_IMAGES) {
      throw new ServiceError(400, getImageRequirementMessage());
    }

    if (!nextVideoUrl) {
      throw new ServiceError(400, REQUIRED_TOOL_VIDEO_MESSAGE);
    }
  }

  const nextAddressText = input.addressText ?? tool.addressText;
  const nextCity = input.city ?? tool.city;
  const nextPincode = input.pincode ?? tool.pincode;
  const nextCoordinates =
    input.latitude !== undefined && input.longitude !== undefined
      ? {
          latitude: input.latitude,
          longitude: input.longitude
        }
      : input.addressText !== undefined || input.city !== undefined || input.pincode !== undefined
        ? estimateCoordinatesFromAddress({
            addressText: nextAddressText,
            city: nextCity,
            pincode: nextPincode
          })
        : null;

  const updatedTool = await prisma.$transaction(async (tx) => {
    if (input.images !== undefined || (input.images === undefined && tool.images.length === 0)) {
      await tx.toolImage.deleteMany({
        where: { toolId: id }
      });

      if (nextImageUrls.length > 0) {
        await tx.toolImage.createMany({
          data: nextImageUrls.map((url: string, index: number) => ({
            toolId: id,
            url,
            isPrimary: index === 0,
            orderIndex: index
          }))
        });
      }
    }

    await tx.tool.update({
      where: { id },
      data: {
        ...(input.categoryId !== undefined ? { categoryId: input.categoryId } : {}),
        ...(input.name !== undefined ? { name: input.name } : {}),
        ...(input.description !== undefined ? { description: input.description } : {}),
        ...(input.modelNumber !== undefined ? { modelNumber: input.modelNumber } : {}),
        ...(input.sizeDescription !== undefined ? { sizeDescription: input.sizeDescription } : {}),
        ...(input.weightKg !== undefined ? { weightKg: input.weightKg } : {}),
        ...(input.condition !== undefined ? { condition: input.condition } : {}),
        ...(input.pricingMode !== undefined ||
        input.dayPricingEnabled !== undefined ||
        input.hourlyPricingEnabled !== undefined ||
        input.slotPricingEnabled !== undefined ||
        input.dayRate !== undefined ||
        input.hourlyRate !== undefined ||
        input.slotRate !== undefined ||
        input.slotLabel !== undefined ||
        input.priceHourly !== undefined ||
        input.priceDaily !== undefined
          ? nextPricingData
          : {}),
        ...(input.securityDeposit !== undefined ? { securityDeposit: input.securityDeposit } : {}),
        ...(input.videoUrl !== undefined ? { videoUrl: input.videoUrl } : {}),
        ...(input.addressText !== undefined ? { addressText: input.addressText } : {}),
        ...(input.city !== undefined ? { city: input.city } : {}),
        ...(input.pincode !== undefined ? { pincode: input.pincode } : {}),
        ...(nextCoordinates ? { latitude: nextCoordinates.latitude, longitude: nextCoordinates.longitude } : {}),
        ...(input.isAvailable !== undefined ? { isAvailable: input.isAvailable } : {}),
        ...(!isAdmin
          ? {
              approvalStatus: ApprovalStatus.PENDING,
              rejectionReason: null
            }
          : {}),
        ...(isAdmin && input.approvalStatus !== undefined
          ? { approvalStatus: input.approvalStatus }
          : {}),
        ...(isAdmin && input.rejectionReason !== undefined
          ? { rejectionReason: input.rejectionReason }
          : {})
      }
    });

    return tx.tool.findUniqueOrThrow({
      where: { id },
      include: {
        images: {
          orderBy: [{ isPrimary: "desc" }, { orderIndex: "asc" }]
        },
        category: {
          select: {
            id: true,
            name: true
          }
        }
      }
    });
  });

  await invalidateToolSearchCache();
  if (!isAdmin) {
    await notifyAdminsOfPendingToolReview({
      toolId: updatedTool.id,
      toolName: updatedTool.name,
      ownerId: updatedTool.ownerId,
      ownerName: tool.owner.name,
      action: "updated"
    });
  }

  return {
    id: updatedTool.id,
    name: updatedTool.name,
    approvalStatus: updatedTool.approvalStatus,
    rejectionReason: updatedTool.rejectionReason,
    isAvailable: updatedTool.isAvailable,
    pricing: serializePricingConfig(updatedTool),
    pricingMode: nextPricingData.pricingMode,
    slotLabel: nextPricingData.slotLabel,
    videoUrl: updatedTool.videoUrl,
    category: updatedTool.category,
    images: updatedTool.images.map((image) => ({
      id: image.id,
      url: image.url,
      isPrimary: image.isPrimary,
      orderIndex: image.orderIndex
    })),
    updatedAt: updatedTool.updatedAt.toISOString()
  };
}

export async function deleteTool(toolId: string, actor: Actor) {
  const id = z.string().uuid().parse(toolId);
  const tool = await getToolForMutation(id);

  assertToolMutationAccess(tool.ownerId, actor);

  const activeOrders = await prisma.order.count({
    where: {
      toolId: id,
      status: {
        in: ["PENDING", "CONFIRMED", "ACTIVE", "DISPUTED"]
      }
    }
  });

  if (activeOrders > 0) {
    throw new ServiceError(409, "Tool cannot be deleted while it has active orders.");
  }

  await prisma.tool.update({
    where: { id },
    data: {
      deletedAt: new Date()
    }
  });

  await invalidateToolSearchCache();

  return {
    message: "Tool deleted successfully."
  };
}

export async function approveTool(
  toolId: string,
  actorId: string,
  ipAddress?: string,
  userAgent?: string
) {
  const id = z.string().uuid().parse(toolId);
  const tool = await getToolForMutation(id);

  const updatedTool = await prisma.$transaction(async (tx) => {
    const next = await tx.tool.update({
      where: { id },
      data: {
        approvalStatus: ApprovalStatus.APPROVED,
        rejectionReason: null
      }
    });

    await tx.auditLog.create({
      data: {
        actorId,
        action: "TOOL_APPROVED",
        resourceType: "TOOL",
        resourceId: id,
        oldValue: {
          approvalStatus: tool.approvalStatus,
          rejectionReason: tool.rejectionReason
        },
        newValue: {
          approvalStatus: next.approvalStatus,
          rejectionReason: next.rejectionReason
        },
        ipAddress,
        userAgent
      }
    });

    return next;
  });

  await invalidateToolSearchCache();
  await notifyOwnerOfToolDecision({
    ownerId: tool.ownerId,
    toolId: updatedTool.id,
    toolName: tool.name,
    approved: true
  });

  return {
    id: updatedTool.id,
    approvalStatus: updatedTool.approvalStatus,
    rejectionReason: updatedTool.rejectionReason,
    name: tool.name,
    ownerName: tool.owner.name
  };
}

export async function rejectTool(
  toolId: string,
  actorId: string,
  payload: unknown,
  ipAddress?: string,
  userAgent?: string
) {
  const id = z.string().uuid().parse(toolId);
  const { reason } = rejectToolSchema.parse(payload);
  const tool = await getToolForMutation(id);

  const updatedTool = await prisma.$transaction(async (tx) => {
    const next = await tx.tool.update({
      where: { id },
      data: {
        approvalStatus: ApprovalStatus.REJECTED,
        rejectionReason: reason
      }
    });

    await tx.auditLog.create({
      data: {
        actorId,
        action: "TOOL_REJECTED",
        resourceType: "TOOL",
        resourceId: id,
        oldValue: {
          approvalStatus: tool.approvalStatus,
          rejectionReason: tool.rejectionReason
        },
        newValue: {
          approvalStatus: next.approvalStatus,
          rejectionReason: next.rejectionReason
        },
        ipAddress,
        userAgent
      }
    });

    return next;
  });

  await invalidateToolSearchCache();
  await notifyOwnerOfToolDecision({
    ownerId: tool.ownerId,
    toolId: updatedTool.id,
    toolName: tool.name,
    approved: false,
    reason: updatedTool.rejectionReason
  });

  return {
    id: updatedTool.id,
    approvalStatus: updatedTool.approvalStatus,
    rejectionReason: updatedTool.rejectionReason,
    name: tool.name,
    ownerName: tool.owner.name
  };
}

export async function getToolAvailability(toolId: string, query: unknown) {
  const id = z.string().uuid().parse(toolId);
  const input = toolAvailabilityQuerySchema.parse(query);
  const tool = await prisma.tool.findFirst({
    where: {
      id,
      approvalStatus: ApprovalStatus.APPROVED,
      deletedAt: null
    },
    select: {
      id: true
    }
  });

  if (!tool) {
    throw new ServiceError(404, "Tool not found.");
  }

  const now = new Date();
  const ninetyDaysFromNow = new Date(now.getTime() + NINETY_DAYS_MS);
  const blocks = await prisma.toolAvailabilityBlock.findMany({
    where: {
      toolId: id,
      startDate: { lte: ninetyDaysFromNow },
      endDate: { gte: now }
    },
    orderBy: {
      startDate: "asc"
    },
    select: {
      startDate: true,
      endDate: true,
      reason: true
    }
  });

  const selectedDate = input.date ? new Date(`${input.date}T00:00:00.000Z`) : now;
  const selectedAvailability = buildAvailabilityForDate(blocks, selectedDate);
  const calendar = Array.from({ length: input.lookaheadDays }, (_, index) => {
    const date = new Date(now);
    date.setUTCDate(date.getUTCDate() + index);
    const dailyAvailability = buildAvailabilityForDate(blocks, date);

    return {
      date: dailyAvailability.date,
      status: dailyAvailability.day.status,
      reason: dailyAvailability.day.reason,
      bookable: dailyAvailability.day.bookable
    };
  });

  return {
    selectedDate: selectedAvailability.date,
    calendar,
    day: selectedAvailability.day,
    hourly: selectedAvailability.hourly,
    slots: selectedAvailability.slots,
    unavailableRanges: serializeToolAvailability(blocks)
  };
}

export async function getAdminTools(actor: Actor, query: unknown) {
  if (!actor.roles.includes("ADMIN")) {
    throw new ServiceError(403, "Forbidden");
  }

  const input = adminToolListSchema.parse(query);
  const where: Prisma.ToolWhereInput = {
    deletedAt: null,
    ...(input.q
      ? {
          OR: [
            { name: { contains: input.q, mode: "insensitive" } },
            { description: { contains: input.q, mode: "insensitive" } }
          ]
        }
      : {}),
    ...(input.categoryId ? { categoryId: input.categoryId } : {}),
    ...(input.approvalStatus ? { approvalStatus: input.approvalStatus } : {}),
    ...(input.city ? { city: { contains: input.city, mode: "insensitive" } } : {}),
    ...(input.isAvailable !== undefined ? { isAvailable: input.isAvailable } : {})
  };

  const [total, tools, pendingCount, approvedCount, rejectedCount] = await Promise.all([
    prisma.tool.count({ where }),
    prisma.tool.findMany({
      where,
      skip: (input.page - 1) * input.limit,
      take: input.limit,
      orderBy: {
        createdAt: "desc"
      },
      include: {
        images: {
          orderBy: [{ isPrimary: "desc" }, { orderIndex: "asc" }]
        },
        owner: {
          select: {
            id: true,
            name: true,
            avatarUrl: true
          }
        },
        category: {
          select: {
            id: true,
            name: true
          }
        }
      }
    }),
    prisma.tool.count({
      where: {
        deletedAt: null,
        approvalStatus: ApprovalStatus.PENDING
      }
    }),
    prisma.tool.count({
      where: {
        deletedAt: null,
        approvalStatus: ApprovalStatus.APPROVED
      }
    }),
    prisma.tool.count({
      where: {
        deletedAt: null,
        approvalStatus: ApprovalStatus.REJECTED
      }
    })
  ]);

  return {
    items: tools.map((tool) => {
      const pricing = serializePricingConfig(tool);

      return {
        pricing,
        id: tool.id,
        name: tool.name,
        city: tool.city,
        isAvailable: tool.isAvailable,
        approvalStatus: tool.approvalStatus,
        rejectionReason: tool.rejectionReason,
        pricingMode: pricing.legacy.pricingMode,
        priceHourly: pricing.legacy.priceHourly,
        priceDaily: pricing.legacy.priceDaily,
        slotLabel: pricing.legacy.slotLabel,
        videoUrl: tool.videoUrl,
        primaryImage: getPrimaryImageUrl(tool.images),
        owner: {
          id: tool.owner.id,
          name: tool.owner.name,
          avatarUrl: tool.owner.avatarUrl
        },
        category: tool.category,
        createdAt: tool.createdAt.toISOString()
      };
    }),
    summary: {
      pending: pendingCount,
      approved: approvedCount,
      rejected: rejectedCount
    },
    total,
    page: input.page,
    limit: input.limit,
    totalPages: Math.max(Math.ceil(total / input.limit), 1)
  };
}

export async function listToolCategories() {
  const categories = await prisma.toolCategory.findMany({
    where: {
      isActive: true
    },
    orderBy: {
      name: "asc"
    },
    select: {
      id: true,
      name: true,
      description: true,
      iconUrl: true
    }
  });

  return categories;
}

export async function getAdminToolById(actor: Actor, toolId: string) {
  if (!actor.roles.includes("ADMIN")) {
    throw new ServiceError(403, "Forbidden");
  }

  const id = z.string().uuid().parse(toolId);
  const tool = await prisma.tool.findFirst({
    where: {
      id,
      deletedAt: null
    },
    include: {
      images: {
        orderBy: [{ isPrimary: "desc" }, { orderIndex: "asc" }]
      },
      owner: {
        select: {
          id: true,
          name: true,
          avatarUrl: true,
          email: true,
          phone: true
        }
      },
      category: {
        select: {
          id: true,
          name: true,
          description: true
        }
      },
      availabilityBlocks: {
        orderBy: {
          startDate: "asc"
        }
      },
      orders: {
        orderBy: {
          createdAt: "desc"
        },
        take: 10,
        include: {
          renter: {
            select: {
              id: true,
              name: true
            }
          }
        }
      }
    }
  });

  if (!tool) {
    throw new ServiceError(404, "Tool not found.");
  }

  const [ownerStats, toolReviewStats] = await Promise.all([
    buildOwnerStats([tool.owner.id]),
    buildToolReviewStatsMap([tool.id])
  ]);

  const owner = ownerStats.get(tool.owner.id) ?? {
    avgRating: 0,
    totalReviews: 0,
    kycVerified: false
  };
  const reviewStats = toolReviewStats.get(tool.id) ?? {
    avgRating: 0,
    totalReviews: 0,
    ratingBreakdown: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 }
  };
  const pricing = serializePricingConfig(tool);

  return {
    id: tool.id,
    name: tool.name,
    description: tool.description,
    modelNumber: tool.modelNumber,
    sizeDescription: tool.sizeDescription,
    weightKg: tool.weightKg !== null ? toNumber(tool.weightKg) : null,
    condition: tool.condition,
    pricing,
    pricingMode: pricing.legacy.pricingMode,
    priceHourly: pricing.legacy.priceHourly,
    priceDaily: pricing.legacy.priceDaily,
    slotLabel: pricing.legacy.slotLabel,
    securityDeposit: toNumber(tool.securityDeposit),
    videoUrl: tool.videoUrl,
    addressText: tool.addressText,
    city: tool.city,
    pincode: tool.pincode,
    latitude: toNumber(tool.latitude),
    longitude: toNumber(tool.longitude),
    isAvailable: tool.isAvailable,
    approvalStatus: tool.approvalStatus,
    rejectionReason: tool.rejectionReason,
    avgRating: reviewStats.avgRating,
    reviewCount: reviewStats.totalReviews,
    ratingBreakdown: reviewStats.ratingBreakdown,
    category: tool.category,
    owner: {
      ...tool.owner,
      avgRating: owner.avgRating,
      totalReviews: owner.totalReviews,
      kycVerified: owner.kycVerified
    },
    images: tool.images.map((image) => ({
      id: image.id,
      url: image.url,
      isPrimary: image.isPrimary,
      orderIndex: image.orderIndex
    })),
    availabilityBlocks: serializeToolAvailability(tool.availabilityBlocks),
    bookingHistory: tool.orders.map((order) => ({
      id: order.id,
      status: order.status,
      renter: order.renter,
      startDatetime: order.startDatetime.toISOString(),
      endDatetime: order.endDatetime.toISOString(),
      totalAmount: toNumber(order.totalAmount),
      createdAt: order.createdAt.toISOString()
    })),
    createdAt: tool.createdAt.toISOString(),
    updatedAt: tool.updatedAt.toISOString()
  };
}
