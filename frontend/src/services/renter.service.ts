import api from "./api";
import type { PricingMode, RentalOrderPayload, SlotKey } from "../utils/rentalModes";

export interface SavedAddress {
  id: string;
  label: string;
  addressText: string;
  city: string | null;
  pincode: string | null;
  latitude: number;
  longitude: number;
  isDefault: boolean;
  deliveryNotes: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface RenterProfile {
  id: string;
  name: string;
  email: string;
  phone: string;
  avatarUrl: string | null;
  isEmailVerified: boolean;
  isPhoneVerified: boolean;
  createdAt: string;
  roles: string[];
  kyc: {
    id: string;
    status: string;
    createdAt: string;
    rejectionReason: string | null;
  } | null;
  savedAddresses: SavedAddress[];
  recentDeliveryAddresses: Array<{
    id: string;
    addressText: string;
    latitude: number;
    longitude: number;
    createdAt: string;
  }>;
}

export interface SavedAddressesResponse {
  items: SavedAddress[];
}

export interface SavedAddressPayload {
  label: string;
  addressText: string;
  city?: string;
  pincode?: string;
  latitude?: number;
  longitude?: number;
  isDefault?: boolean;
  deliveryNotes?: string;
}

export type RentalOrderPreviewPayload = RentalOrderPayload & {
  toolId: string;
  quantity: number;
  deliveryAddress: string;
  deliveryCity: string;
  deliveryPincode: string;
  deliveryNotes?: string;
  deliveryLat?: number;
  deliveryLng?: number;
};

export interface RentalOrderPreview {
  tool: {
    id: string;
    name: string;
  };
  pricingMode: PricingMode;
  slotKey: SlotKey | null;
  slotLabel: string | null;
  rentalWindow: {
    startDatetime: string;
    endDatetime: string;
  };
  quantity: number;
  kyc: {
    approved: boolean;
    required: boolean;
  };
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
}

export interface RenterSubscriptionSummary {
  plan: {
    name: string;
    annualPrice: number;
    currency: string;
    renterFeePercentWaived: number;
  };
  plans: {
    monthly: {
      key: "monthly";
      name: string;
      billingLabel: string;
      price: number;
      currency: string;
      durationDays: number;
      projectedSavings: number;
      breakEvenBookings: number | null;
    };
    annual: {
      key: "annual";
      name: string;
      billingLabel: string;
      price: number;
      currency: string;
      durationDays: number;
      projectedSavings: number;
      breakEvenBookings: number | null;
    };
  };
  currentSubscription: {
    id: string;
    planName: string;
    price: number;
    currency: string;
    startsAt: string;
    expiresAt: string;
    status: string;
    autoRenew: boolean;
  } | null;
  savings: {
    lifetimeBookings: number;
    platformFeesPaid: number;
    projectedAnnualSavings: number;
    projectedMonthlySavings: number;
    breakEvenBookings: number | null;
    monthlyBreakEvenBookings: number | null;
  };
}

export interface RenterReviewStatus {
  eligible: boolean;
  reason: string | null;
  order: {
    id: string;
    status: string;
    endDatetime: string;
    actualReturnDatetime: string | null;
    tool: {
      id: string;
      name: string;
      image: string | null;
    };
    owner: {
      id: string;
      name: string;
      avatarUrl: string | null;
    };
  };
  existingReview: {
    ownerReview: {
      id: string;
      rating: number;
      comment: string | null;
      createdAt: string;
    } | null;
    toolReview: {
      id: string;
      rating: number;
      comment: string | null;
      createdAt: string;
    } | null;
  } | null;
}

export interface SubmitRenterReviewPayload {
  ownerRating: number;
  ownerComment?: string;
  toolRating: number;
  toolComment?: string;
}

export interface RazorpayCheckoutIntent {
  alreadyPaid: boolean;
  paymentId: string;
  razorpayOrderId: string;
  keyId: string;
  amountPaise: number;
  currency: string;
}

export interface PaymentInitiationResponse extends RazorpayCheckoutIntent {}

export interface SubscriptionPaymentInitiationResponse
  extends Omit<RazorpayCheckoutIntent, "alreadyPaid"> {
  planKey: "monthly" | "annual";
  planName: string;
  price: number;
  durationDays: number;
}

export interface PaymentVerificationPayload {
  razorpayOrderId: string;
  razorpayPaymentId: string;
  razorpaySignature: string;
}

export interface PaymentVerificationResponse {
  paymentId: string;
  paymentStatus: string;
  orderStatus: string | null;
  subscription: {
    id: string;
    planName: string;
    price: number;
    currency: string;
    status: string;
    startsAt: string;
    expiresAt: string;
    autoRenew: boolean;
    action: "activated" | "extended";
  } | null;
}

export interface UpdateRenterProfilePayload {
  name: string;
  avatarUrl?: string;
}

export async function getRenterProfile() {
  const { data } = await api.get<RenterProfile>("/api/member/renter/profile");
  return data;
}

export async function updateRenterProfile(payload: UpdateRenterProfilePayload) {
  const { data } = await api.patch<RenterProfile>("/api/member/renter/profile", payload);
  return data;
}

export async function getSavedAddresses() {
  const { data } = await api.get<SavedAddressesResponse>("/api/member/renter/addresses");
  return data;
}

export async function createSavedAddress(payload: SavedAddressPayload) {
  const { data } = await api.post<SavedAddress>("/api/member/renter/addresses", payload);
  return data;
}

export async function updateSavedAddress(id: string, payload: Partial<SavedAddressPayload>) {
  const { data } = await api.patch<SavedAddress>(`/api/member/renter/addresses/${id}`, payload);
  return data;
}

export async function deleteSavedAddress(id: string) {
  const { data } = await api.delete<{ id: string; deleted: boolean }>(
    `/api/member/renter/addresses/${id}`
  );
  return data;
}

export async function previewRentalOrder(payload: RentalOrderPreviewPayload) {
  const { data } = await api.post<RentalOrderPreview>("/api/orders/preview", payload);
  return data;
}

export async function getRenterSubscriptionSummary() {
  const { data } = await api.get<RenterSubscriptionSummary>("/api/member/renter/subscription");
  return data;
}

export async function getRenterReviewStatus(orderId: string) {
  const { data } = await api.get<RenterReviewStatus>(`/api/member/renter/orders/${orderId}/review`);
  return data;
}

export async function submitRenterReview(orderId: string, payload: SubmitRenterReviewPayload) {
  const { data } = await api.post(`/api/member/renter/orders/${orderId}/review`, payload);
  return data;
}

export async function initiateRenterPayment(orderId: string, renterId: string) {
  const { data } = await api.post<PaymentInitiationResponse>("/api/payments/initiate", {
    orderId,
    renterId
  });
  return data;
}

export async function initiateRenterSubscriptionPayment(
  renterId: string,
  planKey: "monthly" | "annual"
) {
  const { data } = await api.post<SubscriptionPaymentInitiationResponse>(
    "/api/payments/subscription/initiate",
    {
      renterId,
      planKey
    }
  );
  return data;
}

export async function verifyGatewayPayment(payload: PaymentVerificationPayload) {
  const { data } = await api.post<PaymentVerificationResponse>("/api/payments/verify", payload);
  return data;
}
