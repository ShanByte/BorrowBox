import { useQuery } from "@tanstack/react-query";
import { BarChart3, CalendarDays, IndianRupee, Wallet } from "lucide-react";

import { getDeliveryEarnings } from "../../services/member.service";
import { formatCurrency, formatDateTime } from "../../utils/memberUi";

function StatCard({
  title,
  value,
  description,
  icon: Icon
}: {
  title: string;
  value: string;
  description: string;
  icon: typeof Wallet;
}) {
  return (
    <article className="rounded-[28px] border border-slate-200 bg-white p-6 shadow-sm">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-slate-500">{title}</p>
          <p className="mt-3 text-3xl font-bold text-slate-900">{value}</p>
          <p className="mt-2 text-sm leading-6 text-slate-500">{description}</p>
        </div>
        <div className="rounded-2xl bg-primary/10 p-3 text-primary">
          <Icon className="h-5 w-5" />
        </div>
      </div>
    </article>
  );
}

export function DeliveryEarningsPage() {
  const earningsQuery = useQuery({
    queryKey: ["member", "delivery", "earnings"],
    queryFn: getDeliveryEarnings
  });

  if (earningsQuery.isPending) {
    return (
      <div className="space-y-6">
        <div className="h-32 animate-pulse rounded-[28px] bg-slate-100" />
        <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-4">
          <div className="h-40 animate-pulse rounded-[28px] bg-slate-100" />
          <div className="h-40 animate-pulse rounded-[28px] bg-slate-100" />
          <div className="h-40 animate-pulse rounded-[28px] bg-slate-100" />
          <div className="h-40 animate-pulse rounded-[28px] bg-slate-100" />
        </div>
      </div>
    );
  }

  const earnings = earningsQuery.data;

  if (!earnings) {
    return (
      <section className="rounded-[28px] border border-dashed border-slate-300 bg-white p-8 text-sm text-slate-500 shadow-sm">
        Delivery earnings could not be loaded.
      </section>
    );
  }

  const maxMonthlyEarnings = Math.max(...earnings.monthlyTrend.map((item) => item.earnings), 1);

  return (
    <div className="space-y-6">
      <section className="rounded-[28px] border border-slate-200 bg-white p-6 shadow-sm">
        <p className="text-sm font-semibold uppercase tracking-[0.24em] text-primary">Delivery earnings</p>
        <h2 className="mt-2 text-3xl font-bold text-slate-900">Track payout momentum</h2>
        <p className="mt-3 max-w-3xl text-sm leading-6 text-slate-600">
          Monitor weekly progress, lifetime payouts, and the monthly job trend attached to your delivery work.
        </p>
      </section>

      <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-4">
        <StatCard
          title="Lifetime earnings"
          value={formatCurrency(earnings.summary.lifetimeEarnings)}
          description="All returned jobs paid through your account."
          icon={Wallet}
        />
        <StatCard
          title="This week"
          value={formatCurrency(earnings.summary.thisWeekEarnings)}
          description="Recent payout activity over the last 7 days."
          icon={CalendarDays}
        />
        <StatCard
          title="This month"
          value={formatCurrency(earnings.summary.thisMonthEarnings)}
          description="Current month earnings from completed return cycles."
          icon={IndianRupee}
        />
        <StatCard
          title="Average payout"
          value={formatCurrency(earnings.summary.averagePayout)}
          description={`${earnings.summary.completedJobs} completed jobs so far.`}
          icon={BarChart3}
        />
      </div>

      <div className="grid gap-6 xl:grid-cols-[1fr_0.95fr]">
        <section className="rounded-[28px] border border-slate-200 bg-white p-6 shadow-sm">
          <h3 className="text-xl font-semibold text-slate-900">Monthly trend</h3>
          <p className="mt-1 text-sm text-slate-500">
            A simple payout view of the last six months.
          </p>

          <div className="mt-6 space-y-4">
            {earnings.monthlyTrend.map((month) => (
              <div key={month.month}>
                <div className="flex items-center justify-between gap-4 text-sm">
                  <p className="font-medium text-slate-900">{month.month}</p>
                  <p className="text-slate-500">
                    {formatCurrency(month.earnings)} • {month.jobs} jobs
                  </p>
                </div>
                <div className="mt-2 h-3 rounded-full bg-slate-100">
                  <div
                    className="h-3 rounded-full bg-primary"
                    style={{ width: `${Math.max((month.earnings / maxMonthlyEarnings) * 100, month.earnings > 0 ? 8 : 0)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-[28px] border border-slate-200 bg-white p-6 shadow-sm">
          <h3 className="text-xl font-semibold text-slate-900">Recent payouts</h3>
          <p className="mt-1 text-sm text-slate-500">
            Your most recent completed jobs and their payout values.
          </p>

          <div className="mt-6 space-y-3">
            {earnings.recentPayouts.map((job) => (
              <article key={job.id} className="rounded-3xl border border-slate-200 bg-slate-50 p-4">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <h4 className="text-base font-semibold text-slate-900">{job.tool.name}</h4>
                    <p className="mt-1 text-sm text-slate-500">{job.dropoffAddress}</p>
                  </div>
                  <p className="text-sm font-semibold text-slate-900">{formatCurrency(job.charge)}</p>
                </div>
                <div className="mt-3 flex flex-wrap gap-4 text-sm text-slate-500">
                  <span>{formatDateTime(job.returnedAt ?? job.updatedAt)}</span>
                  <span>{job.distanceKm.toFixed(1)} km</span>
                </div>
              </article>
            ))}

            {!earnings.recentPayouts.length && (
              <div className="rounded-3xl border border-dashed border-slate-300 bg-slate-50 p-5 text-sm text-slate-500">
                Completed payout entries will appear here after your first finished return.
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
