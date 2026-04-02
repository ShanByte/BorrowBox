import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowRight, CheckCircle2, Loader2, MapPin, Wallet } from "lucide-react";
import toast from "react-hot-toast";
import { Link, useParams } from "react-router-dom";

import { createRentalOrder, getMyKyc, getPublicTool } from "../../services/member.service";
import {
  getRenterProfile,
  initiateRenterPayment,
  previewRentalOrder,
  verifyGatewayPayment
} from "../../services/renter.service";
import { useAuthStore } from "../../store/authStore";
import { formatCurrency, formatDateTime, formatStatusLabel, toIsoFromLocalDateTime } from "../../utils/memberUi";
import { openRazorpayCheckout, RazorpayCheckoutDismissedError } from "../../utils/razorpay";

function buildDefaultStart(): string {
  const value = new Date();
  value.setDate(value.getDate() + 1);
  value.setHours(9, 0, 0, 0);
  return new Date(value.getTime() - value.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
}

function buildDefaultEnd(): string {
  const value = new Date();
  value.setDate(value.getDate() + 2);
  value.setHours(18, 0, 0, 0);
  return new Date(value.getTime() - value.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
}

const steps = [
  { id: 1, label: "Schedule" },
  { id: 2, label: "Delivery" },
  { id: 3, label: "Review" }
] as const;

export function BookToolPage() {
  const { toolId = "" } = useParams();
  const queryClient = useQueryClient();
  const user = useAuthStore((state) => state.user);
  const [step, setStep] = useState<(typeof steps)[number]["id"]>(1);
  const [startDatetime, setStartDatetime] = useState(buildDefaultStart());
  const [endDatetime, setEndDatetime] = useState(buildDefaultEnd());
  const [quantity, setQuantity] = useState("1");
  const [selectedAddressId, setSelectedAddressId] = useState("");
  const [deliveryAddress, setDeliveryAddress] = useState("");
  const [deliveryCity, setDeliveryCity] = useState("");
  const [deliveryPincode, setDeliveryPincode] = useState("");
  const [deliveryNotes, setDeliveryNotes] = useState("");
  const [createdOrderId, setCreatedOrderId] = useState<string | null>(null);
  const [paymentCompleted, setPaymentCompleted] = useState(false);

  const toolQuery = useQuery({
    queryKey: ["renter", "book-tool", toolId],
    queryFn: () => getPublicTool(toolId),
    enabled: Boolean(toolId)
  });

  const profileQuery = useQuery({
    queryKey: ["renter", "profile", "book-tool"],
    queryFn: getRenterProfile
  });

  const kycQuery = useQuery({
    queryKey: ["member", "kyc", "book-tool"],
    queryFn: getMyKyc
  });

  useEffect(() => {
    const defaultAddress = profileQuery.data?.savedAddresses.find((address) => address.isDefault);
    if (!defaultAddress || selectedAddressId) {
      return;
    }

    setSelectedAddressId(defaultAddress.id);
    setDeliveryAddress(defaultAddress.addressText);
    setDeliveryCity(defaultAddress.city ?? "");
    setDeliveryPincode(defaultAddress.pincode ?? "");
    setDeliveryNotes(defaultAddress.deliveryNotes ?? "");
  }, [profileQuery.data, selectedAddressId]);

  const parsedQuantity = Number(quantity);
  const canPreview =
    Boolean(toolId) &&
    Boolean(startDatetime) &&
    Boolean(endDatetime) &&
    Number.isFinite(parsedQuantity) &&
    parsedQuantity > 0 &&
    deliveryAddress.trim().length >= 5 &&
    deliveryCity.trim().length >= 2 &&
    /^\d{6}$/.test(deliveryPincode.trim());

  const previewQuery = useQuery({
    queryKey: [
      "renter",
      "order-preview",
      toolId,
      startDatetime,
      endDatetime,
      quantity,
      deliveryAddress,
      deliveryCity,
      deliveryPincode,
      deliveryNotes
    ],
    queryFn: () =>
      previewRentalOrder({
        toolId,
        startDatetime: toIsoFromLocalDateTime(startDatetime),
        endDatetime: toIsoFromLocalDateTime(endDatetime),
        quantity: parsedQuantity,
        deliveryAddress: deliveryAddress.trim(),
        deliveryCity: deliveryCity.trim(),
        deliveryPincode: deliveryPincode.trim(),
        deliveryNotes: deliveryNotes.trim() || undefined
      }),
    enabled: step === 3 && canPreview,
    retry: false
  });

  const createOrderMutation = useMutation({
    mutationFn: () =>
      createRentalOrder({
        toolId,
        startDatetime: toIsoFromLocalDateTime(startDatetime),
        endDatetime: toIsoFromLocalDateTime(endDatetime),
        quantity: parsedQuantity,
        deliveryAddress: deliveryAddress.trim(),
        deliveryCity: deliveryCity.trim(),
        deliveryPincode: deliveryPincode.trim(),
        deliveryNotes: deliveryNotes.trim() || undefined
      }),
    onSuccess: async (result) => {
      toast.success("Order created successfully");
      setCreatedOrderId(result.id);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["member", "orders"] }),
        queryClient.invalidateQueries({ queryKey: ["renter", "orders"] }),
        queryClient.invalidateQueries({ queryKey: ["renter", "profile"] })
      ]);
    },
    onError: (error: unknown) => {
      const axiosError = error as { response?: { status?: number; data?: { message?: string } } };
      toast.error(axiosError.response?.data?.message || "Could not create the order");

      if (axiosError.response?.status === 403) {
        setStep(2);
      }
    }
  });

  const paymentMutation = useMutation({
    mutationFn: async () => {
      const paymentIntent = await initiateRenterPayment(createdOrderId!, user!.id);

      if (paymentIntent.alreadyPaid) {
        return {
          alreadyPaid: true
        };
      }

      const checkoutResult = await openRazorpayCheckout({
        keyId: paymentIntent.keyId,
        amountPaise: paymentIntent.amountPaise,
        currency: paymentIntent.currency,
        razorpayOrderId: paymentIntent.razorpayOrderId,
        name: "BorrowBox",
        description: `Advance payment for ${toolQuery.data?.name ?? "your booking"}`,
        prefill: {
          name: user?.name,
          email: user?.email
        }
      });

      const verification = await verifyGatewayPayment({
        razorpayOrderId: checkoutResult.razorpayOrderId,
        razorpayPaymentId: checkoutResult.razorpayPaymentId,
        razorpaySignature: checkoutResult.razorpaySignature
      });

      return {
        alreadyPaid: false,
        verification
      };
    },
    onSuccess: async (result) => {
      setPaymentCompleted(true);
      toast.success(result.alreadyPaid ? "This booking is already paid" : "Payment completed successfully");
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["member", "orders"] }),
        queryClient.invalidateQueries({ queryKey: ["renter", "orders"] }),
        createdOrderId
          ? queryClient.invalidateQueries({ queryKey: ["renter", "order", createdOrderId] })
          : Promise.resolve()
      ]);
    },
    onError: (error: unknown) => {
      if (error instanceof RazorpayCheckoutDismissedError) {
        toast("Checkout cancelled before payment completed");
        return;
      }

      const axiosError = error as { response?: { data?: { message?: string } } };
      toast.error(
        axiosError.response?.data?.message || (error as Error).message || "Payment could not be completed right now"
      );
    }
  });

  const selectedAddress = profileQuery.data?.savedAddresses.find((address) => address.id === selectedAddressId);
  const checkoutBlocked =
    kycQuery.data?.requiredForRenting && kycQuery.data.latestStatus !== "APPROVED";

  const stepReady = useMemo(
    () => ({
      1: Boolean(startDatetime) && Boolean(endDatetime) && parsedQuantity > 0,
      2:
        deliveryAddress.trim().length >= 5 &&
        deliveryCity.trim().length >= 2 &&
        /^\d{6}$/.test(deliveryPincode.trim()),
      3: Boolean(previewQuery.data) || previewQuery.isFetching
    }),
    [
      deliveryAddress,
      deliveryCity,
      deliveryPincode,
      endDatetime,
      parsedQuantity,
      previewQuery.data,
      previewQuery.isFetching,
      startDatetime
    ]
  );

  if (!toolQuery.data) {
    return (
      <section className="rounded-[28px] border border-slate-200 bg-white p-8 text-sm text-slate-500 shadow-sm">
        Loading booking flow...
      </section>
    );
  }

  return (
    <div className="space-y-6">
      <section className="rounded-[28px] border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div>
            <p className="text-sm font-semibold uppercase tracking-[0.24em] text-primary">Booking wizard</p>
            <h2 className="mt-2 text-3xl font-bold text-slate-900">Book {toolQuery.data.name}</h2>
            <p className="mt-3 max-w-3xl text-sm leading-6 text-slate-600">
              Move through rental timing, delivery setup, and final review before the order is created.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {steps.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  if (item.id < step || stepReady[item.id - 1 as 1 | 2 | 3]) {
                    setStep(item.id);
                  }
                }}
                className={`rounded-full px-4 py-2 text-sm font-medium transition ${
                  step === item.id
                    ? "bg-primary text-white"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                }`}
              >
                {item.id}. {item.label}
              </button>
            ))}
          </div>
        </div>
      </section>

      <div className="grid gap-6 xl:grid-cols-[1.1fr_0.9fr]">
        <section className="space-y-6">
          {step === 1 && (
            <article className="rounded-[28px] border border-slate-200 bg-white p-6 shadow-sm">
              <h3 className="text-xl font-semibold text-slate-900">Step 1: Choose the rental window</h3>
              <div className="mt-6 grid gap-4 md:grid-cols-2">
                <label className="block">
                  <span className="text-sm font-medium text-slate-700">Start</span>
                  <input
                    type="datetime-local"
                    value={startDatetime}
                    onChange={(event) => setStartDatetime(event.target.value)}
                    className="mt-2 w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-primary"
                  />
                </label>
                <label className="block">
                  <span className="text-sm font-medium text-slate-700">End</span>
                  <input
                    type="datetime-local"
                    value={endDatetime}
                    onChange={(event) => setEndDatetime(event.target.value)}
                    className="mt-2 w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-primary"
                  />
                </label>
                <label className="block md:col-span-2">
                  <span className="text-sm font-medium text-slate-700">Quantity</span>
                  <input
                    type="number"
                    min="1"
                    max="20"
                    value={quantity}
                    onChange={(event) => setQuantity(event.target.value)}
                    className="mt-2 w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-primary"
                  />
                </label>
              </div>

              <button
                type="button"
                disabled={!stepReady[1]}
                onClick={() => setStep(2)}
                className="mt-6 inline-flex items-center gap-2 rounded-2xl bg-primary px-4 py-3 text-sm font-medium text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
              >
                Continue to delivery
                <ArrowRight className="h-4 w-4" />
              </button>
            </article>
          )}

          {step === 2 && (
            <article className="rounded-[28px] border border-slate-200 bg-white p-6 shadow-sm">
              <h3 className="text-xl font-semibold text-slate-900">Step 2: Delivery details</h3>
              <p className="mt-2 text-sm text-slate-600">
                Use a saved address or enter a delivery point manually for this order.
              </p>

              {profileQuery.data?.savedAddresses.length ? (
                <label className="mt-6 block">
                  <span className="text-sm font-medium text-slate-700">Saved address</span>
                  <select
                    value={selectedAddressId}
                    onChange={(event) => {
                      const nextAddress = profileQuery.data.savedAddresses.find(
                        (address) => address.id === event.target.value
                      );
                      setSelectedAddressId(event.target.value);
                      if (nextAddress) {
                        setDeliveryAddress(nextAddress.addressText);
                        setDeliveryCity(nextAddress.city ?? "");
                        setDeliveryPincode(nextAddress.pincode ?? "");
                        setDeliveryNotes(nextAddress.deliveryNotes ?? "");
                      }
                    }}
                    className="mt-2 w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-primary"
                  >
                    <option value="">Select a saved address</option>
                    {profileQuery.data.savedAddresses.map((address) => (
                      <option key={address.id} value={address.id}>
                        {address.label} {address.isDefault ? "(Default)" : ""}
                      </option>
                    ))}
                  </select>
                </label>
              ) : null}

              <div className="mt-6 grid gap-4">
                <label className="block">
                  <span className="text-sm font-medium text-slate-700">Delivery address</span>
                  <textarea
                    rows={3}
                    value={deliveryAddress}
                    onChange={(event) => setDeliveryAddress(event.target.value)}
                    className="mt-2 w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-primary"
                  />
                </label>
                <div className="grid gap-4 md:grid-cols-2">
                  <label className="block">
                    <span className="text-sm font-medium text-slate-700">City</span>
                    <input
                      value={deliveryCity}
                      onChange={(event) => setDeliveryCity(event.target.value)}
                      className="mt-2 w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-primary"
                    />
                  </label>
                  <label className="block">
                    <span className="text-sm font-medium text-slate-700">Pincode</span>
                    <input
                      inputMode="numeric"
                      maxLength={6}
                      value={deliveryPincode}
                      onChange={(event) =>
                        setDeliveryPincode(event.target.value.replace(/\D/g, "").slice(0, 6))
                      }
                      className="mt-2 w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-primary"
                    />
                  </label>
                </div>
                <label className="block">
                  <span className="text-sm font-medium text-slate-700">Delivery notes</span>
                  <textarea
                    rows={2}
                    value={deliveryNotes}
                    onChange={(event) => setDeliveryNotes(event.target.value)}
                    placeholder="Landmark, gate number, floor, or anything helpful for delivery."
                    className="mt-2 w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-primary"
                  />
                </label>
                <div className="rounded-2xl border border-blue-100 bg-blue-50 p-4 text-sm text-slate-700">
                  BorrowBox now estimates distance from your address, city, and pincode. You do not
                  need to enter map coordinates manually.
                </div>
              </div>

              <div className="mt-6 flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="rounded-2xl border border-slate-200 px-4 py-3 text-sm font-medium text-slate-700 transition hover:border-primary hover:text-primary"
                >
                  Back
                </button>
                <button
                  type="button"
                  disabled={!stepReady[2]}
                  onClick={() => setStep(3)}
                  className="inline-flex items-center gap-2 rounded-2xl bg-primary px-4 py-3 text-sm font-medium text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  Continue to review
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            </article>
          )}

          {step === 3 && (
            <article className="rounded-[28px] border border-slate-200 bg-white p-6 shadow-sm">
              <h3 className="text-xl font-semibold text-slate-900">Step 3: Review and create order</h3>
              <p className="mt-2 text-sm text-slate-600">
                This server-side preview uses the same pricing logic as real order creation.
              </p>

              {checkoutBlocked && (
                <div className="mt-5 rounded-[28px] border border-amber-200 bg-amber-50 p-5 text-sm text-amber-900">
                  KYC status is {formatStatusLabel(kycQuery.data?.latestStatus ?? "NOT_SUBMITTED")}. This platform requires approved KYC before checkout.
                  <div className="mt-3">
                    <Link to="/app/kyc" className="font-semibold text-amber-900 underline">
                      Open KYC page
                    </Link>
                  </div>
                </div>
              )}

              {previewQuery.isFetching ? (
                <div className="mt-6 inline-flex items-center gap-2 rounded-2xl bg-slate-50 px-4 py-3 text-sm text-slate-600">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Calculating live price breakdown...
                </div>
              ) : previewQuery.data ? (
                <div className="mt-6 space-y-5">
                  <div className="rounded-3xl bg-slate-50 p-5">
                    <div className="flex flex-wrap items-start justify-between gap-4">
                      <div>
                        <p className="text-sm font-medium text-slate-500">Rental window</p>
                        <p className="mt-2 text-slate-900">
                          {formatDateTime(previewQuery.data.rentalWindow.startDatetime)} to{" "}
                          {formatDateTime(previewQuery.data.rentalWindow.endDatetime)}
                        </p>
                      </div>
                      <div className="text-right text-sm text-slate-600">
                        <p>{previewQuery.data.priceBreakdown.rentalDays} day(s)</p>
                        <p className="mt-1">{previewQuery.data.quantity} item(s)</p>
                      </div>
                    </div>
                  </div>

                  <div className="rounded-3xl bg-slate-50 p-5">
                    <div className="flex items-start gap-3">
                      <MapPin className="mt-1 h-5 w-5 text-primary" />
                      <div>
                        <p className="font-medium text-slate-900">Delivery address</p>
                        <p className="mt-2 text-sm leading-6 text-slate-600">{deliveryAddress}</p>
                        <p className="mt-2 text-sm text-slate-500">
                          {deliveryCity.trim()}, {deliveryPincode.trim()}
                        </p>
                        {deliveryNotes.trim() && (
                          <p className="mt-2 text-sm text-slate-500">Notes: {deliveryNotes.trim()}</p>
                        )}
                        {selectedAddress && (
                          <p className="mt-2 text-xs uppercase tracking-[0.18em] text-slate-400">
                            Using saved address: {selectedAddress.label}
                          </p>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="rounded-3xl bg-slate-950 p-5 text-white">
                    <div className="space-y-3 text-sm">
                      <div className="flex items-center justify-between gap-3">
                        <span>Tool price</span>
                        <span>{formatCurrency(previewQuery.data.priceBreakdown.toolPrice)}</span>
                      </div>
                      <div className="flex items-center justify-between gap-3">
                        <span>Delivery charge</span>
                        <span>{formatCurrency(previewQuery.data.priceBreakdown.deliveryCharge)}</span>
                      </div>
                      <div className="flex items-center justify-between gap-3">
                        <span>Platform fee</span>
                        <span>{formatCurrency(previewQuery.data.priceBreakdown.platformFeeRenter)}</span>
                      </div>
                      <div className="flex items-center justify-between gap-3">
                        <span>Security deposit</span>
                        <span>{formatCurrency(previewQuery.data.priceBreakdown.securityDeposit)}</span>
                      </div>
                      <div className="flex items-center justify-between gap-3 border-t border-white/15 pt-3 font-semibold">
                        <span>Total amount</span>
                        <span>{formatCurrency(previewQuery.data.priceBreakdown.totalAmount)}</span>
                      </div>
                    </div>
                  </div>
                </div>
              ) : previewQuery.error ? (
                <div className="mt-6 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-900">
                  {(previewQuery.error as { response?: { data?: { message?: string } } }).response?.data?.message ??
                    "The booking preview could not be calculated."}
                </div>
              ) : null}

              <div className="mt-6 flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() => setStep(2)}
                  className="rounded-2xl border border-slate-200 px-4 py-3 text-sm font-medium text-slate-700 transition hover:border-primary hover:text-primary"
                >
                  Back
                </button>
                <button
                  type="button"
                  disabled={
                    createOrderMutation.isPending ||
                    !previewQuery.data ||
                    checkoutBlocked
                  }
                  onClick={() => createOrderMutation.mutate()}
                  className="inline-flex items-center gap-2 rounded-2xl bg-primary px-4 py-3 text-sm font-medium text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {createOrderMutation.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
                  Create order
                </button>
              </div>
            </article>
          )}
        </section>

        <section className="space-y-6">
          <article className="rounded-[28px] border border-slate-200 bg-white p-6 shadow-sm">
            <h3 className="text-xl font-semibold text-slate-900">{toolQuery.data.name}</h3>
            <p className="mt-2 text-sm text-slate-600">
              {toolQuery.data.description || "This tool is ready to rent from the BorrowBox marketplace."}
            </p>
            <div className="mt-5 space-y-3 text-sm text-slate-600">
              <div className="flex items-center justify-between gap-3">
                <span>Daily rate</span>
                <span>{formatCurrency(toolQuery.data.priceDaily)}</span>
              </div>
              <div className="flex items-center justify-between gap-3">
                <span>Security deposit</span>
                <span>{formatCurrency(toolQuery.data.securityDeposit)}</span>
              </div>
              <div className="flex items-center justify-between gap-3">
                <span>Owner</span>
                <span>{toolQuery.data.owner.name}</span>
              </div>
            </div>
          </article>

          {createdOrderId ? (
            <article className="rounded-[28px] border border-emerald-200 bg-emerald-50 p-6 shadow-sm">
              <div className="flex items-start gap-3">
                <CheckCircle2 className="mt-1 h-5 w-5 text-emerald-700" />
                <div>
                  <h3 className="text-xl font-semibold text-emerald-900">Order created</h3>
                  <p className="mt-2 text-sm text-emerald-900">
                    Your booking is saved with order id <span className="font-semibold">{createdOrderId}</span>.
                  </p>
                </div>
              </div>

              <div className="mt-5 flex flex-wrap gap-3">
                <Link
                  to={`/my-orders/${createdOrderId}`}
                  className="rounded-2xl bg-emerald-700 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-emerald-800"
                >
                  Open order detail
                </Link>
                {!paymentCompleted && (
                  <button
                    type="button"
                    disabled={paymentMutation.isPending}
                    onClick={() => paymentMutation.mutate()}
                    className="inline-flex items-center gap-2 rounded-2xl border border-emerald-200 bg-white px-4 py-2.5 text-sm font-medium text-emerald-900 transition hover:border-emerald-300"
                  >
                    {paymentMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Wallet className="h-4 w-4" />}
                    Pay now
                  </button>
                )}
              </div>

              {paymentCompleted && (
                <div className="mt-5 rounded-2xl border border-emerald-200 bg-white p-4 text-sm text-slate-700">
                  <p className="font-medium text-slate-900">Advance payment captured</p>
                  <p className="mt-2">
                    Your booking is paid and ready for the owner confirmation and delivery flow.
                  </p>
                </div>
              )}
            </article>
          ) : (
            <article className="rounded-[28px] border border-slate-200 bg-white p-6 shadow-sm">
              <p className="text-sm font-medium text-slate-700">Checkout readiness</p>
              <p className="mt-2 text-sm leading-6 text-slate-600">
                {checkoutBlocked
                  ? "Complete KYC before the final order submission step."
                  : "Once you reach the review step, BorrowBox will calculate the final total and create the order."}
              </p>
            </article>
          )}
        </section>
      </div>
    </div>
  );
}
