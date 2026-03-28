import api from "./api";

export interface AdminSubscriptionsQuery {
  filter?: "all" | "active" | "expired" | "expiringSoon";
  q?: string;
  page?: number;
  limit?: number;
}

export interface AdminSubscriptionItem {
  id: string;
  user: {
    id: string;
    name: string;
    email: string;
  };
  planName: string;
  price: number;
  currency: string;
  startsAt: string;
  expiresAt: string;
  status: string;
  autoRenew: boolean;
  daysUntilExpiry: number;
}

export interface AdminSubscriptionsResponse {
  summary: {
    activeSubscribers: number;
    expiredThisMonth: number;
    totalRevenue: number;
    expiringSoonCount: number;
  };
  warningItems: Array<{
    id: string;
    user: {
      id: string;
      name: string;
      email: string;
    };
    expiresAt: string;
  }>;
  items: AdminSubscriptionItem[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export async function getAdminSubscriptions(params: AdminSubscriptionsQuery) {
  const { data } = await api.get<AdminSubscriptionsResponse>("/api/admin/subscriptions", {
    params
  });
  return data;
}

export async function toggleSubscriptionAutoRenew(subscriptionId: string, autoRenew: boolean) {
  const { data } = await api.patch(`/api/admin/subscriptions/${subscriptionId}/auto-renew`, {
    autoRenew
  });
  return data;
}

export async function revokeSubscription(subscriptionId: string) {
  const { data } = await api.post(`/api/admin/subscriptions/${subscriptionId}/revoke`);
  return data;
}

export async function extendSubscription(subscriptionId: string, days = 30) {
  const { data } = await api.post(`/api/admin/subscriptions/${subscriptionId}/extend`, {
    days
  });
  return data;
}
