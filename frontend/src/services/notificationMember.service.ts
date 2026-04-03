import api from "./api";

export type MemberNotificationCategory =
  | "KYC"
  | "BOOKING"
  | "PAYMENT"
  | "DELIVERY"
  | "CHAT"
  | "DISPUTE"
  | "SYSTEM";

export interface MemberNotificationItem {
  id: string;
  title: string;
  body: string;
  type: MemberNotificationCategory;
  isRead: boolean;
  createdAt: string;
  readAt: string | null;
  path: string | null;
  metadata: Record<string, unknown> | null;
}

export interface MemberNotificationsResponse {
  items: MemberNotificationItem[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  unreadCount: number;
}

export interface MemberNotificationsQuery {
  type?: MemberNotificationCategory;
  page?: number;
  limit?: number;
}

export async function getMemberNotifications(params: MemberNotificationsQuery) {
  const { data } = await api.get<MemberNotificationsResponse>("/api/member/notifications", {
    params
  });
  return data;
}

export async function markMemberNotificationRead(notificationId: string) {
  const { data } = await api.patch<MemberNotificationItem>(
    `/api/member/notifications/${notificationId}/read`
  );
  return data;
}

export async function markAllMemberNotificationsRead() {
  const { data } = await api.post<{ success: true }>("/api/member/notifications/read-all");
  return data;
}
