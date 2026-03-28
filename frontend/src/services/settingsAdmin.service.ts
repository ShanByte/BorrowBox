import api from "./api";

export interface AdminUserRef {
  id: string;
  name: string;
  email: string;
}

export interface SettingMeta<TValue> {
  key: string;
  value: TValue;
  updatedAt: string | null;
  updatedBy: AdminUserRef | null;
}

export interface AdminSettingsResponse {
  settings: {
    platformFeeRenter: SettingMeta<number>;
    platformFeeOwner: SettingMeta<number>;
    kycRequired: SettingMeta<boolean>;
    maintenanceMode: SettingMeta<boolean>;
    deliveryBaseCharge: SettingMeta<number>;
    deliveryBaseDistanceKm: SettingMeta<number>;
    deliveryPerKmRate: SettingMeta<number>;
  };
  admins: Array<{
    id: string;
    name: string;
    email: string;
    lastLogin: string | null;
    isCurrentUser: boolean;
  }>;
}

export interface UpdateAdminSettingsPayload {
  platformFeeRenter?: number;
  platformFeeOwner?: number;
  kycRequired?: boolean;
  maintenanceMode?: boolean;
  deliveryBaseCharge?: number;
  deliveryBaseDistanceKm?: number;
  deliveryPerKmRate?: number;
}

export interface AuditLogsQuery {
  q?: string;
  actorId?: string;
  resourceType?: string;
  action?: string;
  dateFrom?: string;
  dateTo?: string;
  page?: number;
  limit?: number;
}

export interface AuditLogItem {
  id: string;
  actor: AdminUserRef;
  action: string;
  resourceType: string;
  resourceId: string;
  oldValue: unknown;
  newValue: unknown;
  ipAddress: string | null;
  userAgent: string | null;
  createdAt: string;
}

export interface AuditLogsResponse {
  items: AuditLogItem[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export async function getAdminSettings() {
  const { data } = await api.get<AdminSettingsResponse>("/api/admin/settings");
  return data;
}

export async function updateAdminSettings(payload: UpdateAdminSettingsPayload) {
  const { data } = await api.patch<AdminSettingsResponse>("/api/admin/settings", payload);
  return data;
}

export async function addAdminByEmail(email: string) {
  const { data } = await api.post("/api/admin/admins", { email });
  return data;
}

export async function revokeAdminAccess(userId: string) {
  const { data } = await api.delete(`/api/admin/admins/${userId}`);
  return data;
}

export async function getAuditLogs(params: AuditLogsQuery) {
  const { data } = await api.get<AuditLogsResponse>("/api/admin/audit-logs", { params });
  return data;
}
