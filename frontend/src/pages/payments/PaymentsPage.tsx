import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  createColumnHelper,
  flexRender,
  getCoreRowModel,
  useReactTable
} from "@tanstack/react-table";
import { format } from "date-fns";
import {
  AlertCircle,
  Copy,
  CreditCard,
  Eye,
  IndianRupee,
  Loader2,
  RefreshCcw,
  RotateCcw,
  Search,
  Undo2,
  Wallet,
  XCircle
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import toast from "react-hot-toast";

import {
  getAdminPayments,
  refundAdminPayment,
  type AdminPaymentItem
} from "../../services/paymentAdmin.service";
import {
  cn,
  currencyFormatter,
  paymentStatusClasses,
  paymentTypeClasses,
  truncateId
} from "../../utils/adminUi";

const columnHelper = createColumnHelper<AdminPaymentItem>();

function CopyValueButton({
  value,
  label
}: {
  value: string;
  label: string;
}) {
  return (
    <button
      type="button"
      onClick={async (event) => {
        event.stopPropagation();

        try {
          await navigator.clipboard.writeText(value);
          toast.success(`${label} copied`);
        } catch {
          toast.error(`Could not copy ${label.toLowerCase()}`);
        }
      }}
      className="rounded-xl border border-gray-200 p-2 text-gray-600 transition hover:border-primary hover:text-primary dark:border-gray-700 dark:text-gray-300"
      aria-label={`Copy ${label}`}
    >
      <Copy className="h-4 w-4" />
    </button>
  );
}

function SummaryCard({
  title,
  value,
  icon: Icon,
  tone
}: {
  title: string;
  value: string;
  icon: typeof IndianRupee;
  tone: string;
}) {
  return (
    <article className="rounded-3xl border border-gray-200 bg-white p-5 shadow-sm dark:border-gray-800 dark:bg-gray-900">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-gray-500 dark:text-gray-400">{title}</p>
          <p className="mt-4 text-3xl font-semibold text-gray-900 dark:text-white">{value}</p>
        </div>
        <div className={cn("rounded-2xl p-3", tone)}>
          <Icon className="h-5 w-5" />
        </div>
      </div>
    </article>
  );
}

function SummaryCardSkeleton() {
  return <div className="h-36 animate-pulse rounded-3xl bg-gray-200 dark:bg-gray-800" />;
}

function PaymentsTableSkeleton({ columns }: { columns: number }) {
  return (
    <>
      {Array.from({ length: 6 }, (_, index) => (
        <tr key={index}>
          <td colSpan={columns} className="px-4 py-4">
            <div className="h-12 animate-pulse rounded-2xl bg-gray-100 dark:bg-gray-800" />
          </td>
        </tr>
      ))}
    </>
  );
}

function RefundModal({
  payment,
  onClose,
  onConfirm,
  isSubmitting
}: {
  payment: AdminPaymentItem | null;
  onClose: () => void;
  onConfirm: (amount: number, reason: string) => void;
  isSubmitting: boolean;
}) {
  const [amount, setAmount] = useState("");
  const [reason, setReason] = useState("");

  useEffect(() => {
    setAmount("");
    setReason("");
  }, [payment]);

  if (!payment) {
    return null;
  }

  const maxRefundable = Math.max(payment.amount - payment.refundedAmount, 0);
  const parsedAmount = Number(amount);
  const isAmountValid =
    Number.isFinite(parsedAmount) && parsedAmount > 0 && parsedAmount <= maxRefundable;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-gray-950/60 px-4 py-6">
      <div className="w-full max-w-xl rounded-3xl bg-white p-6 shadow-2xl dark:bg-gray-900">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-sm font-semibold uppercase tracking-[0.24em] text-primary">
              Refund Payment
            </p>
            <h2 className="mt-2 text-2xl font-semibold text-gray-900 dark:text-white">
              {truncateId(payment.id)}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full p-2 text-gray-500 transition hover:bg-gray-100 hover:text-gray-900 dark:hover:bg-gray-800 dark:hover:text-white"
            aria-label="Close refund modal"
          >
            <XCircle className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-5 grid gap-4 md:grid-cols-3">
          {[
            ["Original amount", currencyFormatter.format(payment.amount)],
            ["Already refunded", currencyFormatter.format(payment.refundedAmount)],
            ["Max refundable", currencyFormatter.format(maxRefundable)]
          ].map(([label, value]) => (
            <div key={label} className="rounded-2xl border border-gray-200 p-4 dark:border-gray-800">
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-gray-500 dark:text-gray-400">
                {label}
              </p>
              <p className="mt-2 text-lg font-semibold text-gray-900 dark:text-white">{value}</p>
            </div>
          ))}
        </div>

        <div className="mt-5 space-y-4">
          <label className="block">
            <span className="text-sm font-medium text-gray-700 dark:text-gray-300">
              Refund amount (₹)
            </span>
            <input
              type="number"
              min="0"
              max={maxRefundable}
              step="0.01"
              value={amount}
              onChange={(event) => setAmount(event.target.value)}
              placeholder="Enter refund amount"
              className="mt-2 w-full rounded-2xl border border-gray-200 bg-white px-4 py-3 text-sm outline-none transition focus:border-primary dark:border-gray-700 dark:bg-gray-950 dark:text-white"
            />
            {!isAmountValid && amount !== "" && (
              <p className="mt-2 text-xs text-red-600 dark:text-red-300">
                Amount must be greater than 0 and at most {currencyFormatter.format(maxRefundable)}.
              </p>
            )}
          </label>

          <label className="block">
            <span className="text-sm font-medium text-gray-700 dark:text-gray-300">Reason</span>
            <textarea
              rows={4}
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              placeholder="Reason for refund"
              className="mt-2 w-full rounded-2xl border border-gray-200 bg-white px-4 py-3 text-sm outline-none transition focus:border-primary dark:border-gray-700 dark:bg-gray-950 dark:text-white"
            />
          </label>
        </div>

        <div className="mt-6 flex justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            className="rounded-2xl border border-gray-200 px-4 py-2.5 text-sm font-medium text-gray-700 transition hover:bg-gray-50 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-gray-800"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={!isAmountValid || reason.trim().length < 3 || isSubmitting}
            onClick={() => onConfirm(parsedAmount, reason.trim())}
            className="inline-flex items-center gap-2 rounded-2xl bg-red-600 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
            Confirm Refund
          </button>
        </div>
      </div>
    </div>
  );
}

function PaymentDetailModal({
  payment,
  onClose
}: {
  payment: AdminPaymentItem | null;
  onClose: () => void;
}) {
  if (!payment) {
    return null;
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-gray-950/60 px-4 py-6">
      <div className="w-full max-w-2xl rounded-3xl bg-white p-6 shadow-2xl dark:bg-gray-900">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-sm font-semibold uppercase tracking-[0.24em] text-primary">
              Payment Detail
            </p>
            <h2 className="mt-2 text-2xl font-semibold text-gray-900 dark:text-white">
              {truncateId(payment.id)}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full p-2 text-gray-500 transition hover:bg-gray-100 hover:text-gray-900 dark:hover:bg-gray-800 dark:hover:text-white"
            aria-label="Close payment detail modal"
          >
            <XCircle className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-6 grid gap-4 md:grid-cols-2">
          {[
            ["Payment ID", payment.id],
            ["User", `${payment.userName} (${payment.userEmail})`],
            ["Order ID", payment.orderId ?? "Not linked"],
            ["Type", payment.type],
            ["Gateway Status", payment.status],
            ["Amount", currencyFormatter.format(payment.amount)],
            ["Refunded", currencyFormatter.format(payment.refundedAmount)],
            ["Gateway Order", payment.razorpayOrderId ?? "Not available"],
            ["Created At", format(new Date(payment.createdAt), "dd MMM yyyy, hh:mm a")],
            ["Completed At", payment.completedAt ? format(new Date(payment.completedAt), "dd MMM yyyy, hh:mm a") : "Pending"],
            ["Refund Reason", payment.refundReason ?? "No refund reason"],
            ["Currency", payment.currency]
          ].map(([label, value]) => (
            <div key={label} className="rounded-2xl border border-gray-200 p-4 dark:border-gray-800">
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-gray-500 dark:text-gray-400">
                {label}
              </p>
              <p className="mt-2 break-words text-sm font-medium text-gray-900 dark:text-white">
                {value}
              </p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function PaymentsPage() {
  const queryClient = useQueryClient();
  const [status, setStatus] = useState("");
  const [type, setType] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [userSearch, setUserSearch] = useState("");
  const [page, setPage] = useState(1);
  const [detailPayment, setDetailPayment] = useState<AdminPaymentItem | null>(null);
  const [refundPayment, setRefundPayment] = useState<AdminPaymentItem | null>(null);

  const paymentsQuery = useQuery({
    queryKey: ["admin", "payments", { status, type, dateFrom, dateTo, userSearch, page }],
    queryFn: () =>
      getAdminPayments({
        status: status || undefined,
        type: type || undefined,
        dateFrom: dateFrom && dateTo ? dateFrom : undefined,
        dateTo: dateFrom && dateTo ? dateTo : undefined,
        userSearch: userSearch || undefined,
        page,
        limit: 12
      })
  });

  const refundMutation = useMutation({
    mutationFn: ({ paymentId, amount, reason }: { paymentId: string; amount: number; reason: string }) =>
      refundAdminPayment(paymentId, amount, reason),
    onSuccess: () => {
      toast.success("Refund initiated");
      setRefundPayment(null);
      void queryClient.invalidateQueries({ queryKey: ["admin", "payments"] });
      void queryClient.invalidateQueries({ queryKey: ["dashboard", "recent-transactions"] });
    },
    onError: (error: unknown) => {
      const message =
        error instanceof Error ? error.message : "Failed to initiate refund";
      toast.error(message);
    }
  });

  const rows = paymentsQuery.data?.items ?? [];

  const columns = useMemo(
    () => [
      columnHelper.display({
        id: "paymentId",
        header: "Payment ID",
        cell: ({ row }) => (
          <div className="flex items-center gap-2">
            <span className="font-medium text-primary">{truncateId(row.original.id)}</span>
            <CopyValueButton value={row.original.id} label="Payment ID" />
          </div>
        )
      }),
      columnHelper.display({
        id: "user",
        header: "User",
        cell: ({ row }) => (
          <div>
            <p className="font-medium text-gray-900 dark:text-white">{row.original.userName}</p>
            <p className="text-xs text-gray-500 dark:text-gray-400">{row.original.userEmail}</p>
          </div>
        )
      }),
      columnHelper.display({
        id: "orderId",
        header: "Order ID",
        cell: ({ row }) =>
          row.original.orderId ? (
            <div className="flex items-center gap-2">
              <span className="text-gray-700 dark:text-gray-200">
                {truncateId(row.original.orderId)}
              </span>
              <CopyValueButton value={row.original.orderId} label="Order ID" />
            </div>
          ) : (
            <span className="text-gray-400 dark:text-gray-500">No order</span>
          )
      }),
      columnHelper.display({
        id: "type",
        header: "Type",
        cell: ({ row }) => (
          <span
            className={cn(
              "rounded-full px-3 py-1 text-xs font-semibold",
              paymentTypeClasses[row.original.type] ?? "bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300"
            )}
          >
            {row.original.type}
          </span>
        )
      }),
      columnHelper.display({
        id: "amount",
        header: "Amount (₹)",
        cell: ({ row }) => (
          <div>
            <p className="font-semibold text-gray-900 dark:text-white">
              {currencyFormatter.format(row.original.amount)}
            </p>
            {row.original.refundedAmount > 0 && (
              <p className="text-xs text-gray-500 dark:text-gray-400">
                Refunded {currencyFormatter.format(row.original.refundedAmount)}
              </p>
            )}
          </div>
        )
      }),
      columnHelper.display({
        id: "status",
        header: "Gateway Status",
        cell: ({ row }) => (
          <span
            className={cn(
              "rounded-full px-3 py-1 text-xs font-semibold",
              paymentStatusClasses[row.original.status] ?? "bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300"
            )}
          >
            {row.original.status}
          </span>
        )
      }),
      columnHelper.display({
        id: "date",
        header: "Date",
        cell: ({ row }) => format(new Date(row.original.createdAt), "dd MMM yyyy, hh:mm a")
      }),
      columnHelper.display({
        id: "actions",
        header: "Actions",
        cell: ({ row }) => {
          const maxRefundable = Math.max(row.original.amount - row.original.refundedAmount, 0);
          const canRefund =
            row.original.type !== "REFUND" &&
            (row.original.status === "SUCCESS" || row.original.status === "REFUNDED") &&
            maxRefundable > 0;

          return canRefund ? (
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setDetailPayment(row.original)}
                className="inline-flex items-center gap-2 rounded-2xl border border-gray-200 px-3 py-2 text-sm font-medium text-gray-700 transition hover:border-primary hover:text-primary dark:border-gray-700 dark:text-gray-300"
              >
                <Eye className="h-4 w-4" />
                View
              </button>
              <button
                type="button"
                onClick={() => setRefundPayment(row.original)}
                className="inline-flex items-center gap-2 rounded-2xl border border-red-200 px-3 py-2 text-sm font-medium text-red-600 transition hover:bg-red-50 dark:border-red-500/20 dark:hover:bg-red-500/10"
              >
                <Undo2 className="h-4 w-4" />
                Refund
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setDetailPayment(row.original)}
              className="inline-flex items-center gap-2 rounded-2xl border border-gray-200 px-3 py-2 text-sm font-medium text-gray-700 transition hover:border-primary hover:text-primary dark:border-gray-700 dark:text-gray-300"
            >
              <Eye className="h-4 w-4" />
              View
            </button>
          );
        }
      })
    ],
    []
  );

  const table = useReactTable({
    data: rows,
    columns,
    getCoreRowModel: getCoreRowModel()
  });

  const resetFilters = () => {
    setStatus("");
    setType("");
    setDateFrom("");
    setDateTo("");
    setUserSearch("");
    setPage(1);
  };

  return (
    <section className="py-6">
      <div className="mb-8">
        <p className="text-sm font-semibold uppercase tracking-[0.24em] text-primary">
          Finance Control
        </p>
        <h1 className="mt-2 text-3xl font-bold text-gray-900 dark:text-white">Payments</h1>
        <p className="mt-2 text-sm text-gray-600 dark:text-gray-400">
          Review gateway activity, reconcile refunds, and monitor platform collections.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {paymentsQuery.isPending ? (
          Array.from({ length: 4 }, (_, index) => <SummaryCardSkeleton key={index} />)
        ) : (
          <>
            <SummaryCard
              title="Total Collected"
              value={currencyFormatter.format(paymentsQuery.data?.summary.totalCollected ?? 0)}
              icon={IndianRupee}
              tone="bg-emerald-50 text-emerald-600 dark:bg-emerald-500/10 dark:text-emerald-300"
            />
            <SummaryCard
              title="Total Refunded"
              value={currencyFormatter.format(paymentsQuery.data?.summary.totalRefunded ?? 0)}
              icon={Undo2}
              tone="bg-red-50 text-red-600 dark:bg-red-500/10 dark:text-red-300"
            />
            <SummaryCard
              title="Platform Net"
              value={currencyFormatter.format(paymentsQuery.data?.summary.platformNet ?? 0)}
              icon={Wallet}
              tone="bg-blue-50 text-primary dark:bg-blue-500/10 dark:text-blue-300"
            />
            <SummaryCard
              title="Failed Payments"
              value={String(paymentsQuery.data?.summary.failedPayments ?? 0)}
              icon={AlertCircle}
              tone="bg-amber-50 text-amber-600 dark:bg-amber-500/10 dark:text-amber-300"
            />
          </>
        )}
      </div>

      <div className="mt-6 rounded-3xl border border-gray-200 bg-white p-5 shadow-sm dark:border-gray-800 dark:bg-gray-900">
        <div className="grid gap-3 xl:grid-cols-[repeat(2,minmax(0,1fr))_repeat(2,minmax(0,0.9fr))_auto]">
          <label className="relative block">
            <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
            <input
              value={userSearch}
              onChange={(event) => {
                setUserSearch(event.target.value);
                setPage(1);
              }}
              placeholder="Search by user name or email"
              className="w-full rounded-2xl border border-gray-200 bg-white py-3 pl-11 pr-4 text-sm outline-none transition focus:border-primary dark:border-gray-700 dark:bg-gray-950 dark:text-white"
            />
          </label>

          <select
            value={status}
            onChange={(event) => {
              setStatus(event.target.value);
              setPage(1);
            }}
            className="rounded-2xl border border-gray-200 bg-white px-4 py-3 text-sm outline-none transition focus:border-primary dark:border-gray-700 dark:bg-gray-950 dark:text-white"
          >
            <option value="">All statuses</option>
            <option value="SUCCESS">SUCCESS</option>
            <option value="FAILED">FAILED</option>
            <option value="REFUNDED">REFUNDED</option>
            <option value="PENDING">PENDING</option>
          </select>

          <select
            value={type}
            onChange={(event) => {
              setType(event.target.value);
              setPage(1);
            }}
            className="rounded-2xl border border-gray-200 bg-white px-4 py-3 text-sm outline-none transition focus:border-primary dark:border-gray-700 dark:bg-gray-950 dark:text-white"
          >
            <option value="">All payment types</option>
            <option value="ADVANCE">ADVANCE</option>
            <option value="DEPOSIT">DEPOSIT</option>
            <option value="PENALTY">PENALTY</option>
            <option value="REFUND">REFUND</option>
            <option value="SUBSCRIPTION">SUBSCRIPTION</option>
          </select>

          <input
            type="date"
            value={dateFrom}
            onChange={(event) => {
              setDateFrom(event.target.value);
              setPage(1);
            }}
            className="rounded-2xl border border-gray-200 bg-white px-4 py-3 text-sm outline-none transition focus:border-primary dark:border-gray-700 dark:bg-gray-950 dark:text-white"
          />

          <div className="flex gap-3">
            <input
              type="date"
              value={dateTo}
              onChange={(event) => {
                setDateTo(event.target.value);
                setPage(1);
              }}
              className="min-w-0 flex-1 rounded-2xl border border-gray-200 bg-white px-4 py-3 text-sm outline-none transition focus:border-primary dark:border-gray-700 dark:bg-gray-950 dark:text-white"
            />
            <button
              type="button"
              onClick={resetFilters}
              className="inline-flex items-center gap-2 rounded-2xl border border-gray-200 px-4 py-3 text-sm font-medium text-gray-700 transition hover:bg-gray-50 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-gray-800"
            >
              <RotateCcw className="h-4 w-4" />
              Reset
            </button>
          </div>
        </div>

        <div className="mt-6 overflow-hidden rounded-3xl border border-gray-200 dark:border-gray-800">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200 dark:divide-gray-800">
              <thead className="bg-gray-50 dark:bg-gray-950">
                {table.getHeaderGroups().map((headerGroup) => (
                  <tr key={headerGroup.id}>
                    {headerGroup.headers.map((header) => (
                      <th
                        key={header.id}
                        className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-[0.18em] text-gray-500 dark:text-gray-400"
                      >
                        {header.isPlaceholder
                          ? null
                          : flexRender(header.column.columnDef.header, header.getContext())}
                      </th>
                    ))}
                  </tr>
                ))}
              </thead>
              <tbody className="divide-y divide-gray-200 dark:divide-gray-800">
                {paymentsQuery.isPending ? (
                  <PaymentsTableSkeleton columns={columns.length} />
                ) : rows.length === 0 ? (
                  <tr>
                    <td colSpan={columns.length} className="px-4 py-14">
                      <div className="flex flex-col items-center justify-center text-center">
                        <div className="flex h-14 w-14 items-center justify-center rounded-full bg-blue-50 text-primary dark:bg-blue-500/10 dark:text-blue-300">
                          <CreditCard className="h-6 w-6" />
                        </div>
                        <p className="mt-4 text-lg font-semibold text-gray-900 dark:text-white">
                          No payments found
                        </p>
                        <p className="mt-2 text-sm text-gray-500 dark:text-gray-400">
                          Try widening the filters or reset the current search.
                        </p>
                        <button
                          type="button"
                          onClick={resetFilters}
                          className="mt-4 inline-flex items-center gap-2 rounded-2xl border border-gray-200 px-4 py-2 text-sm font-medium text-gray-700 transition hover:bg-gray-50 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-gray-800"
                        >
                          <RefreshCcw className="h-4 w-4" />
                          Reset filters
                        </button>
                      </div>
                    </td>
                  </tr>
                ) : (
                  table.getRowModel().rows.map((row) => (
                    <tr key={row.id} className="transition hover:bg-blue-50/60 dark:hover:bg-blue-500/10">
                      {row.getVisibleCells().map((cell) => (
                        <td key={cell.id} className="px-4 py-4 align-top text-sm text-gray-600 dark:text-gray-300">
                          {flexRender(cell.column.columnDef.cell, cell.getContext())}
                        </td>
                      ))}
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div className="mt-5 flex items-center justify-between">
          <p className="text-sm text-gray-500 dark:text-gray-400">
            Page {paymentsQuery.data?.page ?? 1} of {paymentsQuery.data?.totalPages ?? 1}
          </p>
          <div className="flex gap-3">
            <button
              type="button"
              onClick={() => setPage((current) => Math.max(current - 1, 1))}
              disabled={page === 1 || paymentsQuery.isPending}
              className="rounded-2xl border border-gray-200 px-4 py-2 text-sm font-medium text-gray-700 transition hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-gray-800"
            >
              Previous
            </button>
            <button
              type="button"
              onClick={() =>
                setPage((current) => Math.min(current + 1, paymentsQuery.data?.totalPages ?? current))
              }
              disabled={page >= (paymentsQuery.data?.totalPages ?? 1) || paymentsQuery.isPending}
              className="rounded-2xl border border-gray-200 px-4 py-2 text-sm font-medium text-gray-700 transition hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-gray-800"
            >
              Next
            </button>
          </div>
        </div>
      </div>

      <RefundModal
        payment={refundPayment}
        onClose={() => setRefundPayment(null)}
        isSubmitting={refundMutation.isPending}
        onConfirm={(amount, reason) => {
          if (!refundPayment) {
            return;
          }

          refundMutation.mutate({
            paymentId: refundPayment.id,
            amount,
            reason
          });
        }}
      />
      <PaymentDetailModal payment={detailPayment} onClose={() => setDetailPayment(null)} />
    </section>
  );
}
