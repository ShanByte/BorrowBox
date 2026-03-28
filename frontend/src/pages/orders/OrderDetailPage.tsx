import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { format } from "date-fns";
import {
  AlertTriangle,
  ArrowLeft,
  Banknote,
  CheckCircle2,
  CircleDot,
  CreditCard,
  FileWarning,
  Loader2,
  Package,
  ShieldAlert,
  Truck
} from "lucide-react";
import { useEffect, useMemo } from "react";
import { useForm } from "react-hook-form";
import toast from "react-hot-toast";
import { useNavigate, useParams } from "react-router-dom";
import { z } from "zod";

import {
  getOrderById,
  initiateRefund,
  resolveDispute,
  type AdminOrderDetail
} from "../../services/orderAdmin.service";
import { cn, currencyFormatter, deliveryStatusClasses, orderStatusClasses } from "../../utils/adminUi";

const disputeSchema = z.object({
  resolution: z.enum(["RENTER", "OWNER"]),
  notes: z.string().trim().min(10, "Notes must be at least 10 characters.")
});

const refundSchema = z.object({
  paymentId: z.string().trim().min(1, "Select a payment."),
  amount: z.coerce.number().positive("Refund amount must be greater than zero."),
  reason: z.string().trim().optional()
});

type TimelineMeta = {
  actor: string;
  icon: typeof CircleDot;
  tone: string;
};

function getTimelineMeta(type: string, label: string): TimelineMeta {
  const lowerLabel = label.toLowerCase();

  if (type === "ORDER_CREATED") {
    return {
      actor: "Renter",
      icon: Package,
      tone: "border-blue-200 bg-blue-50 text-blue-700 dark:border-blue-500/20 dark:bg-blue-500/10 dark:text-blue-300"
    };
  }

  if (type === "ORDER_CONFIRMED") {
    return {
      actor: "Owner",
      icon: CheckCircle2,
      tone: "border-indigo-200 bg-indigo-50 text-indigo-700 dark:border-indigo-500/20 dark:bg-indigo-500/10 dark:text-indigo-300"
    };
  }

  if (type.startsWith("DELIVERY")) {
    return {
      actor: "Delivery Ops",
      icon: Truck,
      tone: "border-sky-200 bg-sky-50 text-sky-700 dark:border-sky-500/20 dark:bg-sky-500/10 dark:text-sky-300"
    };
  }

  if (type === "PAYMENT") {
    return {
      actor: lowerLabel.includes("refund") ? "Admin / Gateway" : "Renter / Gateway",
      icon: CreditCard,
      tone: "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/20 dark:bg-emerald-500/10 dark:text-emerald-300"
    };
  }

  if (type === "ORDER_DISPUTED") {
    return {
      actor: "Escalation",
      icon: ShieldAlert,
      tone: "border-orange-200 bg-orange-50 text-orange-700 dark:border-orange-500/20 dark:bg-orange-500/10 dark:text-orange-300"
    };
  }

  return {
    actor: type === "ORDER_CANCELLED" ? "Renter / Owner" : "System",
    icon: type === "ORDER_CANCELLED" ? AlertTriangle : CheckCircle2,
    tone:
      type === "ORDER_CANCELLED"
        ? "border-red-200 bg-red-50 text-red-700 dark:border-red-500/20 dark:bg-red-500/10 dark:text-red-300"
        : "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/20 dark:bg-emerald-500/10 dark:text-emerald-300"
  };
}

function buildSummaryItems(order: AdminOrderDetail) {
  return [
    ["Order ID", order.id],
    ["Tool", order.tool.name],
    ["Status", order.status],
    ["Delivery Status", order.deliveryJob?.status ?? "UNASSIGNED"],
    ["Renter", `${order.renter.name} (${order.renter.email})`],
    ["Owner", `${order.owner.name} (${order.owner.email})`],
    ["Rental Start", format(new Date(order.startDatetime), "dd MMM yyyy, hh:mm a")],
    ["Rental End", format(new Date(order.endDatetime), "dd MMM yyyy, hh:mm a")],
    ["Delivery Address", order.deliveryAddress],
    ["Tool Price", currencyFormatter.format(order.toolPrice)],
    ["Delivery Charge", currencyFormatter.format(order.deliveryCharge)],
    ["Renter Fee", currencyFormatter.format(order.platformFeeRenter)],
    ["Owner Fee", currencyFormatter.format(order.platformFeeOwner)],
    ["Security Deposit", currencyFormatter.format(order.securityDeposit)],
    ["Penalty", currencyFormatter.format(order.penaltyAmount)],
    ["Total Amount", currencyFormatter.format(order.totalAmount)],
    ["Cancellation Reason", order.cancellationReason ?? "Not cancelled"]
  ];
}

export function OrderDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const orderQuery = useQuery({
    queryKey: ["admin", "orders", id],
    queryFn: () => getOrderById(id!),
    enabled: Boolean(id)
  });

  const order = orderQuery.data;
  const refundablePayments = useMemo(
    () =>
      (order?.payments ?? []).filter(
        (payment) =>
          (payment.status === "SUCCESS" || payment.status === "REFUNDED") &&
          payment.amount - payment.refundedAmount > 0
      ),
    [order?.payments]
  );

  const disputeForm = useForm<z.infer<typeof disputeSchema>>({
    resolver: zodResolver(disputeSchema),
    defaultValues: { resolution: "RENTER", notes: "" }
  });

  const refundForm = useForm<z.infer<typeof refundSchema>>({
    resolver: zodResolver(refundSchema),
    defaultValues: { paymentId: "", amount: 0, reason: "" }
  });

  useEffect(() => {
    if (!refundablePayments.length) {
      refundForm.reset({ paymentId: "", amount: 0, reason: "" });
      return;
    }

    const [firstPayment] = refundablePayments;
    refundForm.reset({
      paymentId: firstPayment.id,
      amount: Number((firstPayment.amount - firstPayment.refundedAmount).toFixed(2)),
      reason: ""
    });
  }, [refundForm, refundablePayments]);

  const resolveDisputeMutation = useMutation({
    mutationFn: (values: z.infer<typeof disputeSchema>) =>
      resolveDispute(id!, values.resolution, values.notes),
    onSuccess: () => {
      toast.success("Dispute resolved");
      void queryClient.invalidateQueries({ queryKey: ["admin", "orders"] });
      void queryClient.invalidateQueries({ queryKey: ["admin", "orders", id] });
    },
    onError: () => {
      toast.error("Failed to resolve dispute");
    }
  });

  const refundMutation = useMutation({
    mutationFn: async (values: z.infer<typeof refundSchema>) => {
      const payment = refundablePayments.find((item) => item.id === values.paymentId);
      if (!payment) {
        throw new Error("Select a valid payment.");
      }

      const maxRefundable = payment.amount - payment.refundedAmount;
      if (values.amount > maxRefundable) {
        throw new Error("Refund amount exceeds refundable balance.");
      }

      return initiateRefund(values.paymentId, values.amount, values.reason || undefined);
    },
    onSuccess: () => {
      toast.success("Refund initiated");
      void queryClient.invalidateQueries({ queryKey: ["admin", "orders"] });
      void queryClient.invalidateQueries({ queryKey: ["admin", "orders", id] });
    },
    onError: (error) => {
      toast.error(error instanceof Error ? error.message : "Failed to initiate refund");
    }
  });

  const selectedPaymentId = refundForm.watch("paymentId");
  const selectedPayment =
    refundablePayments.find((payment) => payment.id === selectedPaymentId) ?? refundablePayments[0] ?? null;
  const maxRefundable = selectedPayment
    ? Number((selectedPayment.amount - selectedPayment.refundedAmount).toFixed(2))
    : 0;

  if (orderQuery.isPending) {
    return (
      <section className="py-6">
        <div className="space-y-4">
          <div className="h-48 animate-pulse rounded-3xl bg-gray-100 dark:bg-gray-800" />
          <div className="grid gap-4 xl:grid-cols-[1.35fr_minmax(0,1fr)]">
            <div className="h-96 animate-pulse rounded-3xl bg-gray-100 dark:bg-gray-800" />
            <div className="h-96 animate-pulse rounded-3xl bg-gray-100 dark:bg-gray-800" />
          </div>
        </div>
      </section>
    );
  }

  if (!order) {
    return (
      <section className="py-6">
        <div className="rounded-3xl border border-red-200 bg-red-50 p-6 text-red-700 dark:border-red-500/20 dark:bg-red-500/10 dark:text-red-200">
          <p className="font-semibold">We could not load this order.</p>
        </div>
      </section>
    );
  }

  return (
    <section className="py-6">
      <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
        <div>
          <button
            type="button"
            onClick={() => navigate("/orders")}
            className="inline-flex items-center gap-2 rounded-2xl border border-gray-200 px-4 py-2 text-sm font-medium text-gray-700 transition hover:bg-gray-50 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-gray-800"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to orders
          </button>
          <p className="mt-5 text-sm font-semibold uppercase tracking-[0.24em] text-primary">Admin Management</p>
          <h1 className="mt-2 text-3xl font-bold text-gray-900 dark:text-white">Order Detail</h1>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <span
            className={cn(
              "rounded-full px-4 py-2 text-sm font-semibold",
              orderStatusClasses[order.status] ?? orderStatusClasses.PENDING
            )}
          >
            {order.status}
          </span>
          <span
            className={cn(
              "rounded-full px-4 py-2 text-sm font-semibold",
              deliveryStatusClasses[order.deliveryJob?.status ?? "UNASSIGNED"] ?? deliveryStatusClasses.UNASSIGNED
            )}
          >
            {order.deliveryJob?.status ?? "UNASSIGNED"}
          </span>
        </div>
      </div>

      <div className="space-y-6">
        <div className="rounded-3xl border border-gray-200 bg-white p-6 shadow-sm dark:border-gray-800 dark:bg-gray-900">
          <p className="text-sm font-semibold uppercase tracking-[0.24em] text-primary">Order Summary</p>
          <div className="mt-5 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {buildSummaryItems(order).map(([label, value]) => (
              <div key={label} className="rounded-2xl border border-gray-200 p-4 dark:border-gray-800">
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-gray-500 dark:text-gray-400">
                  {label}
                </p>
                <p className="mt-2 text-sm leading-6 text-gray-900 dark:text-white">{value}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="grid gap-6 xl:grid-cols-[1.35fr_minmax(0,1fr)]">
          <div className="space-y-6">
            <div className="rounded-3xl border border-gray-200 bg-white p-6 shadow-sm dark:border-gray-800 dark:bg-gray-900">
              <p className="text-sm font-semibold uppercase tracking-[0.24em] text-primary">Timeline</p>
              <div className="mt-6 space-y-5">
                {order.timeline.map((event, index) => {
                  const meta = getTimelineMeta(event.type, event.label);
                  const Icon = meta.icon;

                  return (
                    <div key={`${event.type}-${event.at}-${index}`} className="relative flex gap-4">
                      {index < order.timeline.length - 1 && (
                        <div className="absolute left-[22px] top-12 h-[calc(100%-8px)] w-px bg-gray-200 dark:bg-gray-700" />
                      )}
                      <div className={cn("relative flex h-11 w-11 flex-none items-center justify-center rounded-2xl border", meta.tone)}>
                        <Icon className="h-5 w-5" />
                      </div>
                      <div className="min-w-0 flex-1 rounded-2xl border border-gray-200 p-4 dark:border-gray-800">
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div>
                            <p className="text-sm font-semibold text-gray-900 dark:text-white">{event.label}</p>
                            <p className="mt-1 text-xs uppercase tracking-[0.16em] text-gray-500 dark:text-gray-400">
                              Actor: {meta.actor}
                            </p>
                          </div>
                          <p className="text-sm text-gray-500 dark:text-gray-400">
                            {format(new Date(event.at), "dd MMM yyyy, hh:mm a")}
                          </p>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="space-y-6">
            <div className="overflow-hidden rounded-3xl border border-gray-200 bg-white shadow-sm dark:border-gray-800 dark:bg-gray-900">
              {order.tool.images[0]?.url ? (
                <img src={order.tool.images[0].url} alt={order.tool.name} className="h-64 w-full object-cover" />
              ) : (
                <div className="flex h-64 items-center justify-center bg-gray-100 text-sm text-gray-500 dark:bg-gray-800 dark:text-gray-400">
                  No tool image available
                </div>
              )}
              <div className="p-5">
                <p className="text-sm font-semibold uppercase tracking-[0.24em] text-primary">Tool Snapshot</p>
                <h2 className="mt-2 text-xl font-semibold text-gray-900 dark:text-white">{order.tool.name}</h2>
                <p className="mt-2 text-sm leading-6 text-gray-600 dark:text-gray-300">
                  {order.tool.description ?? "No description available for this tool."}
                </p>
              </div>
            </div>

            <div className="rounded-3xl border border-gray-200 bg-white p-6 shadow-sm dark:border-gray-800 dark:bg-gray-900">
              <p className="text-sm font-semibold uppercase tracking-[0.24em] text-primary">Payments</p>
              <div className="mt-5 space-y-3">
                {order.payments.length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-gray-300 p-4 text-sm text-gray-500 dark:border-gray-700 dark:text-gray-400">
                    No payments recorded for this order yet.
                  </div>
                ) : (
                  order.payments.map((payment) => (
                    <div key={payment.id} className="rounded-2xl border border-gray-200 p-4 dark:border-gray-800">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div>
                          <div className="flex items-center gap-2">
                            <CreditCard className="h-4 w-4 text-primary" />
                            <p className="text-sm font-semibold text-gray-900 dark:text-white">{payment.type}</p>
                          </div>
                          <p className="mt-2 text-xs text-gray-500 dark:text-gray-400">
                            {format(new Date(payment.initiatedAt), "dd MMM yyyy, hh:mm a")}
                          </p>
                        </div>
                        <div className="text-right">
                          <p className="text-lg font-semibold text-gray-900 dark:text-white">
                            {currencyFormatter.format(payment.amount)}
                          </p>
                          <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                            Refunded: {currencyFormatter.format(payment.refundedAmount)}
                          </p>
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>

            {order.status === "DISPUTED" && (
              <div className="rounded-3xl border border-orange-200 bg-white p-6 shadow-sm dark:border-orange-500/20 dark:bg-gray-900">
                <div className="flex items-start gap-3">
                  <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-orange-50 text-orange-600 dark:bg-orange-500/10 dark:text-orange-300">
                    <FileWarning className="h-5 w-5" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold uppercase tracking-[0.24em] text-orange-600 dark:text-orange-300">
                      Dispute Panel
                    </p>
                    <h2 className="mt-2 text-xl font-semibold text-gray-900 dark:text-white">Resolve dispute</h2>
                  </div>
                </div>

                <form
                  className="mt-5 space-y-4"
                  onSubmit={disputeForm.handleSubmit((values) => resolveDisputeMutation.mutate(values))}
                >
                  <div className="space-y-3">
                    <label className="flex items-center gap-3 rounded-2xl border border-gray-200 p-4 dark:border-gray-800">
                      <input
                        type="radio"
                        value="RENTER"
                        {...disputeForm.register("resolution")}
                        className="h-4 w-4 border-gray-300 text-primary focus:ring-primary"
                      />
                      <span className="text-sm text-gray-700 dark:text-gray-300">Resolve in favour of Renter</span>
                    </label>
                    <label className="flex items-center gap-3 rounded-2xl border border-gray-200 p-4 dark:border-gray-800">
                      <input
                        type="radio"
                        value="OWNER"
                        {...disputeForm.register("resolution")}
                        className="h-4 w-4 border-gray-300 text-primary focus:ring-primary"
                      />
                      <span className="text-sm text-gray-700 dark:text-gray-300">Resolve in favour of Owner</span>
                    </label>
                  </div>

                  <div>
                    <textarea
                      rows={5}
                      placeholder="Add resolution notes"
                      {...disputeForm.register("notes")}
                      className="w-full rounded-2xl border border-gray-200 bg-white px-4 py-3 text-sm outline-none transition focus:border-primary dark:border-gray-700 dark:bg-gray-950 dark:text-white"
                    />
                    {disputeForm.formState.errors.notes && (
                      <p className="mt-2 text-sm text-red-600">{disputeForm.formState.errors.notes.message}</p>
                    )}
                  </div>

                  <button
                    type="submit"
                    disabled={resolveDisputeMutation.isPending}
                    className="inline-flex items-center gap-2 rounded-2xl bg-orange-600 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-orange-700 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {resolveDisputeMutation.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
                    Resolve Dispute
                  </button>
                </form>
              </div>
            )}

            <div className="rounded-3xl border border-gray-200 bg-white p-6 shadow-sm dark:border-gray-800 dark:bg-gray-900">
              <div className="flex items-start gap-3">
                <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600 dark:bg-emerald-500/10 dark:text-emerald-300">
                  <Banknote className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-sm font-semibold uppercase tracking-[0.24em] text-primary">Refund Panel</p>
                  <h2 className="mt-2 text-xl font-semibold text-gray-900 dark:text-white">Initiate refund</h2>
                </div>
              </div>

              {refundablePayments.length === 0 ? (
                <div className="mt-5 rounded-2xl border border-dashed border-gray-300 p-4 text-sm text-gray-500 dark:border-gray-700 dark:text-gray-400">
                  No refundable payments are available for this order.
                </div>
              ) : (
                <form
                  className="mt-5 space-y-4"
                  onSubmit={refundForm.handleSubmit((values) => refundMutation.mutate(values))}
                >
                  <select
                    {...refundForm.register("paymentId")}
                    className="w-full rounded-2xl border border-gray-200 bg-white px-4 py-3 text-sm outline-none transition focus:border-primary dark:border-gray-700 dark:bg-gray-950 dark:text-white"
                  >
                    {refundablePayments.map((payment) => (
                      <option key={payment.id} value={payment.id}>
                        {payment.type} | {payment.status} | {currencyFormatter.format(payment.amount)}
                      </option>
                    ))}
                  </select>

                  <div className="rounded-2xl border border-gray-200 bg-gray-50 p-4 dark:border-gray-800 dark:bg-gray-950">
                    <p className="text-sm text-gray-600 dark:text-gray-300">
                      Max refundable amount:{" "}
                      <span className="font-semibold text-gray-900 dark:text-white">
                        {currencyFormatter.format(maxRefundable)}
                      </span>
                    </p>
                  </div>

                  <input
                    type="number"
                    min="0"
                    max={maxRefundable}
                    step="0.01"
                    {...refundForm.register("amount")}
                    className="w-full rounded-2xl border border-gray-200 bg-white px-4 py-3 text-sm outline-none transition focus:border-primary dark:border-gray-700 dark:bg-gray-950 dark:text-white"
                  />
                  {refundForm.formState.errors.amount && (
                    <p className="text-sm text-red-600">{refundForm.formState.errors.amount.message}</p>
                  )}

                  <textarea
                    rows={4}
                    placeholder="Optional note for the refund"
                    {...refundForm.register("reason")}
                    className="w-full rounded-2xl border border-gray-200 bg-white px-4 py-3 text-sm outline-none transition focus:border-primary dark:border-gray-700 dark:bg-gray-950 dark:text-white"
                  />

                  <button
                    type="submit"
                    disabled={refundMutation.isPending}
                    className="inline-flex items-center gap-2 rounded-2xl bg-emerald-600 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {refundMutation.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
                    Initiate Refund
                  </button>
                </form>
              )}
            </div>

            {order.penaltyAmount > 0 && (
              <div className="rounded-3xl border border-red-200 bg-red-50 p-5 dark:border-red-500/20 dark:bg-red-500/10">
                <div className="flex items-start gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-white text-red-600 dark:bg-gray-900 dark:text-red-300">
                    <AlertTriangle className="h-5 w-5" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-red-700 dark:text-red-300">Penalty applied</p>
                    <p className="mt-2 text-sm text-red-700/90 dark:text-red-200">
                      This order currently includes a penalty of {currencyFormatter.format(order.penaltyAmount)}.
                    </p>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
