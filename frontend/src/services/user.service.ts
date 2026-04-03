import api from "./api";

export interface UserListParams {
  q?: string;
  role?: string;
  kycStatus?: string;
  dateFrom?: string;
  dateTo?: string;
  page?: number;
  limit?: number;
}

export interface AdminUserListItem {
  id: string;
  name: string;
  email: string;
  phone: string;
  avatarUrl: string | null;
  roles: string[];
  ownerPayoutReady: boolean;
  kycStatus: string;
  latestKyc: {
    id: string;
    docType: string;
    status: string;
    reviewedAt: string | null;
    rejectionReason: string | null;
    createdAt: string;
  } | null;
  isFrozen: boolean;
  createdAt: string;
}

export interface AdminUserListResponse {
  items: AdminUserListItem[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface AdminKycQueueItem {
  id: string;
  docType: string;
  docNumberMasked: string | null;
  frontUrl: string;
  backUrl: string | null;
  selfieUrl: string | null;
  status: "PENDING" | "APPROVED" | "REJECTED";
  rejectionReason: string | null;
  reviewedAt: string | null;
  reviewedBy: {
    id: string;
    name: string;
    email: string;
  } | null;
  createdAt: string;
  user: {
    id: string;
    name: string;
    email: string;
    phone: string;
    roles: string[];
    registeredAt: string;
  };
}

export interface AdminKycQueueResponse {
  items: AdminKycQueueItem[];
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

export interface AdminUserDetail {
  id: string;
  name: string;
  email: string;
  phone: string;
  avatarUrl: string | null;
  isFrozen: boolean;
  isEmailVerified: boolean;
  isPhoneVerified: boolean;
  createdAt: string;
  updatedAt: string;
  roles: string[];
  stats: {
    toolsOwnedCount: number;
    renterOrdersCount: number;
    ownerOrdersCount: number;
  };
  ownerBankDetails: {
    accountHolderName: string;
    bankName: string;
    accountNumber: string;
    accountNumberMasked: string | null;
    ifscCode: string;
    branchName: string | null;
    upiId: string | null;
    createdAt: string;
    updatedAt: string;
  } | null;
  kycDocuments: Array<{
    id: string;
    docType: string;
    docNumberMasked: string | null;
    frontUrl: string;
    backUrl: string | null;
    selfieUrl: string | null;
    status: string;
    rejectionReason: string | null;
    reviewedAt: string | null;
    reviewedBy: {
      id: string;
      name: string;
    } | null;
    createdAt: string;
  }>;
}

export interface AdminOwnerPayoutItem {
  id: string;
  name: string;
  email: string;
  phone: string;
  avatarUrl: string | null;
  createdAt: string;
  toolsOwnedCount: number;
  completedOrdersCount: number;
  lifetimeNetEarnings: number;
  payoutDetailsReady: boolean;
  payoutDetails: {
    accountHolderName: string;
    bankName: string;
    accountNumberMasked: string | null;
    ifscCode: string;
    branchName: string | null;
    updatedAt: string;
  } | null;
}

export interface AdminOwnerPayoutsResponse {
  items: AdminOwnerPayoutItem[];
  summary: {
    ready: number;
    missing: number;
  };
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export async function getUsers(params: UserListParams) {
  const { data } = await api.get<AdminUserListResponse>("/api/admin/users", { params });
  return data;
}

export async function getUserById(id: string) {
  const { data } = await api.get<AdminUserDetail>(`/api/admin/users/${id}`);
  return data;
}

export async function getAdminKycQueue(params: {
  q?: string;
  status?: "PENDING" | "APPROVED" | "REJECTED";
  page?: number;
  limit?: number;
}) {
  const { data } = await api.get<AdminKycQueueResponse>("/api/admin/kyc", { params });
  return data;
}

export async function getAdminOwnerPayouts(params: {
  q?: string;
  payoutStatus?: "READY" | "MISSING";
  page?: number;
  limit?: number;
}) {
  const { data } = await api.get<AdminOwnerPayoutsResponse>("/api/admin/owner-payouts", {
    params
  });
  return data;
}

export async function approveKyc(kycId: string) {
  const { data } = await api.patch(`/api/admin/kyc/${kycId}/approve`);
  return data;
}

export async function rejectKyc(kycId: string, reason: string) {
  const { data } = await api.patch(`/api/admin/kyc/${kycId}/reject`, { reason });
  return data;
}

export async function freezeUser(userId: string) {
  const { data } = await api.post(`/api/admin/users/${userId}/freeze`);
  return data;
}

export async function unfreezeUser(userId: string) {
  const { data } = await api.post(`/api/admin/users/${userId}/unfreeze`);
  return data;
}
