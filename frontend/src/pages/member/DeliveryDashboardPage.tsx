import { useQuery } from "@tanstack/react-query";
import { ArrowRight, BadgeCheck, MapPin, Truck, Wallet } from "lucide-react";
import { Link } from "react-router-dom";

import { getDeliveryOverview } from "../../services/member.service";
import {
  formatCurrency,
  formatDateTime,
  formatRelativeTimeFromNow,
  formatStatusLabel
} from "../../utils/memberUi";

function SummaryCard({
  title,
  value,
  description,
  icon: Icon
}: {
  title: string;
  value: string;
  description: string;
  icon: typeof Truck;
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

export function DeliveryDashboardPage() {
  const overviewQuery = useQuery({
    queryKey: ["member", "delivery", "overview"],
    queryFn: getDeliveryOverview
  });

  if (overviewQuery.isPending) {
    return (
      <div className="space-y-6">
        <div className="h-40 animate-pulse rounded-[28px] bg-slate-100" />
        <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-4">
          <div className="h-40 animate-pulse rounded-[28px] bg-slate-100" />
          <div className="h-40 animate-pulse rounded-[28px] bg-slate-100" />
          <div className="h-40 animate-pulse rounded-[28px] bg-slate-100" />
          <div className="h-40 animate-pulse rounded-[28px] bg-slate-100" />
        </div>
      </div>
    );
  }

  const overview = overviewQuery.data;

  if (!overview) {
    return (
      <section className="rounded-[28px] border border-dashed border-slate-300 bg-white p-8 text-sm text-slate-500 shadow-sm">
        Delivery overview could not be loaded right now.
      </section>
    );
  }

  return (
    <div className="space-y-6">
      <section className="rounded-[28px] border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div>
            <p className="text-sm font-semibold uppercase tracking-[0.24em] text-primary">
              Delivery dashboard
            </p>
            <h2 className="mt-2 text-3xl font-bold text-slate-900">Run pickup, drop, and return workflows</h2>
            <p className="mt-3 max-w-3xl text-sm leading-6 text-slate-600">
              Accept nearby jobs, complete proof-backed handoffs, and stay ready for the next payout.
            </p>
          </div>
          <div className="rounded-3xl border border-slate-200 bg-slate-50 px-5 py-4 text-sm text-slate-600">
            <p className="font-semibold text-slate-900">
              {overview.profile.isOnline ? "Online and ready for jobs" : "Offline right now"}
            </p>
            <p className="mt-1">
              Last seen {formatRelativeTimeFromNow(overview.profile.lastSeenAt)}
            </p>
          </div>
        </div>

        {!overview.readiness.canAcceptJobs && (
          <div className="mt-5 rounded-3xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-900">
            <p className="font-semibold">You cannot accept new jobs yet.</p>
            <ul className="mt-3 space-y-2 text-amber-800">
              {overview.readiness.blockers.map((blocker) => (
                <li key={blocker}>- {blocker}</li>
              ))}
            </ul>
          </div>
        )}
      </section>

      <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-4">
        <SummaryCard
          title="Available jobs"
          value={String(overview.summary.availableJobs)}
          description="Nearby unassigned jobs ready for acceptance."
          icon={MapPin}
        />
        <SummaryCard
          title="Active jobs"
          value={String(overview.summary.activeJobs)}
          description="Assigned or in-progress jobs needing action."
          icon={Truck}
        />
        <SummaryCard
          title="Completed jobs"
          value={String(overview.summary.completedJobs)}
          description="Successfully returned jobs on your account."
          icon={BadgeCheck}
        />
        <SummaryCard
          title="This week"
          value={formatCurrency(overview.summary.thisWeekEarnings)}
          description="Delivery earnings cleared in the last 7 days."
          icon={Wallet}
        />
      </div>

      <div className="grid gap-6 xl:grid-cols-[1.1fr_0.9fr]">
        <section className="rounded-[28px] border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h3 className="text-xl font-semibold text-slate-900">Active job</h3>
              <p className="mt-1 text-sm text-slate-500">
                The current job that needs the next milestone update.
              </p>
            </div>
            {overview.currentJob && (
              <Link
                to={`/delivery/job/${overview.currentJob.id}`}
                className="inline-flex items-center gap-2 text-sm font-medium text-primary"
              >
                Open job
                <ArrowRight className="h-4 w-4" />
              </Link>
            )}
          </div>

          <div className="mt-6">
            {overview.currentJob ? (
              <article className="rounded-[28px] border border-slate-200 bg-slate-50 p-5">
                <div className="flex flex-wrap items-center gap-3">
                  <h4 className="text-xl font-semibold text-slate-900">{overview.currentJob.tool.name}</h4>
                  <span className="rounded-full bg-white px-3 py-1 text-xs font-semibold text-primary ring-1 ring-inset ring-blue-100">
                    {formatStatusLabel(overview.currentJob.status)}
                  </span>
                </div>
                <div className="mt-4 grid gap-4 md:grid-cols-2">
                  <div className="rounded-3xl border border-slate-200 bg-white p-4 text-sm text-slate-600">
                    <p className="font-medium text-slate-900">Pickup</p>
                    <p className="mt-2">{overview.currentJob.pickupAddress}</p>
                    <p className="mt-2 text-slate-500">Owner: {overview.currentJob.owner.name}</p>
                  </div>
                  <div className="rounded-3xl border border-slate-200 bg-white p-4 text-sm text-slate-600">
                    <p className="font-medium text-slate-900">Dropoff</p>
                    <p className="mt-2">{overview.currentJob.dropoffAddress}</p>
                    <p className="mt-2 text-slate-500">Renter: {overview.currentJob.renter.name}</p>
                  </div>
                </div>
                <div className="mt-4 flex flex-wrap gap-4 text-sm text-slate-600">
                  <span>{overview.currentJob.distanceKm.toFixed(1)} km route</span>
                  <span>{formatCurrency(overview.currentJob.charge)} payout</span>
                  <span>{formatDateTime(overview.currentJob.rentalWindow.startDatetime)} pickup window</span>
                </div>
              </article>
            ) : (
              <div className="rounded-[28px] border border-dashed border-slate-300 bg-slate-50 p-8 text-sm text-slate-500">
                No active delivery job yet. Accept an available job to begin the workflow.
              </div>
            )}
          </div>
        </section>

        <section className="rounded-[28px] border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h3 className="text-xl font-semibold text-slate-900">Available jobs</h3>
              <p className="mt-1 text-sm text-slate-500">
                Nearby jobs inside your coverage radius.
              </p>
            </div>
            <Link
              to="/delivery/profile"
              className="inline-flex items-center gap-2 text-sm font-medium text-primary"
            >
              Update profile
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          <div className="mt-6 space-y-3">
            {overview.availableJobs.map((job) => (
              <article key={job.id} className="rounded-3xl border border-slate-200 bg-slate-50 p-4">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <h4 className="text-base font-semibold text-slate-900">{job.tool.name}</h4>
                    <p className="mt-1 text-sm text-slate-500">{job.dropoffAddress}</p>
                  </div>
                  <span className="rounded-full bg-white px-3 py-1 text-xs font-semibold text-primary ring-1 ring-inset ring-blue-100">
                    {formatCurrency(job.charge)}
                  </span>
                </div>
                <div className="mt-3 flex flex-wrap gap-4 text-sm text-slate-600">
                  <span>{job.distanceKm.toFixed(1)} km route</span>
                  <span>
                    {job.distanceFromAgentKm !== null
                      ? `${job.distanceFromAgentKm.toFixed(1)} km from you`
                      : "Distance from you unavailable"}
                  </span>
                </div>
                <Link
                  to={`/delivery/job/${job.id}`}
                  className="mt-4 inline-flex items-center gap-2 text-sm font-medium text-primary"
                >
                  Review job
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </article>
            ))}

            {!overview.availableJobs.length && (
              <div className="rounded-3xl border border-dashed border-slate-300 bg-slate-50 p-5 text-sm text-slate-500">
                No open jobs are available inside your current delivery radius.
              </div>
            )}
          </div>
        </section>
      </div>

      <section className="rounded-[28px] border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h3 className="text-xl font-semibold text-slate-900">Recent completions</h3>
            <p className="mt-1 text-sm text-slate-500">
              Recently returned jobs and cleared delivery work.
            </p>
          </div>
          <Link
            to="/delivery/history"
            className="inline-flex items-center gap-2 text-sm font-medium text-primary"
          >
            Open history
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        <div className="mt-6 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {overview.recentCompletions.map((job) => (
            <article key={job.id} className="rounded-3xl border border-slate-200 bg-slate-50 p-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h4 className="text-base font-semibold text-slate-900">{job.tool.name}</h4>
                  <p className="mt-1 text-sm text-slate-500">{job.dropoffAddress}</p>
                </div>
                <span className="rounded-full bg-white px-3 py-1 text-xs font-semibold text-emerald-700 ring-1 ring-inset ring-emerald-200">
                  {formatStatusLabel(job.status)}
                </span>
              </div>
              <div className="mt-4 space-y-2 text-sm text-slate-600">
                <p>{formatCurrency(job.charge)} earned</p>
                <p>{job.returnedAt ? formatDateTime(job.returnedAt) : "Completion time unavailable"}</p>
              </div>
            </article>
          ))}

          {!overview.recentCompletions.length && (
            <div className="rounded-3xl border border-dashed border-slate-300 bg-slate-50 p-5 text-sm text-slate-500 md:col-span-2 xl:col-span-3">
              Completed delivery history will appear here after your first successful return.
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
