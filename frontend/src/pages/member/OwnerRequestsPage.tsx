import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, Clock3, PackageCheck, XCircle } from "lucide-react";
import toast from "react-hot-toast";

import {
  WorkspaceChip,
  WorkspaceEmptyState,
  WorkspaceHero,
  WorkspaceMetricCard,
  WorkspacePanel
} from "../../components/member/WorkspacePrimitives";
import {
  cancelMemberOrder,
  confirmMemberOrder,
  getMemberOrders
} from "../../services/member.service";
import { formatCurrency, formatDateTime, formatStatusLabel } from "../../utils/memberUi";

const ownerRequestStatuses = ["", "PENDING", "CONFIRMED", "ACTIVE", "COMPLETED", "CANCELLED"] as const;

export function OwnerRequestsPage() {
  const [status, setStatus] = useState<string>("");
  const queryClient = useQueryClient();

  const ordersQuery = useQuery({
    queryKey: ["member", "orders", "owner-requests", status],
    queryFn: () =>
      getMemberOrders({
        scope: "owner",
        statuses: status ? [status] : undefined,
        limit: 100
      })
  });

  const confirmMutation = useMutation({
    mutationFn: confirmMemberOrder,
    onSuccess: async () => {
      toast.success("Request accepted and moved into delivery preparation");
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["member", "orders"] }),
        queryClient.invalidateQueries({ queryKey: ["member", "owner", "overview"] }),
        queryClient.invalidateQueries({ queryKey: ["member", "owner", "earnings"] })
      ]);
    },
    onError: (error: unknown) => {
      const axiosError = error as { response?: { data?: { message?: string } } };
      toast.error(axiosError.response?.data?.message || "Could not confirm this order");
    }
  });

  const declineMutation = useMutation({
    mutationFn: (payload: { id: string; reason: string }) => cancelMemberOrder(payload.id, payload.reason),
    onSuccess: async () => {
      toast.success("Request declined");
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["member", "orders"] }),
        queryClient.invalidateQueries({ queryKey: ["member", "owner", "overview"] })
      ]);
    },
    onError: (error: unknown) => {
      const axiosError = error as { response?: { data?: { message?: string } } };
      toast.error(axiosError.response?.data?.message || "Could not decline this request");
    }
  });

  const summary = useMemo(() => {
    const items = ordersQuery.data?.items ?? [];
    return {
      pending: items.filter((item) => item.status === "PENDING").length,
      confirmed: items.filter((item) => item.status === "CONFIRMED").length,
      active: items.filter((item) => item.status === "ACTIVE").length,
      completed: items.filter((item) => item.status === "COMPLETED").length
    };
  }, [ordersQuery.data?.items]);

  return (
    <div className="space-y-6">
      <WorkspaceHero
        kicker="Owner requests"
        title="Approve or decline renter demand with more clarity."
        description="Review order timing, gross and net value, delivery readiness, and the actions needed to keep your inventory moving."
        stats={[
          { label: "Pending", value: String(summary.pending), detail: "Waiting for you" },
          { label: "Confirmed", value: String(summary.confirmed), detail: "Ready for delivery prep" },
          { label: "Active", value: String(summary.active), detail: "In rental cycle" },
          { label: "Completed", value: String(summary.completed), detail: "Closed successfully" }
        ]}
      />

      <div className="grid gap-5 md:grid-cols-4">
        <WorkspaceMetricCard title="Pending" value={String(summary.pending)} description="Requests that need a quick owner decision." accent="gold" />
        <WorkspaceMetricCard title="Confirmed" value={String(summary.confirmed)} description="Accepted requests waiting for delivery scheduling." accent="navy" />
        <WorkspaceMetricCard title="Active" value={String(summary.active)} description="Rentals currently moving through live use." accent="accent" />
        <WorkspaceMetricCard title="Completed" value={String(summary.completed)} description="Orders already finished and closed." accent="success" />
      </div>

      <WorkspacePanel
        kicker="Filters"
        title="Request queue"
        description="Focus on one request state or scan everything in the owner demand pipeline."
      >
        <div className="flex flex-wrap gap-2">
          {ownerRequestStatuses.map((value) => {
            const active = status === value;

            return (
              <button
                key={value || "ALL"}
                type="button"
                onClick={() => setStatus(value)}
                className={`rounded-full px-4 py-2 text-sm font-semibold transition-all ${
                  active ? "bg-accent text-white shadow-sm" : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                }`}
              >
                {value ? formatStatusLabel(value) : "All request states"}
              </button>
            );
          })}
        </div>

        <div className="mt-6 space-y-4">
          {ordersQuery.data?.items.map((order) => (
            <article key={order.id} className="rounded-card border border-slate-200 bg-white p-5 shadow-card">
              <div className="flex flex-col gap-4 xl:flex-row xl:items-start xl:justify-between">
                <div className="flex-1">
                  <div className="flex flex-wrap items-center gap-3">
                    <h2 className="text-2xl font-extrabold tracking-tight text-ink">{order.tool.name}</h2>
                    <WorkspaceChip>{formatStatusLabel(order.status)}</WorkspaceChip>
                    <WorkspaceChip tone="navy">Delivery {formatStatusLabel(order.deliveryStatus)}</WorkspaceChip>
                  </div>
                  <p className="mt-3 text-sm leading-6 text-muted">
                    Requested by {order.renter.name} · {formatDateTime(order.startDatetime)} to {formatDateTime(order.endDatetime)}
                  </p>

                  <div className="mt-4 grid gap-3 md:grid-cols-4">
                    <div className="rounded-2xl bg-slate-50 px-4 py-3">
                      <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted">Gross</p>
                      <p className="mt-2 text-sm font-semibold text-ink">{formatCurrency(order.toolPrice)}</p>
                    </div>
                    <div className="rounded-2xl bg-slate-50 px-4 py-3">
                      <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted">Net</p>
                      <p className="mt-2 text-sm font-semibold text-ink">
                        {formatCurrency(order.toolPrice - order.platformFeeOwner)}
                      </p>
                    </div>
                    <div className="rounded-2xl bg-slate-50 px-4 py-3">
                      <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted">Delivery</p>
                      <p className="mt-2 text-sm font-semibold text-ink">{formatStatusLabel(order.deliveryStatus)}</p>
                    </div>
                    <div className="rounded-2xl bg-slate-50 px-4 py-3">
                      <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted">Ordered</p>
                      <p className="mt-2 text-sm font-semibold text-ink">{formatDateTime(order.createdAt)}</p>
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap gap-3 xl:max-w-[270px] xl:justify-end">
                  {order.status === "PENDING" ? (
                    <>
                      <button
                        type="button"
                        onClick={() => confirmMutation.mutate(order.id)}
                        className="inline-flex items-center gap-2 rounded-xl bg-accent px-4 py-3 text-sm font-semibold text-white transition-all hover:bg-accent-700"
                      >
                        <CheckCircle2 className="h-4 w-4" />
                        Accept
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          declineMutation.mutate({
                            id: order.id,
                            reason: "Declined by owner during request review."
                          })
                        }
                        className="inline-flex items-center gap-2 rounded-xl border border-red-200 px-4 py-3 text-sm font-semibold text-red-600 transition-all hover:bg-red-50"
                      >
                        <XCircle className="h-4 w-4" />
                        Decline
                      </button>
                    </>
                  ) : null}

                  {order.status === "CONFIRMED" ? (
                    <span className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-4 py-3 text-sm font-semibold text-muted">
                      <Clock3 className="h-4 w-4" />
                      Waiting for delivery assignment
                    </span>
                  ) : null}

                  {order.status === "ACTIVE" ? (
                    <span className="inline-flex items-center gap-2 rounded-xl border border-emerald-200 px-4 py-3 text-sm font-semibold text-emerald-700">
                      <PackageCheck className="h-4 w-4" />
                      In rental cycle
                    </span>
                  ) : null}
                </div>
              </div>
            </article>
          ))}

          {!ordersQuery.data?.items.length ? (
            <WorkspaceEmptyState
              title="No owner requests match this filter"
              description="New renter requests will appear here as soon as they come in."
            />
          ) : null}
        </div>
      </WorkspacePanel>
    </div>
  );
}
