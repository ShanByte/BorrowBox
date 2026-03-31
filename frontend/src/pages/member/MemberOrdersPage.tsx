import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Loader2, X } from "lucide-react";
import toast from "react-hot-toast";

import { OrderChatPanel } from "../../components/member/OrderChatPanel";
import { OrderDisputePanel } from "../../components/member/OrderDisputePanel";
import { OwnerReviewPanel } from "../../components/member/OwnerReviewPanel";
import { useOrderRoom } from "../../hooks/useOrderRoom";
import {
  cancelMemberOrder,
  confirmMemberOrder,
  getMemberOrder,
  getMemberOrders
} from "../../services/member.service";
import { getAppSocket } from "../../services/socket";
import { useAuthStore } from "../../store/authStore";
import { formatCurrency, formatDateTime, formatStatusLabel } from "../../utils/memberUi";

type OrderScope = "owner" | "renter";

const statusOptions = [
  "PENDING",
  "CONFIRMED",
  "ACTIVE",
  "COMPLETED",
  "CANCELLED",
  "DISPUTED"
];

function CancelOrderDialog({
  orderId,
  onClose
}: {
  orderId: string;
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const [reason, setReason] = useState("");

  const cancelMutation = useMutation({
    mutationFn: () => cancelMemberOrder(orderId, reason.trim()),
    onSuccess: async () => {
      toast.success("Order cancelled");
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["member", "orders"] }),
        queryClient.invalidateQueries({ queryKey: ["member", "order", orderId] })
      ]);
      onClose();
    },
    onError: (error: unknown) => {
      const axiosError = error as { response?: { data?: { message?: string } } };
      toast.error(axiosError.response?.data?.message || "Could not cancel order");
    }
  });

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 px-4 py-6">
      <div className="w-full max-w-lg rounded-[32px] bg-white p-6 shadow-2xl">
        <div className="flex items-center justify-between gap-4">
          <div>
            <p className="text-sm font-semibold uppercase tracking-[0.24em] text-primary">
              Cancel order
            </p>
            <h2 className="mt-2 text-2xl font-semibold text-slate-900">Tell us why you are cancelling</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full p-2 text-slate-500 transition hover:bg-slate-100 hover:text-slate-900"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <textarea
          rows={5}
          value={reason}
          onChange={(event) => setReason(event.target.value)}
          placeholder="Example: customer requested a new date, item is unavailable, or the booking is no longer needed."
          className="mt-6 w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-primary"
        />

        <div className="mt-6 flex justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            className="rounded-2xl border border-slate-200 px-4 py-2.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
          >
            Keep order
          </button>
          <button
            type="button"
            disabled={reason.trim().length < 5 || cancelMutation.isPending}
            onClick={() => cancelMutation.mutate()}
            className="inline-flex items-center gap-2 rounded-2xl bg-red-600 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {cancelMutation.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
            Cancel order
          </button>
        </div>
      </div>
    </div>
  );
}

export function MemberOrdersPage() {
  const queryClient = useQueryClient();
  const user = useAuthStore((state) => state.user);
  const hasOwnerRole = user?.roles.includes("OWNER") ?? false;
  const hasRenterRole = user?.roles.includes("RENTER") ?? false;
  const scopeOptions = useMemo<OrderScope[]>(
    () => [
      ...(hasOwnerRole ? (["owner"] as const) : []),
      ...(hasRenterRole ? (["renter"] as const) : [])
    ],
    [hasOwnerRole, hasRenterRole]
  );
  const [scope, setScope] = useState<OrderScope>(hasOwnerRole ? "owner" : "renter");
  const [statusFilter, setStatusFilter] = useState("");
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);
  const [cancellingOrderId, setCancellingOrderId] = useState<string | null>(null);

  useEffect(() => {
    if (!scopeOptions.includes(scope)) {
      setScope(scopeOptions[0] ?? "renter");
    }
  }, [scope, scopeOptions]);

  const ordersQuery = useQuery({
    queryKey: ["member", "orders", scope, statusFilter],
    queryFn: () =>
      getMemberOrders({
        scope,
        statuses: statusFilter ? [statusFilter] : undefined
      }),
    enabled: scopeOptions.length > 0
  });

  useEffect(() => {
    if (!ordersQuery.data?.items.length) {
      setSelectedOrderId(null);
      return;
    }

    if (!selectedOrderId) {
      setSelectedOrderId(ordersQuery.data.items[0].id);
      return;
    }

    const stillExists = ordersQuery.data.items.some((order) => order.id === selectedOrderId);
    if (!stillExists) {
      setSelectedOrderId(ordersQuery.data.items[0].id);
    }
  }, [ordersQuery.data, selectedOrderId]);

  const selectedOrderQuery = useQuery({
    queryKey: ["member", "order", selectedOrderId],
    queryFn: () => getMemberOrder(selectedOrderId!),
    enabled: Boolean(selectedOrderId)
  });

  const confirmMutation = useMutation({
    mutationFn: confirmMemberOrder,
    onSuccess: async () => {
      toast.success("Order confirmed and sent for delivery assignment");
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["member", "orders"] }),
        queryClient.invalidateQueries({ queryKey: ["member", "order", selectedOrderId] }),
        queryClient.invalidateQueries({ queryKey: ["member", "delivery"] })
      ]);
    },
    onError: (error: unknown) => {
      const axiosError = error as { response?: { data?: { message?: string } } };
      toast.error(axiosError.response?.data?.message || "Could not confirm order");
    }
  });

  useOrderRoom(selectedOrderQuery.data?.id ?? selectedOrderId);

  useEffect(() => {
    if (!selectedOrderId) {
      return;
    }

    const socket = getAppSocket();
    const handleRealtimeUpdate = (payload: { orderId?: string }) => {
      if (payload.orderId !== selectedOrderId) {
        return;
      }

      void Promise.all([
        queryClient.invalidateQueries({ queryKey: ["member", "orders"] }),
        queryClient.invalidateQueries({ queryKey: ["member", "order", selectedOrderId] }),
        queryClient.invalidateQueries({ queryKey: ["member", "order", selectedOrderId, "dispute"] }),
        queryClient.invalidateQueries({ queryKey: ["member", "order", selectedOrderId, "owner-review"] })
      ]);
    };

    socket.on("delivery:update", handleRealtimeUpdate);
    socket.on("dispute:update", handleRealtimeUpdate);

    return () => {
      socket.off("delivery:update", handleRealtimeUpdate);
      socket.off("dispute:update", handleRealtimeUpdate);
    };
  }, [queryClient, selectedOrderId]);

  if (scopeOptions.length === 0) {
    return (
      <section className="rounded-[28px] border border-slate-200 bg-white p-8 text-sm text-slate-500 shadow-sm">
        This workspace does not have renter or owner order access.
      </section>
    );
  }

  return (
    <div className="space-y-6">
      <section className="rounded-[28px] border border-slate-200 bg-white p-6 shadow-sm">
        <p className="text-sm font-semibold uppercase tracking-[0.24em] text-primary">Orders</p>
        <h2 className="mt-2 text-3xl font-bold text-slate-900">Manage bookings and approvals</h2>
        <p className="mt-3 max-w-3xl text-sm leading-6 text-slate-600">
          Owners can confirm incoming requests, renters can follow delivery and return progress,
          and both sides can review the full order timeline from the same workspace.
        </p>

        <div className="mt-6 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap gap-2">
            {scopeOptions.map((option) => (
              <button
                key={option}
                type="button"
                onClick={() => setScope(option)}
                className={`rounded-full px-4 py-2 text-sm font-medium transition ${
                  scope === option
                    ? "bg-primary text-white"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                }`}
              >
                {option === "owner" ? "Owner view" : "Renter view"}
              </button>
            ))}
          </div>

          <select
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value)}
            className="rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-primary"
          >
            <option value="">All statuses</option>
            {statusOptions.map((status) => (
              <option key={status} value={status}>
                {formatStatusLabel(status)}
              </option>
            ))}
          </select>
        </div>
      </section>

      <div className="grid gap-6 xl:grid-cols-[400px_minmax(0,1fr)]">
        <section className="rounded-[28px] border border-slate-200 bg-white p-5 shadow-sm">
          <div className="space-y-4">
            {ordersQuery.isPending ? (
              <>
                <div className="h-28 animate-pulse rounded-3xl bg-slate-100" />
                <div className="h-28 animate-pulse rounded-3xl bg-slate-100" />
              </>
            ) : (
              ordersQuery.data?.items.map((order) => (
                <button
                  key={order.id}
                  type="button"
                  onClick={() => setSelectedOrderId(order.id)}
                  className={`w-full rounded-[28px] border p-4 text-left transition ${
                    selectedOrderId === order.id
                      ? "border-primary bg-blue-50"
                      : "border-slate-200 bg-slate-50 hover:border-slate-300"
                  }`}
                >
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <h3 className="text-lg font-semibold text-slate-900">{order.tool.name}</h3>
                      <p className="mt-1 text-sm text-slate-500">
                        {scope === "owner" ? order.renter.name : order.owner.name}
                      </p>
                    </div>
                    <span className="rounded-full bg-white px-3 py-1 text-xs font-semibold text-primary ring-1 ring-inset ring-blue-100">
                      {formatStatusLabel(order.status)}
                    </span>
                  </div>

                  <div className="mt-4 grid gap-2 text-sm text-slate-600">
                    <span>{formatDateTime(order.startDatetime)}</span>
                    <span>{formatCurrency(order.totalAmount)}</span>
                    <span>Delivery: {formatStatusLabel(order.deliveryStatus)}</span>
                  </div>
                </button>
              ))
            )}

            {!ordersQuery.isPending && !ordersQuery.data?.items.length && (
              <div className="rounded-[28px] border border-dashed border-slate-300 bg-slate-50 p-6 text-sm text-slate-500">
                No orders matched this view yet.
              </div>
            )}
          </div>
        </section>

        <section className="rounded-[28px] border border-slate-200 bg-white p-6 shadow-sm">
          {selectedOrderQuery.isPending ? (
            <div className="space-y-4">
              <div className="h-10 animate-pulse rounded-2xl bg-slate-100" />
              <div className="h-60 animate-pulse rounded-3xl bg-slate-100" />
            </div>
          ) : selectedOrderQuery.data ? (
            <>
              <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                <div>
                  <p className="text-sm font-semibold uppercase tracking-[0.24em] text-primary">
                    Order detail
                  </p>
                  <h3 className="mt-2 text-2xl font-bold text-slate-900">
                    {selectedOrderQuery.data.tool.name}
                  </h3>
                  <p className="mt-2 text-sm leading-6 text-slate-600">
                    {selectedOrderQuery.data.tool.description || "No description provided for this tool."}
                  </p>
                </div>

                <div className="flex flex-wrap gap-3">
                  {scope === "owner" && selectedOrderQuery.data.status === "PENDING" && (
                    <button
                      type="button"
                      onClick={() => confirmMutation.mutate(selectedOrderQuery.data!.id)}
                      disabled={confirmMutation.isPending}
                      className="inline-flex items-center gap-2 rounded-2xl bg-primary px-4 py-2.5 text-sm font-medium text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      {confirmMutation.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
                      Confirm order
                    </button>
                  )}

                  {["PENDING", "CONFIRMED"].includes(selectedOrderQuery.data.status) && (
                    <button
                      type="button"
                      onClick={() => setCancellingOrderId(selectedOrderQuery.data!.id)}
                      className="rounded-2xl border border-red-200 px-4 py-2.5 text-sm font-medium text-red-600 transition hover:bg-red-50"
                    >
                      Cancel order
                    </button>
                  )}
                </div>
              </div>

              <div className="mt-6 grid gap-6 xl:grid-cols-2">
                <article className="rounded-3xl border border-slate-200 bg-slate-50 p-5">
                  <h4 className="text-lg font-semibold text-slate-900">Booking details</h4>
                  <dl className="mt-4 space-y-3 text-sm text-slate-600">
                    <div>
                      <dt className="font-medium text-slate-500">Rental window</dt>
                      <dd className="mt-1">
                        {formatDateTime(selectedOrderQuery.data.startDatetime)} to{" "}
                        {formatDateTime(selectedOrderQuery.data.endDatetime)}
                      </dd>
                    </div>
                    <div>
                      <dt className="font-medium text-slate-500">Delivery address</dt>
                      <dd className="mt-1">{selectedOrderQuery.data.deliveryAddress}</dd>
                    </div>
                    <div>
                      <dt className="font-medium text-slate-500">Renter</dt>
                      <dd className="mt-1">
                        {selectedOrderQuery.data.renter.name} - {selectedOrderQuery.data.renter.email}
                      </dd>
                    </div>
                    <div>
                      <dt className="font-medium text-slate-500">Owner</dt>
                      <dd className="mt-1">
                        {selectedOrderQuery.data.owner.name} - {selectedOrderQuery.data.owner.email}
                      </dd>
                    </div>
                    <div>
                      <dt className="font-medium text-slate-500">Delivery status</dt>
                      <dd className="mt-1">
                        {selectedOrderQuery.data.deliveryJob
                          ? formatStatusLabel(selectedOrderQuery.data.deliveryJob.status)
                          : "Awaiting assignment"}
                      </dd>
                    </div>
                  </dl>
                </article>

                <article className="rounded-3xl border border-slate-200 bg-slate-50 p-5">
                  <h4 className="text-lg font-semibold text-slate-900">Price breakdown</h4>
                  <dl className="mt-4 space-y-3 text-sm text-slate-600">
                    <div className="flex items-center justify-between gap-3">
                      <dt>Tool price</dt>
                      <dd>{formatCurrency(selectedOrderQuery.data.toolPrice)}</dd>
                    </div>
                    <div className="flex items-center justify-between gap-3">
                      <dt>Delivery charge</dt>
                      <dd>{formatCurrency(selectedOrderQuery.data.deliveryCharge)}</dd>
                    </div>
                    <div className="flex items-center justify-between gap-3">
                      <dt>Platform fee (renter)</dt>
                      <dd>{formatCurrency(selectedOrderQuery.data.platformFeeRenter)}</dd>
                    </div>
                    <div className="flex items-center justify-between gap-3">
                      <dt>Platform fee (owner)</dt>
                      <dd>{formatCurrency(selectedOrderQuery.data.platformFeeOwner)}</dd>
                    </div>
                    <div className="flex items-center justify-between gap-3">
                      <dt>Security deposit</dt>
                      <dd>{formatCurrency(selectedOrderQuery.data.securityDeposit)}</dd>
                    </div>
                    <div className="flex items-center justify-between gap-3 border-t border-slate-200 pt-3 font-semibold text-slate-900">
                      <dt>Total</dt>
                      <dd>{formatCurrency(selectedOrderQuery.data.totalAmount)}</dd>
                    </div>
                  </dl>
                </article>
              </div>

              <article className="mt-6 rounded-3xl border border-slate-200 bg-slate-50 p-5">
                <h4 className="text-lg font-semibold text-slate-900">Timeline</h4>
                <div className="mt-4 space-y-3">
                  {selectedOrderQuery.data.timeline.map((event) => (
                    <div
                      key={`${event.type}-${event.at}`}
                      className="flex flex-col rounded-2xl border border-slate-200 bg-white px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div>
                        <p className="text-sm font-medium text-slate-900">{event.label}</p>
                        <p className="mt-1 text-xs uppercase tracking-[0.18em] text-slate-400">
                          {formatStatusLabel(event.type)}
                        </p>
                      </div>
                      <p className="mt-2 text-sm text-slate-500 sm:mt-0">
                        {formatDateTime(event.at)}
                      </p>
                    </div>
                  ))}
                </div>
              </article>

              {scope === "owner" &&
                selectedOrderQuery.data.deliveryJob?.returnConfirmationCode && (
                  <article className="mt-6 rounded-3xl border border-blue-200 bg-blue-50 p-5">
                    <h4 className="text-lg font-semibold text-slate-900">Owner return confirmation code</h4>
                    <p className="mt-2 text-sm text-slate-600">
                      Share this OTP only when the delivery agent returns the tool to you.
                    </p>
                    <p className="mt-4 text-2xl font-bold tracking-[0.32em] text-primary">
                      {selectedOrderQuery.data.deliveryJob.returnConfirmationCode}
                    </p>
                    {selectedOrderQuery.data.deliveryJob.returnOtpExpiresAt && (
                      <p className="mt-2 text-sm text-slate-500">
                        Expires {formatDateTime(selectedOrderQuery.data.deliveryJob.returnOtpExpiresAt)}
                      </p>
                    )}
                  </article>
                )}

              <div className="mt-6 grid gap-6 xl:grid-cols-[1.1fr_0.9fr]">
                <OrderChatPanel
                  orderId={selectedOrderQuery.data.id}
                  currentUserId={user!.id}
                />
                <OrderDisputePanel
                  orderId={selectedOrderQuery.data.id}
                  currentUserId={user!.id}
                />
              </div>

              {scope === "owner" && (
                <div className="mt-6">
                  <OwnerReviewPanel orderId={selectedOrderQuery.data.id} />
                </div>
              )}
            </>
          ) : (
            <div className="rounded-[28px] border border-dashed border-slate-300 bg-slate-50 p-8 text-sm text-slate-500">
              Select an order to see its full detail.
            </div>
          )}
        </section>
      </div>

      {cancellingOrderId && (
        <CancelOrderDialog
          orderId={cancellingOrderId}
          onClose={() => setCancellingOrderId(null)}
        />
      )}
    </div>
  );
}
