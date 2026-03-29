import { useQuery } from "@tanstack/react-query";
import { BadgeCheck, Sparkles, Wallet } from "lucide-react";

import { getRenterSubscriptionSummary } from "../../services/renter.service";
import { formatCurrency, formatDateTime } from "../../utils/memberUi";

export function RenterSubscriptionPage() {
  const subscriptionQuery = useQuery({
    queryKey: ["renter", "subscription", "page"],
    queryFn: getRenterSubscriptionSummary
  });

  const data = subscriptionQuery.data;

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
            Subscription purchase checkout can be layered in next, but this page already shows the live
            savings math, active subscription state, and fee-waiver value for renters.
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
              </div>
            </div>
          </article>
        </section>
      </div>
    </div>
  );
}
