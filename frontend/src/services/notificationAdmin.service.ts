import api from "./api";

export type NotificationCategory = "KYC" | "BOOKING" | "PAYMENT" | "DELIVERY" | "SYSTEM";

export interface AdminNotificationItem {
  id: string;
  title: string;
  body: string;
  type: NotificationCategory;
  isRead: boolean;
  createdAt: string;
  readAt: string | null;
  path: string | null;
  metadata: Record<string, unknown> | null;
}

export interface AdminNotificationsResponse {
  items: AdminNotificationItem[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  unreadCount: number;
}

export interface AdminNotificationsQuery {
  type?: NotificationCategory;
  page?: number;
  limit?: number;
}

export async function getAdminNotifications(params: AdminNotificationsQuery) {
  const { data } = await api.get<AdminNotificationsResponse>("/api/admin/notifications", {
    params
  });
  return data;
}

export async function markAdminNotificationRead(notificationId: string) {
  const { data } = await api.patch<AdminNotificationItem>(
    `/api/admin/notifications/${notificationId}/read`
  );
  return data;
}

export async function markAllAdminNotificationsRead() {
  const { data } = await api.post<{ success: true }>("/api/admin/notifications/read-all");
  return data;
}
