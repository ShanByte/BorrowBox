import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Loader2, ShieldCheck, Wallet, X } from "lucide-react";
import toast from "react-hot-toast";
import { Link, useParams } from "react-router-dom";

import { OrderChatPanel } from "../../components/member/OrderChatPanel";
import { OrderDisputePanel } from "../../components/member/OrderDisputePanel";
import { useOrderRoom } from "../../hooks/useOrderRoom";
import { cancelMemberOrder, getMemberOrder } from "../../services/member.service";
import { getAppSocket } from "../../services/socket";
import {
  getRenterReviewStatus,
  initiateRenterPayment,
  verifyGatewayPayment
} from "../../services/renter.service";
import { useAuthStore } from "../../store/authStore";
import {
  formatCurrency,
  formatDateTime,
  formatStatusLabel,
  getCountdownLabel
} from "../../utils/memberUi";
import { openRazorpayCheckout, RazorpayCheckoutDismissedError } from "../../utils/razorpay";

function CancelOrderDialog({
  onClose,
  onConfirm,
  isPending
}: {
  onClose: () => void;
  onConfirm: (reason: string) => void;
  isPending: boolean;
}) {
  const [reason, setReason] = useState("");

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 px-4 py-6">
      <div className="w-full max-w-lg rounded-[32px] bg-white p-6 shadow-2xl">
        <div className="flex items-center justify-between gap-4">
          <div>
            <p className="text-sm font-semibold uppercase tracking-[0.24em] text-primary">
              Cancel order
            </p>
            <h2 className="mt-2 text-2xl font-semibold text-slate-900">Why are you cancelling?</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full p-2 text-slate-500 transition hover:bg-slate-100 hover:text-slate-900"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <textarea
          rows={5}
          value={reason}
          onChange={(event) => setReason(event.target.value)}
          placeholder="Example: I need a different date, the address changed, or I no longer need the rental."
          className="mt-6 w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-primary"
        />

        <div className="mt-6 flex justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            className="rounded-2xl border border-slate-200 px-4 py-2.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
          >
            Keep order
          </button>
          <button
            type="button"
            disabled={reason.trim().length < 5 || isPending}
            onClick={() => onConfirm(reason.trim())}
            className="inline-flex items-center gap-2 rounded-2xl bg-red-600 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isPending && <Loader2 className="h-4 w-4 animate-spin" />}
            Cancel order
          </button>
        </div>
      </div>
    </div>
  );
}

export function RenterOrderDetailPage() {
  const { id = "" } = useParams();
  const queryClient = useQueryClient();
  const user = useAuthStore((state) => state.user);
  const [showCancelDialog, setShowCancelDialog] = useState(false);

  const orderQuery = useQuery({
    queryKey: ["renter", "order", id],
    queryFn: () => getMemberOrder(id),
    enabled: Boolean(id)
  });

  const reviewStatusQuery = useQuery({
    queryKey: ["renter", "order", id, "review-status"],
    queryFn: () => getRenterReviewStatus(id),
    enabled: Boolean(id) && orderQuery.data?.status === "COMPLETED"
  });

  const cancelMutation = useMutation({
    mutationFn: (reason: string) => cancelMemberOrder(id, reason),
    onSuccess: async () => {
      toast.success("Order cancelled");
      setShowCancelDialog(false);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["member", "orders"] }),
        queryClient.invalidateQueries({ queryKey: ["renter", "order", id] })
      ]);
    },
    onError: (error: unknown) => {
      const axiosError = error as { response?: { data?: { message?: string } } };
      toast.error(axiosError.response?.data?.message || "Could not cancel the order");
    }
  });

  const paymentMutation = useMutation({
    mutationFn: async () => {
      const paymentIntent = await initiateRenterPayment(id, user!.id);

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
        description: `Advance payment for ${orderQuery.data?.tool.name ?? "your booking"}`,
        prefill: {
          name: user?.name,
          email: user?.email
        }
      });

      await verifyGatewayPayment({
        razorpayOrderId: checkoutResult.razorpayOrderId,
        razorpayPaymentId: checkoutResult.razorpayPaymentId,
        razorpaySignature: checkoutResult.razorpaySignature
      });

      return {
        alreadyPaid: false
      };
    },
    onSuccess: async (result) => {
      toast.success(result.alreadyPaid ? "This order is already paid" : "Payment completed successfully");
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["member", "orders"] }),
        queryClient.invalidateQueries({ queryKey: ["renter", "order", id] }),
        queryClient.invalidateQueries({ queryKey: ["member", "order", id] })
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

  const order = orderQuery.data;
  useOrderRoom(order?.id);

  useEffect(() => {
    if (!id) {
      return;
    }

    const socket = getAppSocket();
    const handleRealtimeUpdate = (payload: { orderId?: string }) => {
      if (payload.orderId !== id) {
        return;
      }

      void Promise.all([
        queryClient.invalidateQueries({ queryKey: ["member", "orders"] }),
        queryClient.invalidateQueries({ queryKey: ["renter", "order", id] }),
        queryClient.invalidateQueries({ queryKey: ["member", "order", id] }),
        queryClient.invalidateQueries({ queryKey: ["member", "order", id, "dispute"] }),
        queryClient.invalidateQueries({ queryKey: ["renter", "order", id, "review-status"] })
      ]);
    };

    socket.on("delivery:update", handleRealtimeUpdate);
    socket.on("dispute:update", handleRealtimeUpdate);

    return () => {
      socket.off("delivery:update", handleRealtimeUpdate);
      socket.off("dispute:update", handleRealtimeUpdate);
    };
  }, [id, queryClient]);

  const hasAdvancePayment = order?.payments.some(
    (payment) => payment.type === "ADVANCE" && ["SUCCESS", "REFUNDED"].includes(payment.status)
  );

  if (!order) {
    return (
      <section className="rounded-[28px] border border-slate-200 bg-white p-8 text-sm text-slate-500 shadow-sm">
        Loading renter order detail...
      </section>
    );
  }

  return (
    <div className="space-y-6">
      <section className="rounded-[28px] border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div>
            <p className="text-sm font-semibold uppercase tracking-[0.24em] text-primary">
              Booking detail
            </p>
            <h2 className="mt-2 text-3xl font-bold text-slate-900">{order.tool.name}</h2>
            <p className="mt-3 max-w-3xl text-sm leading-6 text-slate-600">
              Follow approval, delivery progress, payment readiness, and return timing for this rental.
            </p>
          </div>

          <div className="flex flex-wrap gap-3">
            {["PENDING", "CONFIRMED"].includes(order.status) && (
              <button
                type="button"
                onClick={() => setShowCancelDialog(true)}
                className="rounded-2xl border border-red-200 px-4 py-2.5 text-sm font-medium text-red-600 transition hover:bg-red-50"
              >
                Cancel order
              </button>
            )}
            {order.status === "COMPLETED" && reviewStatusQuery.data?.eligible && (
              <Link
                to={`/review/${order.id}`}
                className="rounded-2xl bg-primary px-4 py-2.5 text-sm font-medium text-white transition hover:bg-blue-700"
              >
                Leave a review
              </Link>
            )}
          </div>
        </div>

        <div className="mt-6 flex flex-wrap gap-3">
          <span className="rounded-full bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-700">
            {formatStatusLabel(order.status)}
          </span>
          <span className="rounded-full bg-blue-100 px-3 py-1.5 text-xs font-semibold text-primary">
            Delivery {formatStatusLabel(order.deliveryJob?.status ?? "UNASSIGNED")}
          </span>
          <span className="rounded-full bg-emerald-100 px-3 py-1.5 text-xs font-semibold text-emerald-700">
            {getCountdownLabel(order.endDatetime)}
          </span>
        </div>
      </section>

      <div className="grid gap-6 xl:grid-cols-[1.1fr_0.9fr]">
        <section className="space-y-6">
          <article className="rounded-[28px] border border-slate-200 bg-white p-6 shadow-sm">
            <h3 className="text-xl font-semibold text-slate-900">Rental summary</h3>
            <dl className="mt-5 grid gap-4 md:grid-cols-2 text-sm text-slate-600">
              <div className="rounded-2xl bg-slate-50 p-4">
                <dt className="font-medium text-slate-500">Owner</dt>
                <dd className="mt-2 text-slate-900">
                  {order.owner.name} - {order.owner.email}
                </dd>
              </div>
              <div className="rounded-2xl bg-slate-50 p-4">
                <dt className="font-medium text-slate-500">Rental window</dt>
                <dd className="mt-2 text-slate-900">
                  {formatDateTime(order.startDatetime)} to {formatDateTime(order.endDatetime)}
                </dd>
              </div>
              <div className="rounded-2xl bg-slate-50 p-4 md:col-span-2">
                <dt className="font-medium text-slate-500">Delivery address</dt>
                <dd className="mt-2 text-slate-900">{order.deliveryAddress}</dd>
              </div>
            </dl>
          </article>

          <article className="rounded-[28px] border border-slate-200 bg-white p-6 shadow-sm">
            <h3 className="text-xl font-semibold text-slate-900">Delivery tracking</h3>
            <div className="mt-5 space-y-3">
              {order.deliveryJob ? (
                <>
                  <div className="rounded-2xl bg-slate-50 p-4 text-sm text-slate-600">
                    <p className="font-medium text-slate-900">
                      Current stage: {formatStatusLabel(order.deliveryJob.status)}
                    </p>
                    <p className="mt-2">Pickup: {order.deliveryJob.pickupAddress}</p>
                    <p className="mt-1">Drop: {order.deliveryJob.dropoffAddress}</p>
                    <p className="mt-1">Distance: {order.deliveryJob.distanceKm.toFixed(1)} km</p>
                  </div>
                  {order.deliveryJob.deliveryConfirmationCode && (
                    <div className="rounded-2xl border border-blue-200 bg-blue-50 p-4 text-sm text-slate-700">
                      <p className="font-medium text-slate-900">Share this OTP with the delivery agent at handoff</p>
                      <p className="mt-3 text-2xl font-bold tracking-[0.32em] text-primary">
                        {order.deliveryJob.deliveryConfirmationCode}
                      </p>
                      {order.deliveryJob.handoffOtpExpiresAt && (
                        <p className="mt-2 text-slate-500">
                          Expires {formatDateTime(order.deliveryJob.handoffOtpExpiresAt)}
                        </p>
                      )}
                    </div>
                  )}
                  {order.deliveryJob.deliveredAt && (
                    <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">
                      Delivered at {formatDateTime(order.deliveryJob.deliveredAt)}
                    </div>
                  )}
                </>
              ) : (
                <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-4 text-sm text-slate-500">
                  Delivery assignment will appear here after the owner confirms this booking.
                </div>
              )}
            </div>
          </article>

          <article className="rounded-[28px] border border-slate-200 bg-white p-6 shadow-sm">
            <h3 className="text-xl font-semibold text-slate-900">Order timeline</h3>
            <div className="mt-5 space-y-3">
              {order.timeline.map((event) => (
                <div
                  key={`${event.type}-${event.at}`}
                  className="flex flex-col rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div>
                    <p className="text-sm font-medium text-slate-900">{event.label}</p>
                    <p className="mt-1 text-xs uppercase tracking-[0.18em] text-slate-400">
                      {formatStatusLabel(event.type)}
                    </p>
                  </div>
                  <p className="mt-2 text-sm text-slate-500 sm:mt-0">{formatDateTime(event.at)}</p>
                </div>
              ))}
            </div>
          </article>
        </section>

        <section className="space-y-6">
          <article className="rounded-[28px] border border-slate-200 bg-white p-6 shadow-sm">
            <h3 className="text-xl font-semibold text-slate-900">Payment readiness</h3>
            <div className="mt-5 rounded-3xl bg-slate-50 p-5">
              <div className="space-y-3 text-sm text-slate-600">
                <div className="flex items-center justify-between gap-3">
                  <span>Tool price</span>
                  <span>{formatCurrency(order.toolPrice)}</span>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <span>Delivery charge</span>
                  <span>{formatCurrency(order.deliveryCharge)}</span>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <span>Platform fee</span>
                  <span>{formatCurrency(order.platformFeeRenter)}</span>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <span>Security deposit</span>
                  <span>{formatCurrency(order.securityDeposit)}</span>
                </div>
                <div className="flex items-center justify-between gap-3 border-t border-slate-200 pt-3 font-semibold text-slate-900">
                  <span>Total amount</span>
                  <span>{formatCurrency(order.totalAmount)}</span>
                </div>
              </div>
            </div>

            {!hasAdvancePayment && ["PENDING", "CONFIRMED"].includes(order.status) && user && (
              <button
                type="button"
                onClick={() => paymentMutation.mutate()}
                disabled={paymentMutation.isPending}
                className="mt-5 inline-flex items-center gap-2 rounded-2xl bg-primary px-4 py-3 text-sm font-medium text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {paymentMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Wallet className="h-4 w-4" />}
                Pay now
              </button>
            )}

            {hasAdvancePayment && (
              <div className="mt-5 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">
                Advance payment is already registered for this booking.
              </div>
            )}
          </article>

          <article className="rounded-[28px] border border-slate-200 bg-white p-6 shadow-sm">
            <div className="flex items-start gap-3">
              <ShieldCheck className="mt-1 h-5 w-5 text-primary" />
              <div>
                <h3 className="text-xl font-semibold text-slate-900">Review readiness</h3>
                <p className="mt-2 text-sm leading-6 text-slate-600">
                  Reviews unlock once the rental is completed. You can rate both the owner and the tool from the renter flow.
                </p>
              </div>
            </div>

            {reviewStatusQuery.data?.eligible && (
              <Link
                to={`/review/${order.id}`}
                className="mt-5 inline-flex items-center gap-2 rounded-2xl border border-slate-200 px-4 py-2.5 text-sm font-medium text-slate-700 transition hover:border-primary hover:text-primary"
              >
                Open review form
              </Link>
            )}

            {reviewStatusQuery.data?.reason && (
              <div className="mt-5 rounded-2xl bg-slate-50 p-4 text-sm text-slate-600">
                {reviewStatusQuery.data.reason}
              </div>
            )}
          </article>
        </section>
      </div>

      <div className="grid gap-6 xl:grid-cols-[1.1fr_0.9fr]">
        <OrderChatPanel orderId={order.id} currentUserId={user!.id} />
        <OrderDisputePanel orderId={order.id} currentUserId={user!.id} />
      </div>

      {showCancelDialog && (
        <CancelOrderDialog
          onClose={() => setShowCancelDialog(false)}
          onConfirm={(reason) => cancelMutation.mutate(reason)}
          isPending={cancelMutation.isPending}
        />
      )}
    </div>
  );
}
