import { useQuery } from "@tanstack/react-query";
import type { ReactNode } from "react";
import {
  ArrowRight,
  BadgeCheck,
  Clock3,
  MapPin,
  ShieldCheck,
  Truck,
  Wallet
} from "lucide-react";
import { Link } from "react-router-dom";

import { getDeliveryOverview } from "../../services/member.service";
import { cn } from "../../utils/cn";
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
  icon: Icon,
  accent
}: {
  title: string;
  value: string;
  description: string;
  icon: typeof Truck;
  accent: string;
}) {
  return (
    <article className={cn("product-card border border-slate-200 p-6", "border-l-4", accent)}>
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-muted">{title}</p>
          <p className="mt-3 text-4xl font-extrabold tracking-tight text-ink">{value}</p>
          <p className="mt-3 text-sm leading-7 text-muted">{description}</p>
        </div>
        <div className="rounded-2xl bg-slate-100 p-3 text-primary">
          <Icon className="h-5 w-5" />
        </div>
      </div>
    </article>
  );
}

function JobBadge({
  children,
  tone = "default"
}: {
  children: ReactNode;
  tone?: "default" | "gold" | "success";
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold uppercase tracking-[0.12em]",
        tone === "gold" && "bg-[#fff4de] text-[#b46b00]",
        tone === "success" && "bg-[#dff8ef] text-[#0f7b61]",
        tone === "default" && "bg-slate-100 text-slate-700"
      )}
    >
      {children}
    </span>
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
        <div className="h-56 animate-pulse rounded-card bg-slate-200/80" />
        <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 4 }, (_, index) => (
            <div key={`delivery-summary-${index}`} className="h-44 animate-pulse rounded-card bg-slate-200/80" />
          ))}
        </div>
      </div>
    );
  }

  const overview = overviewQuery.data;

  if (!overview) {
    return (
      <section className="product-card border border-dashed border-slate-300 p-8 text-sm text-muted">
        Delivery overview could not be loaded right now.
      </section>
    );
  }

  return (
    <div className="space-y-6">
      <section className="overflow-hidden rounded-card bg-[linear-gradient(135deg,#0f2a47_0%,#163759_55%,#00c897_140%)] p-8 text-white shadow-card-hover">
        <div className="flex flex-col gap-5 xl:flex-row xl:items-start xl:justify-between">
          <div className="max-w-3xl">
            <p className="text-xs font-semibold uppercase tracking-[0.22em] text-white/70">Delivery workspace</p>
            <h2 className="mt-4 text-4xl font-extrabold tracking-tight sm:text-5xl">
              Run pickup, drop, and return workflows with clarity.
            </h2>
            <p className="mt-4 max-w-2xl text-sm leading-7 text-white/80 sm:text-base">
              Accept nearby jobs, track distance, capture proof-backed handoffs, and keep each payout visible in one
              operational view built for delivery agents on the move.
            </p>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-3xl border border-white/15 bg-white/10 px-5 py-4 backdrop-blur-sm">
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-white/65">Status</p>
              <p className="mt-2 text-lg font-bold">
                {overview.profile.isOnline ? "Online and ready for jobs" : "Offline right now"}
              </p>
              <p className="mt-1 text-sm text-white/75">
                Last seen {formatRelativeTimeFromNow(overview.profile.lastSeenAt)}
              </p>
            </div>
            <div className="rounded-3xl border border-white/15 bg-white/10 px-5 py-4 backdrop-blur-sm">
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-white/65">Coverage</p>
              <p className="mt-2 text-lg font-bold">{overview.profile.coverageKm} km radius</p>
              <p className="mt-1 text-sm text-white/75">{overview.profile.vehicleLabel || "Vehicle not set"}</p>
            </div>
          </div>
        </div>

        {!overview.readiness.canAcceptJobs && (
          <div className="mt-6 rounded-3xl border border-[#f5a623]/30 bg-[#fff4de] px-5 py-5 text-sm text-[#7b5000]">
            <div className="flex items-center gap-2 font-semibold">
              <ShieldCheck className="h-4 w-4" />
              You cannot accept new jobs yet
            </div>
            <ul className="mt-3 space-y-2">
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
          accent="border-l-accent"
        />
        <SummaryCard
          title="Active jobs"
          value={String(overview.summary.activeJobs)}
          description="Assigned or in-progress jobs needing action."
          icon={Truck}
          accent="border-l-primary"
        />
        <SummaryCard
          title="Completed jobs"
          value={String(overview.summary.completedJobs)}
          description="Successfully returned jobs on your account."
          icon={BadgeCheck}
          accent="border-l-success"
        />
        <SummaryCard
          title="This week"
          value={formatCurrency(overview.summary.thisWeekEarnings)}
          description="Delivery earnings cleared in the last seven days."
          icon={Wallet}
          accent="border-l-gold"
        />
      </div>

      <div className="grid gap-6 xl:grid-cols-[1.1fr_0.9fr]">
        <section className="product-card border border-slate-200 p-6">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="section-kicker">Current run</p>
              <h3 className="mt-2 text-3xl font-extrabold tracking-tight text-ink">Active job</h3>
              <p className="mt-2 text-sm leading-6 text-muted">
                The delivery that needs your next milestone update right now.
              </p>
            </div>
            {overview.currentJob ? (
              <Link
                to={`/delivery/job/${overview.currentJob.id}`}
                className="inline-flex items-center gap-2 text-sm font-semibold text-primary transition-colors hover:text-accent"
              >
                Open job
                <ArrowRight className="h-4 w-4" />
              </Link>
            ) : null}
          </div>

          <div className="mt-6">
            {overview.currentJob ? (
              <article className="rounded-card border border-slate-200 bg-slate-50 p-5 shadow-card">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-3">
                      <h4 className="text-2xl font-extrabold tracking-tight text-ink">
                        {overview.currentJob.tool.name}
                      </h4>
                      <JobBadge>{formatStatusLabel(overview.currentJob.status)}</JobBadge>
                    </div>
                    <p className="mt-2 text-sm text-muted">Current route ready for pickup and drop coordination.</p>
                  </div>
                  <JobBadge tone="gold">{formatCurrency(overview.currentJob.charge)} payout</JobBadge>
                </div>

                <div className="mt-5 grid gap-4 md:grid-cols-2">
                  <div className="rounded-3xl bg-white p-5 shadow-sm">
                    <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted">Pickup</p>
                    <p className="mt-3 text-sm font-semibold leading-6 text-ink">{overview.currentJob.pickupAddress}</p>
                    <p className="mt-2 text-sm text-muted">Owner: {overview.currentJob.owner.name}</p>
                  </div>
                  <div className="rounded-3xl bg-white p-5 shadow-sm">
                    <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted">Dropoff</p>
                    <p className="mt-3 text-sm font-semibold leading-6 text-ink">{overview.currentJob.dropoffAddress}</p>
                    <p className="mt-2 text-sm text-muted">Renter: {overview.currentJob.renter.name}</p>
                  </div>
                </div>

                <div className="mt-5 flex flex-wrap gap-3">
                  <JobBadge>{overview.currentJob.distanceKm.toFixed(1)} km route</JobBadge>
                  <JobBadge>
                    {formatDateTime(overview.currentJob.rentalWindow.startDatetime)} pickup window
                  </JobBadge>
                  <JobBadge tone="success">Proof-backed handoff</JobBadge>
                </div>
              </article>
            ) : (
              <div className="rounded-card border border-dashed border-slate-300 bg-slate-50 p-8 text-sm text-muted">
                No active delivery job yet. Accept an available job to begin the workflow.
              </div>
            )}
          </div>
        </section>

        <section className="product-card border border-slate-200 p-6">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="section-kicker">Opportunities</p>
              <h3 className="mt-2 text-3xl font-extrabold tracking-tight text-ink">Available jobs</h3>
              <p className="mt-2 text-sm leading-6 text-muted">Nearby jobs inside your delivery radius.</p>
            </div>
            <Link
              to="/delivery/profile"
              className="inline-flex items-center gap-2 text-sm font-semibold text-primary transition-colors hover:text-accent"
            >
              Update profile
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          <div className="mt-6 space-y-4">
            {overview.availableJobs.map((job) => (
              <article
                key={job.id}
                className="product-card--interactive rounded-card border border-slate-200 bg-slate-50 p-5 shadow-card"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h4 className="text-lg font-extrabold tracking-tight text-ink">{job.tool.name}</h4>
                    <p className="mt-2 text-sm leading-6 text-muted">{job.dropoffAddress}</p>
                  </div>
                  <JobBadge tone="gold">{formatCurrency(job.charge)} payout</JobBadge>
                </div>

                <div className="mt-4 flex flex-wrap gap-3">
                  <JobBadge>{job.distanceKm.toFixed(1)} km route</JobBadge>
                  <JobBadge>
                    {job.distanceFromAgentKm !== null
                      ? `${job.distanceFromAgentKm.toFixed(1)} km from you`
                      : "Distance from you unavailable"}
                  </JobBadge>
                  <JobBadge>
                    <Clock3 className="h-3.5 w-3.5" />
                    {formatDateTime(job.rentalWindow.startDatetime)}
                  </JobBadge>
                </div>

                <Link
                  to={`/delivery/job/${job.id}`}
                  className="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-primary transition-colors hover:text-accent"
                >
                  Review job
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </article>
            ))}

            {!overview.availableJobs.length && (
              <div className="rounded-card border border-dashed border-slate-300 bg-slate-50 p-6 text-sm text-muted">
                No open jobs are available inside your current delivery radius.
              </div>
            )}
          </div>
        </section>
      </div>

      <section className="product-card border border-slate-200 p-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="section-kicker">History</p>
            <h3 className="mt-2 text-3xl font-extrabold tracking-tight text-ink">Recent completions</h3>
            <p className="mt-2 text-sm leading-6 text-muted">
              Cleared delivery jobs with final payout and completion time.
            </p>
          </div>
          <Link
            to="/delivery/history"
            className="inline-flex items-center gap-2 text-sm font-semibold text-primary transition-colors hover:text-accent"
          >
            Open history
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        <div className="mt-6 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {overview.recentCompletions.map((job) => (
            <article key={job.id} className="rounded-card border border-slate-200 bg-slate-50 p-5 shadow-card">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h4 className="text-lg font-extrabold tracking-tight text-ink">{job.tool.name}</h4>
                  <p className="mt-2 text-sm leading-6 text-muted">{job.dropoffAddress}</p>
                </div>
                <JobBadge tone="success">{formatStatusLabel(job.status)}</JobBadge>
              </div>
              <div className="mt-5 space-y-3 text-sm text-muted">
                <p className="inline-flex items-center gap-2">
                  <Wallet className="h-4 w-4 text-[#b46b00]" />
                  {formatCurrency(job.charge)} earned
                </p>
                <p className="inline-flex items-center gap-2">
                  <MapPin className="h-4 w-4 text-primary" />
                  {job.returnedAt ? formatDateTime(job.returnedAt) : "Completion time unavailable"}
                </p>
              </div>
            </article>
          ))}

          {!overview.recentCompletions.length && (
            <div className="rounded-card border border-dashed border-slate-300 bg-slate-50 p-6 text-sm text-muted md:col-span-2 xl:col-span-3">
              Completed delivery history will appear here after your first successful return.
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
