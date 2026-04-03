import { useMemo, useState } from "react";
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

type SubscriptionPlanKey = "monthly" | "annual";

const fallbackPlans = {
  monthly: {
    key: "monthly" as const,
    name: "BorrowBox Plus Monthly",
    billingLabel: "Monthly Plan",
    price: 500,
    currency: "INR",
    durationDays: 30,
    projectedSavings: 0,
    breakEvenBookings: null as number | null
  },
  annual: {
    key: "annual" as const,
    name: "BorrowBox Plus Annual",
    billingLabel: "Annual Plan",
    price: 5000,
    currency: "INR",
    durationDays: 365,
    projectedSavings: 0,
    breakEvenBookings: null as number | null
  }
};

export function RenterSubscriptionPage() {
  const queryClient = useQueryClient();
  const user = useAuthStore((state) => state.user);
  const [selectedPlanKey, setSelectedPlanKey] = useState<SubscriptionPlanKey>("monthly");

  const subscriptionQuery = useQuery({
    queryKey: ["renter", "subscription", "page"],
    queryFn: getRenterSubscriptionSummary
  });

  const data = subscriptionQuery.data;
  const hasActiveSubscription = Boolean(data?.currentSubscription);
  const plans = data?.plans ?? fallbackPlans;
  const selectedPlan = plans[selectedPlanKey];
  const annualPlan = plans.annual;
  const monthlyPlan = plans.monthly;

  const currentPlanSummary = useMemo(() => {
    if (!selectedPlan) {
      return "Choose a plan to start BorrowBox Plus.";
    }

    return `${selectedPlan.billingLabel} charges ${formatCurrency(selectedPlan.price)} every ${selectedPlan.durationDays} day${selectedPlan.durationDays === 1 ? "" : "s"} with manual renewal.`;
  }, [selectedPlan]);

  const checkoutMutation = useMutation({
    mutationFn: async (planKey: SubscriptionPlanKey) => {
      if (!user) {
        throw new Error("Please sign in again before starting checkout.");
      }

      const paymentIntent = await initiateRenterSubscriptionPayment(user.id, planKey);
      const checkoutResult = await openRazorpayCheckout({
        keyId: paymentIntent.keyId,
        amountPaise: paymentIntent.amountPaise,
        currency: paymentIntent.currency,
        razorpayOrderId: paymentIntent.razorpayOrderId,
        name: "BorrowBox",
        description: `${paymentIntent.planName} membership`,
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
        axiosError.response?.data?.message ||
          (error as Error).message ||
          "Subscription checkout could not be completed"
      );
    }
  });

  return (
    <div className="space-y-6">
      <WorkspaceHero
        kicker="BorrowBox Plus"
        title="Choose a subscription that fits your booking rhythm."
        description="Monthly keeps the barrier low. Annual keeps the effective cost lower if you book often. Both waive the renter platform fee on eligible bookings."
        tone="gold"
        stats={[
          {
            label: "Monthly plan",
            value: formatCurrency(monthlyPlan.price),
            detail: `${monthlyPlan.durationDays} day cycle`
          },
          {
            label: "Annual plan",
            value: formatCurrency(annualPlan.price),
            detail: `${annualPlan.durationDays} day cycle`
          },
          {
            label: "Projected yearly savings",
            value: formatCurrency(data?.savings.projectedAnnualSavings ?? 0),
            detail: "Based on renter fee waivers"
          }
        ]}
      />

      <div className="grid gap-5 md:grid-cols-3">
        <WorkspaceMetricCard
          title="Monthly price"
          value={formatCurrency(monthlyPlan.price)}
          description="A lower-commitment option for renters who want Plus benefits without paying for a full year upfront."
          icon={Wallet}
          accent="gold"
        />
        <WorkspaceMetricCard
          title="Annual price"
          value={formatCurrency(annualPlan.price)}
          description="Best for repeat renters who want a lower effective monthly cost."
          icon={Sparkles}
          accent="success"
        />
        <WorkspaceMetricCard
          title="Fee waiver"
          value={`${data?.plan.renterFeePercentWaived ?? 0}%`}
          description="Eligible renter platform fees waived while the subscription stays active."
          icon={BadgeCheck}
          accent="navy"
        />
      </div>

      <div className="grid gap-6 xl:grid-cols-[1.15fr_0.85fr]">
        <WorkspacePanel
          kicker="Membership"
          title="BorrowBox Plus"
          description="Pick a billing cycle, then complete the same secure Razorpay checkout BorrowBox already uses for payments."
        >
          <div className="grid gap-4 md:grid-cols-2">
            {(Object.values(plans) as Array<(typeof plans)[SubscriptionPlanKey]>).map((plan) => {
              const isSelected = selectedPlanKey === plan.key;

              return (
                <button
                  key={plan.key}
                  type="button"
                  onClick={() => setSelectedPlanKey(plan.key)}
                  className={`rounded-card border p-5 text-left transition-all ${
                    isSelected
                      ? "border-accent bg-[rgba(0,200,151,0.08)] shadow-[0_12px_28px_rgba(0,200,151,0.16)]"
                      : "border-slate-200 bg-white hover:-translate-y-0.5 hover:border-accent/40"
                  }`}
                >
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <p className="section-kicker">{plan.billingLabel}</p>
                      <h3 className="mt-2 text-xl font-extrabold tracking-tight text-ink">
                        {formatCurrency(plan.price)}
                      </h3>
                    </div>
                    {isSelected ? (
                      <span className="rounded-full bg-accent px-3 py-1 text-xs font-semibold uppercase tracking-[0.12em] text-white">
                        Selected
                      </span>
                    ) : null}
                  </div>
                  <p className="mt-4 text-sm leading-6 text-muted">
                    {plan.durationDays} days of renter fee waivers on eligible bookings.
                  </p>
                  <p className="mt-3 text-sm font-semibold text-ink">
                    Projected savings: {formatCurrency(plan.projectedSavings)}
                  </p>
                  <p className="mt-2 text-sm text-muted">
                    Break-even bookings: {plan.breakEvenBookings ?? "-"}
                  </p>
                </button>
              );
            })}
          </div>

          <div className="mt-5 rounded-card border border-[#cde6ff] bg-[#eef6ff] p-5 text-sm text-primary">
            {currentPlanSummary}
          </div>

          <div className="mt-5 flex flex-wrap items-center gap-3">
            <button
              type="button"
              disabled={checkoutMutation.isPending || !user}
              onClick={() => checkoutMutation.mutate(selectedPlanKey)}
              className="inline-flex items-center gap-2 rounded-xl bg-accent px-5 py-3 text-sm font-semibold text-white transition-all hover:bg-accent-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {checkoutMutation.isPending ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Wallet className="h-4 w-4" />
              )}
              {hasActiveSubscription
                ? `Extend by ${selectedPlan.durationDays} days`
                : `Buy ${selectedPlan.billingLabel}`}
            </button>
            <p className="text-sm text-muted">
              {hasActiveSubscription
                ? `Adds ${selectedPlan.durationDays} more days to the active subscription.`
                : `Starts ${selectedPlan.billingLabel.toLowerCase()} benefits immediately after payment verification.`}
            </p>
          </div>
        </WorkspacePanel>

        <div className="space-y-6">
          <WorkspacePanel
            kicker="Status"
            title="Current subscription state"
            description="A quick view of the membership currently attached to this renter account."
          >
            {data?.currentSubscription ? (
              <div className="rounded-card bg-slate-50 p-5">
                <p className="text-sm font-semibold text-ink">
                  {data.currentSubscription.planName} is active until{" "}
                  {formatDateTime(data.currentSubscription.expiresAt)}.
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
            description="Use these numbers to decide whether the monthly or annual cycle fits your renting pattern better."
          >
            <div className="rounded-card bg-slate-50 p-5 text-sm text-muted">
              <p>Lifetime bookings: {data?.savings.lifetimeBookings ?? 0}</p>
              <p className="mt-2">
                Platform fees already paid: {formatCurrency(data?.savings.platformFeesPaid ?? 0)}
              </p>
              <p className="mt-2">
                Monthly break-even: {data?.savings.monthlyBreakEvenBookings ?? "-"} bookings
              </p>
              <p className="mt-2">
                Annual break-even: {data?.savings.breakEvenBookings ?? "-"} bookings
              </p>
            </div>
          </WorkspacePanel>
        </div>
      </div>
    </div>
  );
}
