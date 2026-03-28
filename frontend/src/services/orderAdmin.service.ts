import api from "./api";

export interface OrderListParams {
  statuses?: string[];
  dateFrom?: string;
  dateTo?: string;
  renterSearch?: string;
  toolSearch?: string;
  page?: number;
  limit?: number;
}

export interface AdminOrderListItem {
  id: string;
  status: string;
  quantity: number;
  toolPrice: number;
  deliveryCharge: number;
  platformFeeRenter: number;
  platformFeeOwner: number;
  securityDeposit: number;
  totalAmount: number;
  startDatetime: string;
  endDatetime: string;
  createdAt: string;
  tool: {
    id: string;
    name: string;
    image: string | null;
  };
  renter: {
    id: string;
    name: string;
  };
  owner: {
    id: string;
    name: string;
  };
  deliveryStatus: string;
}

export interface AdminOrdersResponse {
  items: AdminOrderListItem[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface AdminOrderDetail {
  id: string;
  status: string;
  quantity: number;
  startDatetime: string;
  endDatetime: string;
  actualReturnDatetime: string | null;
  deliveryAddress: string;
  deliveryLat: number;
  deliveryLng: number;
  toolPrice: number;
  deliveryCharge: number;
  platformFeeRenter: number;
  platformFeeOwner: number;
  securityDeposit: number;
  penaltyAmount: number;
  totalAmount: number;
  cancellationReason: string | null;
  createdAt: string;
  updatedAt: string;
  tool: {
    id: string;
    name: string;
    description: string | null;
    city: string;
    images: Array<{
      id: string;
      url: string;
      isPrimary: boolean;
      orderIndex: number;
    }>;
  };
  renter: {
    id: string;
    name: string;
    email: string;
    phone: string;
  };
  owner: {
    id: string;
    name: string;
    email: string;
    phone: string;
  };
  payments: Array<{
    id: string;
    type: string;
    status: string;
    amount: number;
    currency: string;
    initiatedAt: string;
    completedAt: string | null;
    createdAt: string;
    refundedAmount: number;
    refundReason: string | null;
  }>;
  deliveryJob: {
    id: string;
    status: string;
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
    createdAt: string;
    updatedAt: string;
  } | null;
  timeline: Array<{
    label: string;
    at: string;
    type: string;
  }>;
}

export async function getOrders(params: OrderListParams) {
  const { data } = await api.get<AdminOrdersResponse>("/api/orders", {
    params: {
      ...params,
      scope: "all",
      statuses: params.statuses?.join(",")
    }
  });
  return data;
}

export async function getOrderById(id: string) {
  const { data } = await api.get<AdminOrderDetail>(`/api/orders/${id}`);
  return data;
}

export async function resolveDispute(id: string, resolution: "RENTER" | "OWNER", notes: string) {
  const { data } = await api.patch(`/api/admin/orders/${id}/dispute-resolve`, {
    resolution,
    notes
  });
  return data;
}

export async function initiateRefund(paymentId: string, amount: number, reason?: string) {
  const { data } = await api.post("/api/admin/payments/refund", {
    paymentId,
    amount,
    reason
  });
  return data;
}
