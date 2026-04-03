import api from "./api";
import type { PricingMode, ToolPricingConfig } from "../utils/rentalModes";

export interface AdminToolListParams {
  q?: string;
  categoryId?: string;
  approvalStatus?: string;
  city?: string;
  isAvailable?: boolean;
  page?: number;
  limit?: number;
}

export interface AdminToolListItem {
  id: string;
  name: string;
  city: string;
  isAvailable: boolean;
  approvalStatus: string;
  rejectionReason: string | null;
  pricing: ToolPricingConfig;
  pricingMode: PricingMode;
  priceHourly: number | null;
  priceDaily: number;
  slotLabel: string | null;
  videoUrl: string | null;
  primaryImage: string | null;
  owner: {
    id: string;
    name: string;
    avatarUrl: string | null;
  };
  category: {
    id: string;
    name: string;
  };
  createdAt: string;
}

export interface AdminToolListResponse {
  items: AdminToolListItem[];
  summary: {
    pending: number;
    approved: number;
    rejected: number;
  };
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface ToolCategoryOption {
  id: string;
  name: string;
  description: string | null;
  iconUrl: string | null;
}

export interface AdminToolDetail {
  id: string;
  name: string;
  description: string | null;
  modelNumber: string | null;
  sizeDescription: string | null;
  weightKg: number | null;
  condition: string;
  pricing: ToolPricingConfig;
  pricingMode: PricingMode;
  priceHourly: number | null;
  priceDaily: number;
  slotLabel: string | null;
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
  avgRating: number;
  category: {
    id: string;
    name: string;
    description: string | null;
  };
  owner: {
    id: string;
    name: string;
    avatarUrl: string | null;
    email: string;
    phone: string;
    avgRating: number;
    totalReviews: number;
  };
  images: Array<{
    id: string;
    url: string;
    isPrimary: boolean;
    orderIndex: number;
  }>;
  availabilityBlocks: Array<{
    startDate: string;
    endDate: string;
    reason: string;
  }>;
  bookingHistory: Array<{
    id: string;
    status: string;
    renter: {
      id: string;
      name: string;
    };
    startDatetime: string;
    endDatetime: string;
    totalAmount: number;
    createdAt: string;
  }>;
  createdAt: string;
  updatedAt: string;
}

export interface UpdateAdminToolPayload {
  categoryId?: string;
  name?: string;
  description?: string;
  modelNumber?: string;
  sizeDescription?: string;
  weightKg?: number;
  condition?: string;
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
  securityDeposit?: number;
  videoUrl?: string;
  addressText?: string;
  city?: string;
  pincode?: string;
  isAvailable?: boolean;
  images?: string[];
}

export async function getAdminTools(params: AdminToolListParams) {
  const { data } = await api.get<AdminToolListResponse>("/api/admin/tools", { params });
  return data;
}

export async function getToolCategories() {
  const { data } = await api.get<ToolCategoryOption[]>("/api/tool-categories");
  return data;
}

export async function getAdminToolById(id: string) {
  const { data } = await api.get<AdminToolDetail>(`/api/admin/tools/${id}`);
  return data;
}

export async function updateAdminTool(id: string, payload: UpdateAdminToolPayload) {
  const { data } = await api.patch(`/api/tools/${id}`, payload);
  return data;
}

export async function approveTool(id: string) {
  const { data } = await api.patch(`/api/admin/tools/${id}/approve`);
  return data;
}

export async function rejectTool(id: string, reason: string) {
  const { data } = await api.patch(`/api/admin/tools/${id}/reject`, { reason });
  return data;
}
