import api from "./api";

export interface AdminPaymentsQuery {
  status?: string;
  type?: string;
  dateFrom?: string;
  dateTo?: string;
  userId?: string;
  userSearch?: string;
  page?: number;
  limit?: number;
  sort?: "createdAt:desc" | "createdAt:asc" | "amount:desc" | "amount:asc";
}

export interface AdminPaymentItem {
  id: string;
  orderId: string | null;
  userId: string;
  userName: string;
  userEmail: string;
  amount: number;
  currency: string;
  type: string;
  status: string;
  razorpayOrderId: string | null;
  createdAt: string;
  initiatedAt: string;
  completedAt: string | null;
  refundedAmount: number;
  refundReason: string | null;
}

export interface AdminPaymentsSummary {
  totalCollected: number;
  totalRefunded: number;
  platformNet: number;
  failedPayments: number;
}

export interface AdminPaymentsResponse {
  items: AdminPaymentItem[];
  summary: AdminPaymentsSummary;
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export async function getAdminPayments(params: AdminPaymentsQuery) {
  const { data } = await api.get<AdminPaymentsResponse>("/api/admin/payments", { params });
  return data;
}

export async function refundAdminPayment(paymentId: string, amount: number, reason: string) {
  const { data } = await api.post("/api/admin/payments/refund", {
    paymentId,
    amount,
    reason
  });
  return data;
}
