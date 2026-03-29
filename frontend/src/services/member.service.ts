import api from "./api";
import type { AdminOrderDetail, AdminOrderListItem, AdminOrdersResponse } from "./orderAdmin.service";
import type { ToolCategoryOption } from "./toolAdmin.service";

export interface OwnedToolsParams {
  q?: string;
  approvalStatus?: "PENDING" | "APPROVED" | "REJECTED";
  page?: number;
  limit?: number;
}

export interface OwnedToolListItem {
  id: string;
  name: string;
  description: string | null;
  city: string;
  category: {
    id: string;
    name: string;
  };
  approvalStatus: "PENDING" | "APPROVED" | "REJECTED";
  rejectionReason: string | null;
  isAvailable: boolean;
  pricingMode: "DAILY" | "HOURLY" | "SLOT_BASED";
  slotLabel?: string | null;
  priceHourly: number | null;
  priceDaily: number;
  securityDeposit: number;
  primaryImage: string | null;
  activeOrdersCount: number;
  completedOrdersCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface OwnedToolsResponse {
  items: OwnedToolListItem[];
  summary: {
    total: number;
    pending: number;
    approved: number;
    rejected: number;
  };
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface OwnedToolDetail {
  id: string;
  name: string;
  description: string | null;
  modelNumber: string | null;
  sizeDescription: string | null;
  weightKg: number | null;
  condition: string;
  pricingMode: "DAILY" | "HOURLY" | "SLOT_BASED";
  slotLabel?: string | null;
  priceHourly: number | null;
  priceDaily: number;
  securityDeposit: number;
  addressText: string;
  city: string;
  pincode: string;
  latitude: number;
  longitude: number;
  isAvailable: boolean;
  approvalStatus: "PENDING" | "APPROVED" | "REJECTED";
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

export interface ToolMutationPayload {
  categoryId: string;
  name: string;
  description?: string;
  modelNumber?: string;
  sizeDescription?: string;
  weightKg?: number;
  condition: string;
  pricingMode?: "DAILY" | "HOURLY" | "SLOT_BASED";
  slotLabel?: string;
  priceHourly?: number;
  priceDaily: number;
  securityDeposit: number;
  addressText: string;
  city: string;
  pincode: string;
  latitude: number;
  longitude: number;
  isAvailable?: boolean;
  images?: string[];
}

export interface PublicToolSearchParams {
  q?: string;
  categoryId?: string;
  city?: string;
  sort?: "price_asc" | "price_desc" | "distance" | "rating";
  page?: number;
  limit?: number;
}

export interface PublicToolListItem {
  id: string;
  name: string;
  description: string | null;
  city: string;
  condition: string;
  priceHourly: number | null;
  priceDaily: number;
  securityDeposit: number;
  primaryImage: string | null;
  category: {
    id: string;
    name: string;
  };
  owner: {
    id: string;
    name: string;
    avgRating: number;
  };
  rating: number;
  distanceKm: number | null;
  createdAt: string;
}

export interface PublicToolsResponse {
  items: PublicToolListItem[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface PublicToolDetail {
  id: string;
  name: string;
  description: string | null;
  modelNumber: string | null;
  sizeDescription: string | null;
  weightKg: number | null;
  condition: string;
  priceHourly: number | null;
  priceDaily: number;
  securityDeposit: number;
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
  };
  avgRating: number;
  unavailableRanges: Array<{
    startDate: string;
    endDate: string;
    reason: string;
  }>;
  recentReviews: Array<{
    id: string;
    rating: number;
    comment: string | null;
    createdAt: string;
    reviewer: {
      id: string;
      name: string;
      avatar: string | null;
    };
  }>;
  createdAt: string;
  updatedAt: string;
}

export interface CreateOrderPayload {
  toolId: string;
  startDatetime: string;
  endDatetime: string;
  quantity: number;
  deliveryAddress: string;
  deliveryLat: number;
  deliveryLng: number;
}

export interface CreateOrderResponse {
  id: string;
  status: string;
  quantity: number;
  tool: {
    id: string;
    name: string;
  };
  startDatetime: string;
  endDatetime: string;
  deliveryAddress: string;
  priceBreakdown: {
    toolPrice: number;
    deliveryCharge: number;
    platformFeeRenter: number;
    platformFeeOwner: number;
    securityDeposit: number;
    totalAmount: number;
    distanceKm: number;
    subscriberDiscountApplied: boolean;
  };
  createdAt: string;
}

export type MemberOrderListItem = AdminOrderListItem;
export type MemberOrdersResponse = AdminOrdersResponse;
export type MemberOrderDetail = AdminOrderDetail;

export interface MemberOrdersParams {
  scope?: "owner" | "renter" | "all";
  statuses?: string[];
  page?: number;
  limit?: number;
}

export interface MemberDeliveryJob {
  id: string;
  status: string;
  orderId: string;
  orderStatus: string;
  tool: {
    id: string;
    name: string;
  };
  renter: {
    id: string;
    name: string;
    phone: string;
  };
  owner: {
    id: string;
    name: string;
    phone: string;
  };
  pickupAddress: string;
  pickupLat: number;
  pickupLng: number;
  dropoffAddress: string;
  dropoffLat: number;
  dropoffLng: number;
  distanceKm: number;
  charge: number;
  assignedAt: string | null;
  pickedAt: string | null;
  deliveredAt: string | null;
  returnedAt: string | null;
  rentalWindow: {
    startDatetime: string;
    endDatetime: string;
  };
  createdAt: string;
  updatedAt: string;
}

export interface MemberDeliveryJobsResponse {
  summary: {
    assigned: number;
    inTransit: number;
    completed: number;
  };
  items: MemberDeliveryJob[];
}

export interface MemberKycDocument {
  id: string;
  docType: string;
  status: string;
  frontUrl: string;
  backUrl: string | null;
  selfieUrl: string | null;
  rejectionReason: string | null;
  reviewedAt: string | null;
  reviewedBy: {
    id: string;
    name: string;
    email: string;
  } | null;
  createdAt: string;
}

export interface MemberKycResponse {
  requiredForRenting: boolean;
  latestStatus: string;
  canSubmit: boolean;
  latestDocument: {
    id: string;
    docType: string;
    status: string;
    rejectionReason: string | null;
    reviewedAt: string | null;
    reviewedBy: {
      id: string;
      name: string;
      email: string;
    } | null;
    createdAt: string;
  } | null;
  items: MemberKycDocument[];
}

export interface OwnerOverviewResponse {
  summary: {
    totalListings: number;
    approvedListings: number;
    pendingListings: number;
    rejectedListings: number;
    pausedListings: number;
    incomingRequests: number;
    activeRentals: number;
    completedRentals: number;
    grossBooked: number;
    netEarnings: number;
  };
  kyc: {
    latestStatus: string;
    approved: boolean;
    rejectionReason: string | null;
    reviewedAt: string | null;
    createdAt: string | null;
  };
  monthlyTrend: Array<{
    month: string;
    gross: number;
    net: number;
    completedOrders: number;
  }>;
  recentListings: Array<{
    id: string;
    name: string;
    city: string;
    category: {
      id: string;
      name: string;
    };
    approvalStatus: "PENDING" | "APPROVED" | "REJECTED";
    isAvailable: boolean;
    pricingMode: "DAILY" | "HOURLY" | "SLOT_BASED";
    slotLabel?: string | null;
    priceHourly: number | null;
    priceDaily: number;
    primaryImage: string | null;
    activeOrdersCount: number;
    updatedAt: string;
  }>;
  incomingRequests: Array<{
    id: string;
    status: string;
    quantity: number;
    tool: {
      id: string;
      name: string;
    };
    renter: {
      id: string;
      name: string;
    };
    totalAmount: number;
    netAmount: number;
    startDatetime: string;
    endDatetime: string;
    deliveryStatus: string;
    createdAt: string;
  }>;
}

export interface OwnerEarningsResponse {
  summary: {
    grossLifetime: number;
    netLifetime: number;
    pendingClearance: number;
    completedPayouts: number;
    averageCompletedOrderValue: number;
    listingsCount: number;
  };
  monthlyTrend: Array<{
    month: string;
    gross: number;
    net: number;
    orders: number;
  }>;
  toolPerformance: Array<{
    toolId: string;
    toolName: string;
    bookings: number;
    gross: number;
    net: number;
    averageOrderValue: number;
  }>;
  recentPayouts: Array<{
    orderId: string;
    tool: {
      id: string;
      name: string;
    };
    renter: {
      id: string;
      name: string;
    };
    grossAmount: number;
    netAmount: number;
    completedAt: string;
    rentalWindow: {
      startDatetime: string;
      endDatetime: string;
    };
  }>;
  settlementQueue: Array<{
    orderId: string;
    status: string;
    tool: {
      id: string;
      name: string;
    };
    renter: {
      id: string;
      name: string;
    };
    projectedNetAmount: number;
    grossAmount: number;
    createdAt: string;
    rentalWindow: {
      startDatetime: string;
      endDatetime: string;
    };
  }>;
}

export interface SubmitKycPayload {
  docType: "AADHAAR" | "PAN" | "DRIVING_LICENSE" | "PASSPORT";
  docNumber: string;
  frontUrl: string;
  backUrl?: string;
  selfieUrl?: string;
}

export async function getOwnedTools(params: OwnedToolsParams) {
  const { data } = await api.get<OwnedToolsResponse>("/api/member/tools", { params });
  return data;
}

export async function getOwnedTool(id: string) {
  const { data } = await api.get<OwnedToolDetail>(`/api/member/tools/${id}`);
  return data;
}

export async function getOwnerOverview() {
  const { data } = await api.get<OwnerOverviewResponse>("/api/member/owner/overview");
  return data;
}

export async function getOwnerEarnings() {
  const { data } = await api.get<OwnerEarningsResponse>("/api/member/owner/earnings");
  return data;
}

export async function createOwnedTool(payload: ToolMutationPayload) {
  const { data } = await api.post("/api/tools", payload);
  return data;
}

export async function updateOwnedTool(id: string, payload: Partial<ToolMutationPayload>) {
  const { data } = await api.patch(`/api/tools/${id}`, payload);
  return data;
}

export async function deleteOwnedTool(id: string) {
  const { data } = await api.delete(`/api/tools/${id}`);
  return data;
}

export async function getToolCategories() {
  const { data } = await api.get<ToolCategoryOption[]>("/api/tool-categories");
  return data;
}

export async function getPublicTools(params: PublicToolSearchParams) {
  const { data } = await api.get<PublicToolsResponse>("/api/tools", { params });
  return data;
}

export async function getPublicTool(id: string) {
  const { data } = await api.get<PublicToolDetail>(`/api/tools/${id}`);
  return data;
}

export async function createRentalOrder(payload: CreateOrderPayload) {
  const { data } = await api.post<CreateOrderResponse>("/api/orders", payload);
  return data;
}

export async function getMemberOrders(params: MemberOrdersParams) {
  const { data } = await api.get<MemberOrdersResponse>("/api/orders", {
    params: {
      ...params,
      statuses: params.statuses?.join(",")
    }
  });
  return data;
}

export async function getMemberOrder(id: string) {
  const { data } = await api.get<MemberOrderDetail>(`/api/orders/${id}`);
  return data;
}

export async function confirmMemberOrder(id: string) {
  const { data } = await api.patch(`/api/orders/${id}/confirm`);
  return data;
}

export async function cancelMemberOrder(id: string, reason: string) {
  const { data } = await api.patch(`/api/orders/${id}/cancel`, { reason });
  return data;
}

export async function getMyDeliveryJobs(status?: string) {
  const { data } = await api.get<MemberDeliveryJobsResponse>("/api/member/delivery/jobs", {
    params: status ? { status } : {}
  });
  return data;
}

export async function updateMyDeliveryJobStatus(id: string, status: string) {
  const { data } = await api.patch(`/api/member/delivery/jobs/${id}/status`, { status });
  return data;
}

export async function getMyKyc() {
  const { data } = await api.get<MemberKycResponse>("/api/member/kyc");
  return data;
}

export async function submitMyKyc(payload: SubmitKycPayload) {
  const { data } = await api.post("/api/member/kyc", payload);
  return data;
}
