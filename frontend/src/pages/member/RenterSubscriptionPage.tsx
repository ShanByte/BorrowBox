import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { BadgeCheck, Loader2, Sparkles, Wallet } from "lucide-react";
import toast from "react-hot-toast";

import {
  WorkspaceHero,
  WorkspaceMetricCard,
  WorkspacePanel
} from "../../components/member/WorkspacePrimitives";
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
      <WorkspaceHero
        kicker="BorrowBox Plus"
        title="Subscription savings for renters."
        description="See whether the annual membership is worth it based on the platform fees you have already paid and the booking volume you are likely to keep generating."
        tone="gold"
        stats={[
          { label: "Annual price", value: formatCurrency(data?.plan.annualPrice ?? 5000), detail: data?.plan.name ?? "BorrowBox Plus" },
          { label: "Projected savings", value: formatCurrency(data?.savings.projectedAnnualSavings ?? 0), detail: "Based on current pattern" },
          { label: "Break-even", value: String(data?.savings.breakEvenBookings ?? "-"), detail: "Bookings to offset plan cost" }
        ]}
      />

      <div className="grid gap-5 md:grid-cols-3">
        <WorkspaceMetricCard title="Annual price" value={formatCurrency(data?.plan.annualPrice ?? 5000)} description="One-time annual payment, with manual renewal until recurring billing exists." icon={Wallet} accent="gold" />
        <WorkspaceMetricCard title="Projected annual savings" value={formatCurrency(data?.savings.projectedAnnualSavings ?? 0)} description="Estimated fee savings if you keep booking at your current pace." icon={Sparkles} accent="success" />
        <WorkspaceMetricCard title="Break-even bookings" value={String(data?.savings.breakEvenBookings ?? "-")} description="How many fee-waived bookings it takes to justify Plus." icon={BadgeCheck} accent="navy" />
      </div>

      <div className="grid gap-6 xl:grid-cols-[1.1fr_0.9fr]">
        <WorkspacePanel
          kicker="Membership"
          title={data?.plan.name ?? "BorrowBox Plus"}
          description={`Waives the renter platform fee of ${data?.plan.renterFeePercentWaived ?? 0}% on eligible bookings.`}
        >
          <div className="rounded-card border border-[#cde6ff] bg-[#eef6ff] p-5 text-sm text-primary">
            This checkout uses a one-time annual payment today. Auto-renew stays off until recurring billing is introduced.
          </div>

          <div className="mt-5 flex flex-wrap items-center gap-3">
            <button
              type="button"
              disabled={checkoutMutation.isPending || !user}
              onClick={() => checkoutMutation.mutate()}
              className="inline-flex items-center gap-2 rounded-xl bg-accent px-5 py-3 text-sm font-semibold text-white transition-all hover:bg-accent-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {checkoutMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Wallet className="h-4 w-4" />}
              {hasActiveSubscription ? "Extend by 1 year" : "Buy BorrowBox Plus"}
            </button>
            <p className="text-sm text-muted">
              {hasActiveSubscription
                ? "Adds another year on top of the current expiry date."
                : "Activates subscriber fee waivers immediately after payment verification."}
            </p>
          </div>
        </WorkspacePanel>

        <div className="space-y-6">
          <WorkspacePanel
            kicker="Status"
            title="Current subscription state"
            description="A quick view of the current membership attached to this renter account."
          >
            {data?.currentSubscription ? (
              <div className="rounded-card bg-slate-50 p-5">
                <p className="text-sm font-semibold text-ink">
                  {data.currentSubscription.planName} is active until {formatDateTime(data.currentSubscription.expiresAt)}.
                </p>
                <p className="mt-3 text-sm text-muted">
                  Auto-renew: {data.currentSubscription.autoRenew ? "Enabled" : "Disabled"}
                </p>
                {!data.currentSubscription.autoRenew ? (
                  <p className="mt-2 text-sm text-muted">
                    Renewals are currently manual, so this plan will not charge again automatically.
                  </p>
                ) : null}
              </div>
            ) : (
              <div className="rounded-card bg-slate-50 p-5 text-sm text-muted">
                No active renter subscription is attached to this account yet.
              </div>
            )}
          </WorkspacePanel>

          <WorkspacePanel
            kicker="Economics"
            title="Booking economics"
            description="The core numbers behind whether Plus makes sense for you."
          >
            <div className="rounded-card bg-slate-50 p-5 text-sm text-muted">
              <p>Lifetime bookings: {data?.savings.lifetimeBookings ?? 0}</p>
              <p className="mt-2">Platform fees already paid: {formatCurrency(data?.savings.platformFeesPaid ?? 0)}</p>
              <p className="mt-2">
                Annual plan value: {formatCurrency(data?.plan.annualPrice ?? 0)} for zero renter fee on eligible orders
              </p>
            </div>
          </WorkspacePanel>
        </div>
      </div>
    </div>
  );
}
