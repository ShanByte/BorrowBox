import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { BadgeCheck, Loader2, Sparkles, Wallet } from "lucide-react";
import toast from "react-hot-toast";

import {
  getRenterSubscriptionSummary,
  initiateRenterSubscriptionPayment,
  verifyGatewayPayment
} from "../../services/renter.service";
import { useAuthStore } from "../../store/authStore";
import { formatCurrency, formatDateTime } from "../../utils/memberUi";
import { openRazorpayCheckout, RazorpayCheckoutDismissedError } from "../../utils/razorpay";

export function RenterSubscriptionPage() {
  const queryClient = useQueryClient();
  const user = useAuthStore((state) => state.user);
  const subscriptionQuery = useQuery({
    queryKey: ["renter", "subscription", "page"],
    queryFn: getRenterSubscriptionSummary
  });

  const data = subscriptionQuery.data;
  const hasActiveSubscription = Boolean(data?.currentSubscription);

  const checkoutMutation = useMutation({
    mutationFn: async () => {
      if (!user) {
        throw new Error("Please sign in again before starting checkout.");
      }

      const paymentIntent = await initiateRenterSubscriptionPayment(user.id);
      const checkoutResult = await openRazorpayCheckout({
        keyId: paymentIntent.keyId,
        amountPaise: paymentIntent.amountPaise,
        currency: paymentIntent.currency,
        razorpayOrderId: paymentIntent.razorpayOrderId,
        name: "BorrowBox",
        description: `${paymentIntent.planName} annual membership`,
        prefill: {
          name: user.name,
          email: user.email
        }
      });

      return verifyGatewayPayment({
        razorpayOrderId: checkoutResult.razorpayOrderId,
        razorpayPaymentId: checkoutResult.razorpayPaymentId,
        razorpaySignature: checkoutResult.razorpaySignature
      });
    },
    onSuccess: async (result) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["renter", "subscription"] }),
        queryClient.invalidateQueries({ queryKey: ["renter", "order-preview"] })
      ]);

      const expiresAtLabel = result.subscription?.expiresAt
        ? ` until ${formatDateTime(result.subscription.expiresAt)}`
        : "";
      toast.success(
        hasActiveSubscription
          ? `Subscription extended${expiresAtLabel}`
          : `Subscription activated${expiresAtLabel}`
      );
    },
    onError: (error: unknown) => {
      if (error instanceof RazorpayCheckoutDismissedError) {
        toast("Checkout cancelled before payment completed");
        return;
      }

      const axiosError = error as { response?: { data?: { message?: string } } };
      toast.error(
        axiosError.response?.data?.message || (error as Error).message || "Subscription checkout could not be completed"
      );
    }
  });

  return (
    <div className="space-y-6">
      <section className="rounded-[28px] border border-slate-200 bg-white p-6 shadow-sm">
        <p className="text-sm font-semibold uppercase tracking-[0.24em] text-primary">
          BorrowBox Plus
        </p>
        <h2 className="mt-2 text-3xl font-bold text-slate-900">Subscription savings for renters</h2>
        <p className="mt-3 max-w-3xl text-sm leading-6 text-slate-600">
          See whether the annual subscription is worth it based on the platform fees you have already paid.
        </p>
      </section>

      <div className="grid gap-6 xl:grid-cols-[1.1fr_0.9fr]">
        <section className="rounded-[28px] border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h3 className="text-2xl font-semibold text-slate-900">{data?.plan.name ?? "BorrowBox Plus"}</h3>
              <p className="mt-2 text-sm text-slate-600">
                Waives the renter platform fee of {data?.plan.renterFeePercentWaived ?? 0}% on eligible bookings.
              </p>
            </div>
            <Sparkles className="h-6 w-6 text-primary" />
          </div>

          <div className="mt-6 grid gap-4 md:grid-cols-3">
            <div className="rounded-3xl bg-slate-50 p-5">
              <p className="text-sm font-medium text-slate-500">Annual price</p>
              <p className="mt-3 text-3xl font-bold text-slate-900">
                {formatCurrency(data?.plan.annualPrice ?? 5000)}
              </p>
            </div>
            <div className="rounded-3xl bg-slate-50 p-5">
              <p className="text-sm font-medium text-slate-500">Projected annual savings</p>
              <p className="mt-3 text-3xl font-bold text-slate-900">
                {formatCurrency(data?.savings.projectedAnnualSavings ?? 0)}
              </p>
            </div>
            <div className="rounded-3xl bg-slate-50 p-5">
              <p className="text-sm font-medium text-slate-500">Break-even bookings</p>
              <p className="mt-3 text-3xl font-bold text-slate-900">
                {data?.savings.breakEvenBookings ?? "-"}
              </p>
            </div>
          </div>

          <div className="mt-6 rounded-[28px] border border-blue-200 bg-blue-50 p-5 text-sm text-slate-700">
            This checkout uses a one-time annual payment today. Auto-renew stays off until recurring billing is introduced.
          </div>

          <div className="mt-6 flex flex-wrap items-center gap-3">
            <button
              type="button"
              disabled={checkoutMutation.isPending || !user}
              onClick={() => checkoutMutation.mutate()}
              className="inline-flex items-center gap-2 rounded-2xl bg-primary px-4 py-3 text-sm font-medium text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {checkoutMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Wallet className="h-4 w-4" />}
              {hasActiveSubscription ? "Extend by 1 year" : "Buy BorrowBox Plus"}
            </button>
            <p className="text-sm text-slate-500">
              {hasActiveSubscription
                ? "Adds another year on top of the current expiry date."
                : "Activates subscriber fee waivers immediately after payment verification."}
            </p>
          </div>
        </section>

        <section className="space-y-6">
          <article className="rounded-[28px] border border-slate-200 bg-white p-6 shadow-sm">
            <div className="flex items-start gap-3">
              <BadgeCheck className="mt-1 h-5 w-5 text-primary" />
              <div>
                <h3 className="text-xl font-semibold text-slate-900">Current subscription state</h3>
                {data?.currentSubscription ? (
                  <>
                    <p className="mt-3 text-sm text-slate-600">
                      {data.currentSubscription.planName} is active until{" "}
                      {formatDateTime(data.currentSubscription.expiresAt)}.
                    </p>
                    <p className="mt-2 text-sm text-slate-600">
                      Auto-renew: {data.currentSubscription.autoRenew ? "Enabled" : "Disabled"}
                    </p>
                    {!data.currentSubscription.autoRenew && (
                      <p className="mt-2 text-sm text-slate-500">
                        Renewals are currently manual, so this plan will not charge again automatically.
                      </p>
                    )}
                  </>
                ) : (
                  <p className="mt-3 text-sm text-slate-600">
                    No active renter subscription is attached to this account yet.
                  </p>
                )}
              </div>
            </div>
          </article>

          <article className="rounded-[28px] border border-slate-200 bg-white p-6 shadow-sm">
            <div className="flex items-start gap-3">
              <Wallet className="mt-1 h-5 w-5 text-primary" />
              <div>
                <h3 className="text-xl font-semibold text-slate-900">Booking economics</h3>
                <p className="mt-3 text-sm text-slate-600">
                  Lifetime bookings: {data?.savings.lifetimeBookings ?? 0}
                </p>
                <p className="mt-2 text-sm text-slate-600">
                  Platform fees already paid: {formatCurrency(data?.savings.platformFeesPaid ?? 0)}
                </p>
                <p className="mt-2 text-sm text-slate-600">
                  Annual plan value: {formatCurrency(data?.plan.annualPrice ?? 0)} for zero renter fee on eligible orders
                </p>
              </div>
            </div>
          </article>
        </section>
      </div>
    </div>
  );
}
