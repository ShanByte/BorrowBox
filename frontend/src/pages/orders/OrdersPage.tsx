import { useQuery } from "@tanstack/react-query";
import {
  createColumnHelper,
  flexRender,
  getCoreRowModel,
  useReactTable
} from "@tanstack/react-table";
import { differenceInHours, format } from "date-fns";
import {
  Copy,
  ExternalLink,
  RotateCcw,
  Search,
  ShoppingBag
} from "lucide-react";
import { useMemo, useState } from "react";
import toast from "react-hot-toast";
import { useNavigate } from "react-router-dom";

import {
  getOrders,
  type AdminOrderListItem
} from "../../services/orderAdmin.service";
import {
  cn,
  currencyFormatter,
  deliveryStatusClasses,
  orderStatusClasses,
  truncateId
} from "../../utils/adminUi";

const STATUS_OPTIONS = [
  "PENDING",
  "CONFIRMED",
  "ACTIVE",
  "COMPLETED",
  "CANCELLED",
  "DISPUTED"
] as const;

const columnHelper = createColumnHelper<AdminOrderListItem>();

function formatDuration(start: string, end: string) {
  const startDate = new Date(start);
  const endDate = new Date(end);
  const totalHours = Math.max(differenceInHours(endDate, startDate), 1);
  const days = Math.floor(totalHours / 24);
  const hours = totalHours % 24;

  if (days > 0 && hours > 0) {
    return `${days}d ${hours}h`;
  }

  if (days > 0) {
    return `${days}d`;
  }

  return `${hours}h`;
}

function CopyOrderIdButton({ value }: { value: string }) {
  return (
    <button
      type="button"
      onClick={async (event) => {
        event.stopPropagation();

        try {
          await navigator.clipboard.writeText(value);
          toast.success("Order ID copied");
        } catch {
          toast.error("Could not copy order ID");
        }
      }}
      className="rounded-xl border border-gray-200 p-2 text-gray-600 transition hover:border-primary hover:text-primary dark:border-gray-700 dark:text-gray-300"
      aria-label="Copy order ID"
    >
      <Copy className="h-4 w-4" />
    </button>
  );
}

export function OrdersPage() {
  const navigate = useNavigate();
  const [statuses, setStatuses] = useState<string[]>([]);
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [renterSearch, setRenterSearch] = useState("");
  const [toolSearch, setToolSearch] = useState("");
  const [page, setPage] = useState(1);

  const ordersQuery = useQuery({
    queryKey: ["admin", "orders", { statuses, dateFrom, dateTo, renterSearch, toolSearch, page }],
    queryFn: () =>
      getOrders({
        statuses: statuses.length > 0 ? statuses : undefined,
        dateFrom: dateFrom || undefined,
        dateTo: dateTo || undefined,
        renterSearch: renterSearch || undefined,
        toolSearch: toolSearch || undefined,
        page,
        limit: 20
      })
  });

  const rows = ordersQuery.data?.items ?? [];

  const columns = useMemo(
    () => [
      columnHelper.display({
        id: "orderId",
        header: "Order ID",
        cell: ({ row }) => (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={(event) => {
                event.stopPropagation();
                navigate(`/orders/${row.original.id}`);
              }}
              className="font-medium text-primary transition hover:text-blue-700"
            >
              {truncateId(row.original.id)}
            </button>
            <CopyOrderIdButton value={row.original.id} />
          </div>
        )
      }),
      columnHelper.display({
        id: "tool",
        header: "Tool",
        cell: ({ row }) => (
          <div className="flex items-center gap-3">
            {row.original.tool.image ? (
              <img
                src={row.original.tool.image}
                alt={row.original.tool.name}
                className="h-12 w-16 rounded-xl object-cover"
              />
            ) : (
              <div className="flex h-12 w-16 items-center justify-center rounded-xl bg-gray-100 text-xs text-gray-500 dark:bg-gray-800 dark:text-gray-400">
                No image
              </div>
            )}
            <div>
              <p className="font-medium text-gray-900 dark:text-white">{row.original.tool.name}</p>
              <p className="text-xs text-gray-500 dark:text-gray-400">Qty {row.original.quantity}</p>
            </div>
          </div>
        )
      }),
      columnHelper.display({
        id: "renter",
        header: "Renter",
        cell: ({ row }) => row.original.renter.name
      }),
      columnHelper.display({
        id: "owner",
        header: "Owner",
        cell: ({ row }) => row.original.owner.name
      }),
      columnHelper.display({
        id: "duration",
        header: "Duration",
        cell: ({ row }) => (
          <div>
            <p className="font-medium text-gray-900 dark:text-white">
              {formatDuration(row.original.startDatetime, row.original.endDatetime)}
            </p>
            <p className="text-xs text-gray-500 dark:text-gray-400">
              {format(new Date(row.original.startDatetime), "dd MMM")} to{" "}
              {format(new Date(row.original.endDatetime), "dd MMM yyyy")}
            </p>
          </div>
        )
      }),
      columnHelper.display({
        id: "total",
        header: "Total (INR)",
        cell: ({ row }) => currencyFormatter.format(row.original.totalAmount)
      }),
      columnHelper.display({
        id: "status",
        header: "Status",
        cell: ({ row }) => (
          <span
            className={cn(
              "rounded-full px-3 py-1 text-xs font-semibold",
              orderStatusClasses[row.original.status] ?? orderStatusClasses.PENDING
            )}
          >
            {row.original.status}
          </span>
        )
      }),
      columnHelper.display({
        id: "deliveryStatus",
        header: "Delivery Status",
        cell: ({ row }) => (
          <span
            className={cn(
              "rounded-full px-3 py-1 text-xs font-semibold",
              deliveryStatusClasses[row.original.deliveryStatus] ?? deliveryStatusClasses.UNASSIGNED
            )}
          >
            {row.original.deliveryStatus}
          </span>
        )
      }),
      columnHelper.display({
        id: "createdAt",
        header: "Created Date",
        cell: ({ row }) => format(new Date(row.original.createdAt), "dd MMM yyyy")
      }),
      columnHelper.display({
        id: "actions",
        header: "Actions",
        cell: ({ row }) => (
          <button
            type="button"
            onClick={(event) => {
              event.stopPropagation();
              navigate(`/orders/${row.original.id}`);
            }}
            className="inline-flex items-center gap-2 rounded-2xl border border-gray-200 px-3 py-2 text-sm font-medium text-gray-700 transition hover:border-primary hover:text-primary dark:border-gray-700 dark:text-gray-300"
          >
            <ExternalLink className="h-4 w-4" />
            View
          </button>
        )
      })
    ],
    [navigate]
  );

  const table = useReactTable({
    data: rows,
    columns,
    getCoreRowModel: getCoreRowModel()
  });

  const toggleStatus = (status: string) => {
    setStatuses((current) =>
      current.includes(status)
        ? current.filter((item) => item !== status)
        : [...current, status]
    );
    setPage(1);
  };

  const resetFilters = () => {
    setStatuses([]);
    setDateFrom("");
    setDateTo("");
    setRenterSearch("");
    setToolSearch("");
    setPage(1);
  };

  return (
    <section className="py-6">
      <div className="mb-8">
        <p className="text-sm font-semibold uppercase tracking-[0.24em] text-primary">Admin Management</p>
        <h1 className="mt-2 text-3xl font-bold text-gray-900 dark:text-white">Orders</h1>
        <p className="mt-2 text-sm text-gray-600 dark:text-gray-400">
          Track order flow, inspect delivery status, and jump into disputes or refunds.
        </p>
      </div>

      <div className="rounded-3xl border border-gray-200 bg-white p-5 shadow-sm dark:border-gray-800 dark:bg-gray-900">
        <div className="grid gap-3 xl:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)_repeat(2,minmax(0,1fr))]">
          <details className="group relative">
            <summary className="flex cursor-pointer list-none items-center justify-between rounded-2xl border border-gray-200 bg-white px-4 py-3 text-sm text-gray-700 transition hover:border-primary dark:border-gray-700 dark:bg-gray-950 dark:text-gray-300">
              <span>
                {statuses.length > 0 ? `${statuses.length} status selected` : "All statuses"}
              </span>
              <span className="text-xs text-gray-400 transition group-open:rotate-180">▼</span>
            </summary>
            <div className="absolute z-20 mt-2 w-full min-w-[220px] rounded-2xl border border-gray-200 bg-white p-3 shadow-xl dark:border-gray-700 dark:bg-gray-950">
              <div className="space-y-2">
                {STATUS_OPTIONS.map((status) => (
                  <label key={status} className="flex items-center gap-3 rounded-xl px-2 py-2 text-sm text-gray-700 transition hover:bg-gray-50 dark:text-gray-300 dark:hover:bg-gray-800">
                    <input
                      type="checkbox"
                      checked={statuses.includes(status)}
                      onChange={() => toggleStatus(status)}
                      className="h-4 w-4 rounded border-gray-300 text-primary focus:ring-primary"
                    />
                    <span>{status}</span>
                  </label>
                ))}
              </div>
            </div>
          </details>

          <div className="grid gap-3 md:grid-cols-2">
            <input
              type="date"
              value={dateFrom}
              onChange={(event) => {
                setDateFrom(event.target.value);
                setPage(1);
              }}
              className="rounded-2xl border border-gray-200 bg-white px-4 py-3 text-sm outline-none transition focus:border-primary dark:border-gray-700 dark:bg-gray-950 dark:text-white"
            />
            <input
              type="date"
              value={dateTo}
              onChange={(event) => {
                setDateTo(event.target.value);
                setPage(1);
              }}
              className="rounded-2xl border border-gray-200 bg-white px-4 py-3 text-sm outline-none transition focus:border-primary dark:border-gray-700 dark:bg-gray-950 dark:text-white"
            />
          </div>

          <label className="relative block">
            <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
            <input
              value={renterSearch}
              onChange={(event) => {
                setRenterSearch(event.target.value);
                setPage(1);
              }}
              placeholder="Search renter"
              className="w-full rounded-2xl border border-gray-200 bg-white py-3 pl-11 pr-4 text-sm outline-none transition focus:border-primary dark:border-gray-700 dark:bg-gray-950 dark:text-white"
            />
          </label>

          <div className="flex gap-3">
            <label className="relative block min-w-0 flex-1">
              <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
              <input
                value={toolSearch}
                onChange={(event) => {
                  setToolSearch(event.target.value);
                  setPage(1);
                }}
                placeholder="Search tool"
                className="w-full rounded-2xl border border-gray-200 bg-white py-3 pl-11 pr-4 text-sm outline-none transition focus:border-primary dark:border-gray-700 dark:bg-gray-950 dark:text-white"
              />
            </label>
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
                        {header.isPlaceholder ? null : flexRender(header.column.columnDef.header, header.getContext())}
                      </th>
                    ))}
                  </tr>
                ))}
              </thead>
              <tbody className="divide-y divide-gray-200 dark:divide-gray-800">
                {ordersQuery.isPending ? (
                  Array.from({ length: 6 }, (_, index) => (
                    <tr key={index}>
                      <td colSpan={columns.length} className="px-4 py-4">
                        <div className="h-12 animate-pulse rounded-2xl bg-gray-100 dark:bg-gray-800" />
                      </td>
                    </tr>
                  ))
                ) : rows.length === 0 ? (
                  <tr>
                    <td colSpan={columns.length} className="px-4 py-14">
                      <div className="flex flex-col items-center justify-center text-center">
                        <div className="flex h-14 w-14 items-center justify-center rounded-full bg-blue-50 text-primary dark:bg-blue-500/10 dark:text-blue-300">
                          <ShoppingBag className="h-6 w-6" />
                        </div>
                        <p className="mt-4 text-lg font-semibold text-gray-900 dark:text-white">No orders found</p>
                        <p className="mt-2 text-sm text-gray-500 dark:text-gray-400">
                          Try widening the filters or reset the current search.
                        </p>
                        <button
                          type="button"
                          onClick={resetFilters}
                          className="mt-4 inline-flex items-center gap-2 rounded-2xl border border-gray-200 px-4 py-2 text-sm font-medium text-gray-700 transition hover:bg-gray-50 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-gray-800"
                        >
                          <RotateCcw className="h-4 w-4" />
                          Reset filters
                        </button>
                      </div>
                    </td>
                  </tr>
                ) : (
                  table.getRowModel().rows.map((row) => (
                    <tr
                      key={row.id}
                      onClick={() => navigate(`/orders/${row.original.id}`)}
                      className="cursor-pointer transition hover:bg-blue-50/60 dark:hover:bg-blue-500/10"
                    >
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
            Page {ordersQuery.data?.page ?? 1} of {ordersQuery.data?.totalPages ?? 1}
          </p>
          <div className="flex gap-3">
            <button
              type="button"
              onClick={() => setPage((current) => Math.max(current - 1, 1))}
              disabled={page === 1 || ordersQuery.isPending}
              className="rounded-2xl border border-gray-200 px-4 py-2 text-sm font-medium text-gray-700 transition hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-gray-800"
            >
              Previous
            </button>
            <button
              type="button"
              onClick={() => setPage((current) => Math.min(current + 1, ordersQuery.data?.totalPages ?? current))}
              disabled={page >= (ordersQuery.data?.totalPages ?? 1) || ordersQuery.isPending}
              className="rounded-2xl border border-gray-200 px-4 py-2 text-sm font-medium text-gray-700 transition hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-gray-800"
            >
              Next
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
