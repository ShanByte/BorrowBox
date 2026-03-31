import { useQuery } from "@tanstack/react-query";
import { Clock3, Truck, Wallet } from "lucide-react";
import { Link } from "react-router-dom";

import { getDeliveryHistory } from "../../services/member.service";
import { formatCurrency, formatDateTime, formatStatusLabel } from "../../utils/memberUi";

export function DeliveryHistoryPage() {
  const historyQuery = useQuery({
    queryKey: ["member", "delivery", "history"],
    queryFn: () => getDeliveryHistory(20)
  });

  if (historyQuery.isPending) {
    return (
      <div className="space-y-6">
        <div className="h-32 animate-pulse rounded-[28px] bg-slate-100" />
        <div className="h-96 animate-pulse rounded-[28px] bg-slate-100" />
      </div>
    );
  }

  const history = historyQuery.data;

  if (!history) {
    return (
      <section className="rounded-[28px] border border-dashed border-slate-300 bg-white p-8 text-sm text-slate-500 shadow-sm">
        Delivery history could not be loaded.
      </section>
    );
  }

  return (
    <div className="space-y-6">
      <section className="rounded-[28px] border border-slate-200 bg-white p-6 shadow-sm">
        <p className="text-sm font-semibold uppercase tracking-[0.24em] text-primary">Delivery history</p>
        <h2 className="mt-2 text-3xl font-bold text-slate-900">Completed delivery work</h2>
        <p className="mt-3 max-w-3xl text-sm leading-6 text-slate-600">
          Review completed jobs, recent payout amounts, and the route history attached to your delivery account.
        </p>
      </section>

      <div className="grid gap-5 md:grid-cols-3">
        <article className="rounded-[28px] border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-sm font-medium text-slate-500">Completed jobs</p>
              <p className="mt-3 text-3xl font-bold text-slate-900">{history.summary.completedJobs}</p>
            </div>
            <div className="rounded-2xl bg-primary/10 p-3 text-primary">
              <Truck className="h-5 w-5" />
            </div>
          </div>
        </article>
        <article className="rounded-[28px] border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-sm font-medium text-slate-500">Total earnings</p>
              <p className="mt-3 text-3xl font-bold text-slate-900">
                {formatCurrency(history.summary.totalEarnings)}
              </p>
            </div>
            <div className="rounded-2xl bg-primary/10 p-3 text-primary">
              <Wallet className="h-5 w-5" />
            </div>
          </div>
        </article>
        <article className="rounded-[28px] border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-sm font-medium text-slate-500">Average payout</p>
              <p className="mt-3 text-3xl font-bold text-slate-900">
                {formatCurrency(history.summary.averagePayout)}
              </p>
            </div>
            <div className="rounded-2xl bg-primary/10 p-3 text-primary">
              <Clock3 className="h-5 w-5" />
            </div>
          </div>
        </article>
      </div>

      <section className="rounded-[28px] border border-slate-200 bg-white p-6 shadow-sm">
        <div className="space-y-4">
          {history.items.map((job) => (
            <article key={job.id} className="rounded-[28px] border border-slate-200 bg-slate-50 p-5">
              <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                <div>
                  <div className="flex flex-wrap items-center gap-3">
                    <h3 className="text-xl font-semibold text-slate-900">{job.tool.name}</h3>
                    <span className="rounded-full bg-white px-3 py-1 text-xs font-semibold text-emerald-700 ring-1 ring-inset ring-emerald-200">
                      {formatStatusLabel(job.status)}
                    </span>
                  </div>
                  <p className="mt-3 text-sm text-slate-600">Pickup: {job.pickupAddress}</p>
                  <p className="mt-1 text-sm text-slate-600">Dropoff: {job.dropoffAddress}</p>
                  <div className="mt-4 flex flex-wrap gap-4 text-sm text-slate-500">
                    <span>{job.distanceKm.toFixed(1)} km route</span>
                    <span>{formatDateTime(job.returnedAt ?? job.updatedAt)}</span>
                    <span>Order {formatStatusLabel(job.orderStatus)}</span>
                  </div>
                </div>
                <div className="flex flex-col gap-3 text-right">
                  <p className="text-lg font-semibold text-slate-900">{formatCurrency(job.charge)}</p>
                  <Link
                    to={`/delivery/job/${job.id}`}
                    className="text-sm font-medium text-primary"
                  >
                    Open detail
                  </Link>
                </div>
              </div>
            </article>
          ))}

          {!history.items.length && (
            <div className="rounded-[28px] border border-dashed border-slate-300 bg-slate-50 p-8 text-center text-sm text-slate-500">
              You have not completed a delivery return cycle yet.
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
