import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Loader2, MapPin, PhoneCall, Truck } from "lucide-react";
import toast from "react-hot-toast";

import {
  getMyDeliveryJobs,
  updateMyDeliveryJobStatus
} from "../../services/member.service";
import { formatCurrency, formatDateTime, formatStatusLabel } from "../../utils/memberUi";

const deliveryStatuses = [
  "",
  "ASSIGNED",
  "PICKED_UP",
  "IN_TRANSIT",
  "DELIVERED",
  "RETURN_PICKED",
  "RETURNED"
] as const;

function getNextDeliveryAction(
  status: string
): { label: string; nextStatus: string } | null {
  switch (status) {
    case "ASSIGNED":
      return { label: "Mark picked up", nextStatus: "PICKED_UP" };
    case "PICKED_UP":
      return { label: "Mark in transit", nextStatus: "IN_TRANSIT" };
    case "IN_TRANSIT":
      return { label: "Mark delivered", nextStatus: "DELIVERED" };
    case "DELIVERED":
      return { label: "Mark return picked", nextStatus: "RETURN_PICKED" };
    case "RETURN_PICKED":
      return { label: "Mark returned", nextStatus: "RETURNED" };
    default:
      return null;
  }
}

export function DeliveryJobsPage() {
  const queryClient = useQueryClient();
  const [statusFilter, setStatusFilter] = useState<string>("");

  const jobsQuery = useQuery({
    queryKey: ["member", "delivery", statusFilter],
    queryFn: () => getMyDeliveryJobs(statusFilter || undefined)
  });

  const updateStatusMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) => updateMyDeliveryJobStatus(id, status),
    onSuccess: async (_, variables) => {
      toast.success(`Delivery updated to ${formatStatusLabel(variables.status)}`);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["member", "delivery"] }),
        queryClient.invalidateQueries({ queryKey: ["member", "orders"] })
      ]);
    },
    onError: (error: unknown) => {
      const axiosError = error as { response?: { data?: { message?: string } } };
      toast.error(axiosError.response?.data?.message || "Could not update delivery status");
    }
  });

  return (
    <div className="space-y-6">
      <section className="rounded-[28px] border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <p className="text-sm font-semibold uppercase tracking-[0.24em] text-primary">
              Delivery Agent Workspace
            </p>
            <h2 className="mt-2 text-3xl font-bold text-slate-900">Run assigned delivery jobs</h2>
            <p className="mt-3 max-w-3xl text-sm leading-6 text-slate-600">
              Delivery agents can now register, sign in, and move jobs from pickup to dropoff and
              return completion directly from the member app.
            </p>
          </div>

          <select
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value)}
            className="rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-primary"
          >
            {deliveryStatuses.map((status) => (
              <option key={status || "all"} value={status}>
                {status ? formatStatusLabel(status) : "All statuses"}
              </option>
            ))}
          </select>
        </div>
      </section>

      <div className="grid gap-5 md:grid-cols-3">
        <article className="rounded-[28px] border border-slate-200 bg-white p-6 shadow-sm">
          <p className="text-sm font-medium text-slate-500">Assigned</p>
          <p className="mt-3 text-3xl font-bold text-slate-900">
            {jobsQuery.data?.summary.assigned ?? 0}
          </p>
        </article>
        <article className="rounded-[28px] border border-slate-200 bg-white p-6 shadow-sm">
          <p className="text-sm font-medium text-slate-500">In progress</p>
          <p className="mt-3 text-3xl font-bold text-slate-900">
            {jobsQuery.data?.summary.inTransit ?? 0}
          </p>
        </article>
        <article className="rounded-[28px] border border-slate-200 bg-white p-6 shadow-sm">
          <p className="text-sm font-medium text-slate-500">Completed</p>
          <p className="mt-3 text-3xl font-bold text-slate-900">
            {jobsQuery.data?.summary.completed ?? 0}
          </p>
        </article>
      </div>

      <section className="rounded-[28px] border border-slate-200 bg-white p-6 shadow-sm">
        <div className="space-y-4">
          {jobsQuery.isPending ? (
            <>
              <div className="h-32 animate-pulse rounded-3xl bg-slate-100" />
              <div className="h-32 animate-pulse rounded-3xl bg-slate-100" />
            </>
          ) : (
            jobsQuery.data?.items.map((job) => {
              const nextAction = getNextDeliveryAction(job.status);

              return (
                <article
                  key={job.id}
                  className="rounded-[28px] border border-slate-200 bg-slate-50 p-5"
                >
                  <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                    <div className="flex-1">
                      <div className="flex flex-wrap items-center gap-3">
                        <h3 className="text-xl font-semibold text-slate-900">{job.tool.name}</h3>
                        <span className="rounded-full bg-white px-3 py-1 text-xs font-semibold text-primary ring-1 ring-inset ring-blue-100">
                          {formatStatusLabel(job.status)}
                        </span>
                      </div>

                      <div className="mt-4 grid gap-4 md:grid-cols-2">
                        <div className="rounded-3xl border border-slate-200 bg-white p-4">
                          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-400">
                            Pickup
                          </p>
                          <p className="mt-3 text-sm font-medium text-slate-900">{job.pickupAddress}</p>
                          <p className="mt-2 text-sm text-slate-500">
                            Owner: {job.owner.name} - {job.owner.phone}
                          </p>
                        </div>

                        <div className="rounded-3xl border border-slate-200 bg-white p-4">
                          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-400">
                            Dropoff
                          </p>
                          <p className="mt-3 text-sm font-medium text-slate-900">{job.dropoffAddress}</p>
                          <p className="mt-2 text-sm text-slate-500">
                            Renter: {job.renter.name} - {job.renter.phone}
                          </p>
                        </div>
                      </div>

                      <div className="mt-4 flex flex-wrap gap-4 text-sm text-slate-600">
                        <span className="inline-flex items-center gap-1">
                          <Truck className="h-4 w-4" />
                          {job.distanceKm.toFixed(1)} km
                        </span>
                        <span>{formatCurrency(job.charge)} charge</span>
                        <span>{formatStatusLabel(job.orderStatus)} order</span>
                        <span>{formatDateTime(job.rentalWindow.startDatetime)} pickup window</span>
                      </div>
                    </div>

                    <div className="flex flex-col gap-3">
                      {nextAction ? (
                        <button
                          type="button"
                          onClick={() =>
                            updateStatusMutation.mutate({
                              id: job.id,
                              status: nextAction.nextStatus
                            })
                          }
                          disabled={updateStatusMutation.isPending}
                          className="inline-flex items-center justify-center gap-2 rounded-2xl bg-primary px-4 py-3 text-sm font-medium text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
                        >
                          {updateStatusMutation.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
                          {nextAction.label}
                        </button>
                      ) : (
                        <div className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-700">
                          Job completed
                        </div>
                      )}

                      <a
                        href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(job.dropoffAddress)}`}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center justify-center gap-2 rounded-2xl border border-slate-200 px-4 py-3 text-sm font-medium text-slate-700 transition hover:border-primary hover:text-primary"
                      >
                        <MapPin className="h-4 w-4" />
                        Open route
                      </a>

                      <a
                        href={`tel:${job.renter.phone}`}
                        className="inline-flex items-center justify-center gap-2 rounded-2xl border border-slate-200 px-4 py-3 text-sm font-medium text-slate-700 transition hover:border-primary hover:text-primary"
                      >
                        <PhoneCall className="h-4 w-4" />
                        Call renter
                      </a>
                    </div>
                  </div>
                </article>
              );
            })
          )}

          {!jobsQuery.isPending && !jobsQuery.data?.items.length && (
            <div className="rounded-[28px] border border-dashed border-slate-300 bg-slate-50 p-8 text-center text-sm text-slate-500">
              No delivery jobs are assigned for this view yet.
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
