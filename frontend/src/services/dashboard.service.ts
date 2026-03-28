import api from "./api";

export interface DashboardMetricTrends {
  totalUsers: number;
  activeRentals: number;
  todayRevenue: number;
  pendingKyc: number;
}

export interface DashboardMetrics {
  totalUsers: number;
  activeRentals: number;
  todayRevenue: number;
  pendingKyc: number;
  trends?: Partial<DashboardMetricTrends>;
}

export interface DailyRentalPoint {
  date: string;
  count: number;
}

export interface WeeklyRevenuePoint {
  week: string;
  amount: number;
}

export interface SubscriptionSplit {
  subscribers: number;
  free: number;
}

export interface DashboardOrder {
  id: string;
  tool: string;
  renter: string;
  amount: number;
  status: string;
  createdAt: string;
}

export interface DashboardTransaction {
  id: string;
  userName: string;
  amount: number;
  type: string;
  status: string;
  createdAt: string;
  completedAt: string | null;
}

interface DashboardTransactionsResponse {
  items: DashboardTransaction[];
}

export async function getMetrics(): Promise<DashboardMetrics> {
  const { data } = await api.get<DashboardMetrics>("/api/admin/dashboard/metrics");
  return data;
}

export async function getDailyRentals(days = 30): Promise<DailyRentalPoint[]> {
  const { data } = await api.get<DailyRentalPoint[]>("/api/admin/dashboard/rentals", {
    params: { days }
  });
  return data;
}

export async function getWeeklyRevenue(weeks = 12): Promise<WeeklyRevenuePoint[]> {
  const { data } = await api.get<WeeklyRevenuePoint[]>("/api/admin/dashboard/revenue", {
    params: { weeks }
  });
  return data;
}

export async function getSubscriptionSplit(): Promise<SubscriptionSplit> {
  const { data } = await api.get<SubscriptionSplit>("/api/admin/dashboard/subscription-split");
  return data;
}

export async function getRecentOrders(limit = 10): Promise<DashboardOrder[]> {
  const { data } = await api.get<DashboardOrder[]>("/api/admin/orders", {
    params: {
      limit,
      sort: "createdAt:desc"
    }
  });
  return data;
}

export async function getRecentTransactions(limit = 5): Promise<DashboardTransaction[]> {
  const { data } = await api.get<DashboardTransactionsResponse>("/api/admin/payments", {
    params: {
      limit,
      sort: "createdAt:desc"
    }
  });
  return data.items;
}
