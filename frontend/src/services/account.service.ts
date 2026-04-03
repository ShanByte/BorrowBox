import api from "./api";

export interface AccountProfile {
  id: string;
  name: string;
  email: string;
  phone: string;
  avatarUrl: string | null;
  isEmailVerified: boolean;
  isPhoneVerified: boolean;
  createdAt: string;
  updatedAt: string;
  roles: string[];
}

export interface UpdateAccountProfilePayload {
  name: string;
  email: string;
  phone: string;
  avatarUrl?: string | null;
}

export interface OwnerBankDetails {
  id: string;
  accountHolderName: string;
  bankName: string;
  accountNumber: string;
  accountNumberMasked: string | null;
  ifscCode: string;
  branchName: string | null;
  upiId: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface OwnerBankDetailsResponse {
  ready: boolean;
  details: OwnerBankDetails | null;
}

export interface UpdateOwnerBankDetailsPayload {
  accountHolderName: string;
  bankName: string;
  accountNumber: string;
  ifscCode: string;
  branchName?: string;
  upiId?: string;
}

export async function getMyAccountProfile() {
  const { data } = await api.get<AccountProfile>("/api/account/profile");
  return data;
}

export async function updateMyAccountProfile(payload: UpdateAccountProfilePayload) {
  const { data } = await api.patch<AccountProfile>("/api/account/profile", payload);
  return data;
}

export async function getMyOwnerBankDetails() {
  const { data } = await api.get<OwnerBankDetailsResponse>("/api/account/owner-bank-details");
  return data;
}

export async function updateMyOwnerBankDetails(payload: UpdateOwnerBankDetailsPayload) {
  const { data } = await api.put<OwnerBankDetailsResponse>("/api/account/owner-bank-details", payload);
  return data;
}
