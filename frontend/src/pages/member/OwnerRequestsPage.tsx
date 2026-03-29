import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, Clock3, PackageCheck, XCircle } from "lucide-react";
import toast from "react-hot-toast";

import {
  cancelMemberOrder,
  confirmMemberOrder,
  getMemberOrders
} from "../../services/member.service";
import { formatCurrency, formatDateTime, formatStatusLabel } from "../../utils/memberUi";

const ownerRequestStatuses = ["PENDING", "CONFIRMED", "ACTIVE", "COMPLETED", "CANCELLED"] as const;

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
      <section className="rounded-[32px] border border-slate-200 bg-white p-6 shadow-sm">
        <p className="text-sm font-semibold uppercase tracking-[0.24em] text-primary">
          Owner requests
        </p>
        <h1 className="mt-2 text-3xl font-bold text-slate-900">Approve or decline renter demand</h1>
        <p className="mt-3 max-w-3xl text-sm leading-6 text-slate-600">
          This page is dedicated to incoming order flow so owners can respond quickly, see the net
          value of each request, and keep deliveries moving.
        </p>

        <div className="mt-6 grid gap-4 md:grid-cols-4">
          <article className="rounded-[28px] border border-slate-200 bg-slate-50 p-5">
            <p className="text-sm font-medium text-slate-500">Pending</p>
            <p className="mt-3 text-3xl font-bold text-slate-900">{summary.pending}</p>
          </article>
          <article className="rounded-[28px] border border-slate-200 bg-slate-50 p-5">
            <p className="text-sm font-medium text-slate-500">Confirmed</p>
            <p className="mt-3 text-3xl font-bold text-slate-900">{summary.confirmed}</p>
          </article>
          <article className="rounded-[28px] border border-slate-200 bg-slate-50 p-5">
            <p className="text-sm font-medium text-slate-500">Active</p>
            <p className="mt-3 text-3xl font-bold text-slate-900">{summary.active}</p>
          </article>
          <article className="rounded-[28px] border border-slate-200 bg-slate-50 p-5">
            <p className="text-sm font-medium text-slate-500">Completed</p>
            <p className="mt-3 text-3xl font-bold text-slate-900">{summary.completed}</p>
          </article>
        </div>

        <div className="mt-6 max-w-sm">
          <select
            value={status}
            onChange={(event) => setStatus(event.target.value)}
            className="w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-primary"
          >
            <option value="">All request states</option>
            {ownerRequestStatuses.map((value) => (
              <option key={value} value={value}>
                {formatStatusLabel(value)}
              </option>
            ))}
          </select>
        </div>
      </section>

      <section className="rounded-[32px] border border-slate-200 bg-white p-6 shadow-sm">
        {ordersQuery.isPending ? (
          <div className="space-y-4">
            <div className="h-40 animate-pulse rounded-[28px] bg-slate-100" />
            <div className="h-40 animate-pulse rounded-[28px] bg-slate-100" />
          </div>
        ) : (
          <div className="space-y-4">
            {ordersQuery.data?.items.map((order) => (
              <article key={order.id} className="rounded-[28px] border border-slate-200 bg-slate-50 p-5">
                <div className="flex flex-col gap-4 xl:flex-row xl:items-start xl:justify-between">
                  <div className="flex-1">
                    <div className="flex flex-wrap items-center gap-3">
                      <h2 className="text-xl font-semibold text-slate-900">{order.tool.name}</h2>
                      <span className="rounded-full bg-white px-3 py-1 text-xs font-semibold text-primary ring-1 ring-inset ring-blue-100">
                        {formatStatusLabel(order.status)}
                      </span>
                    </div>
                    <p className="mt-2 text-sm text-slate-500">
                      Requested by {order.renter.name} · {formatDateTime(order.startDatetime)} to{" "}
                      {formatDateTime(order.endDatetime)}
                    </p>

                    <div className="mt-4 grid gap-3 md:grid-cols-4">
                      <div className="rounded-2xl bg-white px-4 py-3">
                        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-500">
                          Gross
                        </p>
                        <p className="mt-2 text-sm font-semibold text-slate-900">
                          {formatCurrency(order.toolPrice)}
                        </p>
                      </div>
                      <div className="rounded-2xl bg-white px-4 py-3">
                        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-500">
                          Net
                        </p>
                        <p className="mt-2 text-sm font-semibold text-slate-900">
                          {formatCurrency(order.toolPrice - order.platformFeeOwner)}
                        </p>
                      </div>
                      <div className="rounded-2xl bg-white px-4 py-3">
                        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-500">
                          Delivery
                        </p>
                        <p className="mt-2 text-sm font-semibold text-slate-900">
                          {formatStatusLabel(order.deliveryStatus)}
                        </p>
                      </div>
                      <div className="rounded-2xl bg-white px-4 py-3">
                        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-500">
                          Ordered
                        </p>
                        <p className="mt-2 text-sm font-semibold text-slate-900">
                          {formatDateTime(order.createdAt)}
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-3">
                    {order.status === "PENDING" && (
                      <>
                        <button
                          type="button"
                          onClick={() => confirmMutation.mutate(order.id)}
                          className="inline-flex items-center gap-2 rounded-2xl bg-primary px-4 py-2.5 text-sm font-medium text-white transition hover:bg-blue-700"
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
                          className="inline-flex items-center gap-2 rounded-2xl border border-red-200 px-4 py-2.5 text-sm font-medium text-red-600 transition hover:bg-red-50"
                        >
                          <XCircle className="h-4 w-4" />
                          Decline
                        </button>
                      </>
                    )}

                    {order.status === "CONFIRMED" && (
                      <span className="inline-flex items-center gap-2 rounded-2xl border border-slate-200 px-4 py-2.5 text-sm font-medium text-slate-600">
                        <Clock3 className="h-4 w-4" />
                        Waiting for delivery assignment
                      </span>
                    )}

                    {order.status === "ACTIVE" && (
                      <span className="inline-flex items-center gap-2 rounded-2xl border border-emerald-200 px-4 py-2.5 text-sm font-medium text-emerald-700">
                        <PackageCheck className="h-4 w-4" />
                        In rental cycle
                      </span>
                    )}
                  </div>
                </div>
              </article>
            ))}

            {!ordersQuery.data?.items.length && (
              <div className="rounded-[28px] border border-dashed border-slate-300 bg-slate-50 p-8 text-center text-sm text-slate-500">
                No owner requests match this filter yet.
              </div>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
