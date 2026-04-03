import api from "./api";
import type { AdminOrderDetail, AdminOrderListItem, AdminOrdersResponse } from "./orderAdmin.service";
import type { ToolCategoryOption } from "./toolAdmin.service";
import type { PricingMode, RentalOrderPayload, SlotKey, ToolPricingConfig } from "../utils/rentalModes";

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
  pricing: ToolPricingConfig;
  pricingMode: PricingMode;
  slotLabel?: string | null;
  priceHourly: number | null;
  priceDaily: number;
  securityDeposit: number;
  videoUrl: string | null;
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
  pricing: ToolPricingConfig;
  pricingMode: PricingMode;
  slotLabel?: string | null;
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
  securityDeposit: number;
  videoUrl?: string;
  addressText: string;
  city: string;
  pincode: string;
  latitude?: number;
  longitude?: number;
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
  quantity: number;
  deliveryAddress: string;
  deliveryCity: string;
  deliveryPincode: string;
  deliveryNotes?: string;
  deliveryLat?: number;
  deliveryLng?: number;
}

export type CreateRentalOrderPayload = CreateOrderPayload & RentalOrderPayload;

export interface CreateOrderResponse {
  id: string;
  status: string;
  pricingMode: PricingMode;
  slotKey: SlotKey | null;
  slotLabel: string | null;
  quantity: number;
  tool: {
    id: string;
    name: string;
  };
  rentalWindow: {
    startDatetime: string;
    endDatetime: string;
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
    pricingMode: PricingMode;
    unitRate: number;
    unitLabel: string;
    rentalHours: number;
    rentalDays: number;
    slotCount: number;
  };
  createdAt: string;
}

export type MemberOrderListItem = AdminOrderListItem;
export type MemberOrdersResponse = AdminOrdersResponse;
export interface MemberOrderDetail extends Omit<AdminOrderDetail, "deliveryJob"> {
  deliveryJob: (NonNullable<AdminOrderDetail["deliveryJob"]> & {
    proofVideoPickupUrl: string | null;
    proofVideoDeliveryUrl: string | null;
    proofVideoReturnUrl: string | null;
    deliveryConfirmationCode: string | null;
    returnConfirmationCode: string | null;
    handoffOtpExpiresAt: string | null;
    returnOtpExpiresAt: string | null;
  }) | null;
}

export interface OrderChatMessage {
  id: string;
  orderId: string;
  type: "TEXT" | "SYSTEM";
  body: string;
  createdAt: string;
  sender: {
    id: string;
    name: string;
    avatarUrl: string | null;
  };
}

export interface OrderChatMessagesResponse {
  items: OrderChatMessage[];
}

export interface OrderDispute {
  id: string;
  orderId: string;
  status: "OPEN" | "UNDER_REVIEW" | "RESOLVED";
  title: string;
  description: string;
  resolution: string | null;
  resolutionNotes: string | null;
  createdAt: string;
  updatedAt: string;
  resolvedAt: string | null;
  filedBy: {
    id: string;
    name: string;
    email: string;
  };
  resolvedBy: {
    id: string;
    name: string;
    email: string;
  } | null;
}

export interface OrderDisputeResponse {
  dispute: OrderDispute | null;
}

export interface CreateOrderDisputePayload {
  title: string;
  description: string;
}

export interface OwnerReviewStatus {
  eligible: boolean;
  reason: string | null;
  order: {
    id: string;
    status: string;
    tool: {
      id: string;
      name: string;
    };
    renter: {
      id: string;
      name: string;
      avatarUrl: string | null;
    };
  };
  existingReview: {
    id: string;
    rating: number;
    comment: string | null;
    createdAt: string;
  } | null;
}

export interface SubmitOwnerReviewPayload {
  renterRating: number;
  renterComment?: string;
}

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

export interface DeliveryProfile {
  id: string;
  name: string;
  email: string;
  phone: string;
  isOnline: boolean;
  vehicleLabel: string;
  coverageKm: number;
  currentLat: number | null;
  currentLng: number | null;
  lastSeenAt: string | null;
  activeJobsCount: number;
  kyc: {
    latestStatus: string;
    approved: boolean;
    rejectionReason: string | null;
    reviewedAt: string | null;
    createdAt: string | null;
  };
}

export interface DeliveryTransitionAction {
  status: string;
  label: string;
  proofRequired: boolean;
  confirmationOtpRequired: boolean;
}

export interface DeliveryWorkspaceJob extends MemberDeliveryJob {
  proofVideoPickupUrl: string | null;
  proofVideoDeliveryUrl: string | null;
  proofVideoReturnUrl: string | null;
  distanceFromAgentKm: number | null;
  canAccept: boolean;
  nextAction: DeliveryTransitionAction | null;
}

export interface DeliveryOverviewResponse {
  profile: DeliveryProfile;
  summary: {
    availableJobs: number;
    assignedJobs: number;
    activeJobs: number;
    completedJobs: number;
    lifetimeEarnings: number;
    thisWeekEarnings: number;
  };
  readiness: {
    canAcceptJobs: boolean;
    blockers: string[];
  };
  currentJob: DeliveryWorkspaceJob | null;
  availableJobs: DeliveryWorkspaceJob[];
  recentCompletions: DeliveryWorkspaceJob[];
}

export interface DeliveryAvailableJobsResponse {
  readiness: {
    canAcceptJobs: boolean;
    isOnline: boolean;
    kycApproved: boolean;
    coverageKm: number;
  };
  items: DeliveryWorkspaceJob[];
}

export interface DeliveryJobDetailResponse {
  profile: DeliveryProfile;
  job: DeliveryWorkspaceJob;
  guidance: {
    proofRequired: boolean;
    confirmationOtpRequired: boolean;
  };
}

export interface DeliveryHistoryResponse {
  summary: {
    completedJobs: number;
    totalEarnings: number;
    averagePayout: number;
  };
  items: DeliveryWorkspaceJob[];
}

export interface DeliveryEarningsResponse {
  summary: {
    lifetimeEarnings: number;
    thisWeekEarnings: number;
    thisMonthEarnings: number;
    completedJobs: number;
    averagePayout: number;
  };
  monthlyTrend: Array<{
    month: string;
    earnings: number;
    jobs: number;
  }>;
  recentPayouts: DeliveryWorkspaceJob[];
}

export interface UpdateDeliveryJobStatusPayload {
  status: "PICKED_UP" | "IN_TRANSIT" | "DELIVERED" | "RETURN_PICKED" | "RETURNED";
  proofVideoUrl?: string;
  confirmationOtp?: string;
  note?: string;
}

export interface UpdateDeliveryProfilePayload {
  isOnline?: boolean;
  vehicleLabel?: string;
  coverageKm?: number;
  currentLat?: number | null;
  currentLng?: number | null;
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
  canCreateNewSubmission: boolean;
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
  payoutAccount: {
    ready: boolean;
    accountHolderName: string | null;
    bankName: string | null;
    accountNumberMasked: string | null;
    ifscCode: string | null;
    updatedAt: string | null;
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
    pricing: ToolPricingConfig;
    pricingMode: PricingMode;
    slotLabel?: string | null;
    priceHourly: number | null;
    priceDaily: number;
    videoUrl: string | null;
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
  resubmit?: boolean;
}

export interface UploadedMemberImage {
  url: string;
  fileName: string;
  mimeType: string;
  size: number;
}

export interface ToolImageSuggestion {
  id: string;
  imageUrl: string;
  previewUrl: string;
  alt: string | null;
  description: string | null;
  source: "UNSPLASH";
  photographerName: string;
  photographerUsername: string;
  photographerProfileUrl: string;
  photoPageUrl: string;
  downloadLocation: string;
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

export async function createRentalOrder(payload: CreateRentalOrderPayload) {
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

export async function getOrderChatMessages(id: string) {
  const { data } = await api.get<OrderChatMessagesResponse>(`/api/orders/${id}/chat`);
  return data;
}

export async function sendOrderChatMessage(id: string, body: string) {
  const { data } = await api.post<OrderChatMessage>(`/api/orders/${id}/chat`, { body });
  return data;
}

export async function getOrderDispute(id: string) {
  const { data } = await api.get<OrderDisputeResponse>(`/api/orders/${id}/dispute`);
  return data;
}

export async function fileOrderDispute(id: string, payload: CreateOrderDisputePayload) {
  const { data } = await api.post<OrderDisputeResponse>(`/api/orders/${id}/dispute`, payload);
  return data;
}

export async function getOwnerReviewStatus(id: string) {
  const { data } = await api.get<OwnerReviewStatus>(`/api/orders/${id}/owner-review`);
  return data;
}

export async function submitOwnerReview(id: string, payload: SubmitOwnerReviewPayload) {
  const { data } = await api.post(`/api/orders/${id}/owner-review`, payload);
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

export async function getDeliveryOverview() {
  const { data } = await api.get<DeliveryOverviewResponse>("/api/member/delivery/overview");
  return data;
}

export async function getAvailableDeliveryJobs() {
  const { data } = await api.get<DeliveryAvailableJobsResponse>("/api/member/delivery/jobs/available");
  return data;
}

export async function getDeliveryJobDetail(id: string) {
  const { data } = await api.get<DeliveryJobDetailResponse>(`/api/member/delivery/jobs/${id}`);
  return data;
}

export async function acceptDeliveryJob(id: string) {
  const { data } = await api.post(`/api/member/delivery/jobs/${id}/accept`);
  return data;
}

export async function updateMyDeliveryJobStatus(
  id: string,
  payload: UpdateDeliveryJobStatusPayload
) {
  const { data } = await api.patch(`/api/member/delivery/jobs/${id}/status`, payload);
  return data;
}

export async function getDeliveryHistory(limit?: number) {
  const { data } = await api.get<DeliveryHistoryResponse>("/api/member/delivery/history", {
    params: limit ? { limit } : {}
  });
  return data;
}

export async function getDeliveryEarnings() {
  const { data } = await api.get<DeliveryEarningsResponse>("/api/member/delivery/earnings");
  return data;
}

export async function getDeliveryProfile() {
  const { data } = await api.get<DeliveryProfile>("/api/member/delivery/profile");
  return data;
}

export async function updateDeliveryProfile(payload: UpdateDeliveryProfilePayload) {
  const { data } = await api.patch<DeliveryProfile>("/api/member/delivery/profile", payload);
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

export async function uploadKycImage(file: File) {
  const formData = new FormData();
  formData.append("file", file);
  const { data } = await api.post<UploadedMemberImage>("/api/member/kyc/upload", formData);
  return data;
}

export async function uploadToolImage(file: File) {
  const formData = new FormData();
  formData.append("file", file);
  const { data } = await api.post<UploadedMemberImage>("/api/member/tool-images/upload", formData);
  return data;
}

export async function uploadToolVideo(file: File) {
  const formData = new FormData();
  formData.append("file", file);
  const { data } = await api.post<UploadedMemberImage>("/api/member/tool-videos/upload", formData);
  return data;
}

export async function getToolImageSuggestion(query: string, categoryName?: string) {
  const { data } = await api.get<{ suggestion: ToolImageSuggestion | null }>(
    "/api/member/tool-image-suggestion",
    {
      params: {
        q: query,
        categoryName: categoryName || undefined
      }
    }
  );
  return data;
}
