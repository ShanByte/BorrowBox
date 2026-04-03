import api from "./api";
import type { PricingMode, SlotKey, ToolPricingConfig } from "../utils/rentalModes";

export interface PublicToolCategory {
  id: string;
  name: string;
  description: string | null;
  iconUrl: string | null;
}

export interface PublicToolSearchParams {
  q?: string;
  categoryId?: string;
  categoryIds?: string[];
  city?: string;
  minPrice?: number;
  maxPrice?: number;
  minRating?: number;
  condition?: string;
  lat?: number;
  lng?: number;
  radiusKm?: number;
  availableNow?: boolean;
  availableFrom?: string;
  availableTo?: string;
  page?: number;
  limit?: number;
  sort?: "price_asc" | "price_desc" | "distance" | "rating";
}

export interface PublicToolListItem {
  id: string;
  name: string;
  description: string | null;
  city: string;
  condition: string;
  pricing: ToolPricingConfig;
  priceHourly: number | null;
  priceDaily: number;
  securityDeposit: number;
  videoUrl: string | null;
  primaryImage: string | null;
  category: {
    id: string;
    name: string;
  };
  owner: {
    id: string;
    name: string;
    avgRating: number;
    kycVerified: boolean;
  };
  rating: number;
  reviewCount: number;
  distanceKm: number | null;
  latitude: number;
  longitude: number;
  createdAt: string;
}

export interface PublicToolListResponse {
  items: PublicToolListItem[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface PublicToolAvailabilityBlock {
  startDate: string;
  endDate: string;
  reason: string;
}

export interface PublicToolAvailabilityResponse {
  selectedDate: string;
  calendar: Array<{
    date: string;
    status: "AVAILABLE" | "PARTIAL" | "UNAVAILABLE";
    reason: string | null;
    bookable: boolean;
  }>;
  day: {
    status: "AVAILABLE" | "PARTIAL" | "UNAVAILABLE";
    reason: string | null;
    bookable: boolean;
  };
  hourly: Array<{
    label: string;
    startDatetime: string;
    endDatetime: string;
    status: "AVAILABLE" | "UNAVAILABLE";
    reason: string | null;
    bookable: boolean;
  }>;
  slots: Array<{
    key: SlotKey;
    label: string;
    startDatetime: string;
    endDatetime: string;
    status: "AVAILABLE" | "UNAVAILABLE";
    reason: string | null;
    bookable: boolean;
  }>;
  unavailableRanges: PublicToolAvailabilityBlock[];
}

export interface PublicToolReview {
  id: string;
  rating: number;
  comment: string | null;
  createdAt: string;
  reviewer: {
    id: string;
    name: string;
    avatar: string | null;
  };
}

export interface PublicToolDetail {
  id: string;
  name: string;
  description: string | null;
  modelNumber: string | null;
  sizeDescription: string | null;
  weightKg: number | null;
  condition: string;
  pricing: ToolPricingConfig;
  priceHourly: number | null;
  priceDaily: number;
  securityDeposit: number;
  videoUrl: string | null;
  addressText: string;
  city: string;
  pincode: string;
  latitude: number;
  longitude: number;
  isAvailable: boolean;
  approvalStatus: string;
  rejectionReason: string | null;
  category: {
    id: string;
    name: string;
    description: string | null;
  };
  images: Array<{
    id: string;
    url: string;
    isPrimary: boolean;
    orderIndex: number;
  }>;
  owner: {
    id: string;
    name: string;
    avatar: string | null;
    avgRating: number;
    totalReviews: number;
    kycVerified: boolean;
  };
  avgRating: number;
  reviewCount: number;
  ratingBreakdown: Record<1 | 2 | 3 | 4 | 5, number>;
  unavailableRanges: PublicToolAvailabilityBlock[];
  recentReviews: PublicToolReview[];
  createdAt: string;
  updatedAt: string;
}

function normalizeParams(params: PublicToolSearchParams) {
  return {
    ...params,
    categoryIds: params.categoryIds?.length ? params.categoryIds.join(",") : undefined
  };
}

export async function getPublicTools(params: PublicToolSearchParams) {
  const { data } = await api.get<PublicToolListResponse>("/api/tools", {
    params: normalizeParams(params)
  });
  return data;
}

export async function getPublicToolById(toolId: string) {
  const { data } = await api.get<PublicToolDetail>(`/api/tools/${toolId}`);
  return data;
}

export async function getPublicToolAvailability(
  toolId: string,
  params?: { date?: string; lookaheadDays?: number }
) {
  const { data } = await api.get<PublicToolAvailabilityResponse>(`/api/tools/${toolId}/availability`, {
    params
  });
  return data;
}

export async function getPublicToolCategories() {
  const { data } = await api.get<PublicToolCategory[]>("/api/tool-categories");
  return data;
}
