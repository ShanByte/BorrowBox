import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  createColumnHelper,
  flexRender,
  getCoreRowModel,
  useReactTable
} from "@tanstack/react-table";
import { format } from "date-fns";
import {
  Check,
  LayoutGrid,
  List,
  Loader2,
  Pencil,
  Search,
  X
} from "lucide-react";
import { useEffect, useState } from "react";
import toast from "react-hot-toast";

import {
  approveTool,
  getAdminToolById,
  getAdminTools,
  getToolCategories,
  rejectTool,
  type AdminToolListItem
} from "../../services/toolAdmin.service";
import { approvalStatusClasses, cn, currencyFormatter } from "../../utils/adminUi";
import { EditToolModal } from "./EditToolModal";

const VIEW_STORAGE_KEY = "admin-tools-view";
const columnHelper = createColumnHelper<AdminToolListItem>();

function ToolDetailModal({
  toolId,
  onClose
}: {
  toolId: string | null;
  onClose: () => void;
}) {
  const [imageIndex, setImageIndex] = useState(0);
  const toolQuery = useQuery({
    queryKey: ["admin", "tools", toolId],
    queryFn: () => getAdminToolById(toolId!),
    enabled: Boolean(toolId)
  });

  useEffect(() => {
    setImageIndex(0);
  }, [toolId]);

  if (!toolId) {
    return null;
  }

  const tool = toolQuery.data;
  const activeImage = tool?.images[imageIndex] ?? null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-gray-950/60 px-4 py-6">
      <div className="relative max-h-[90vh] w-full max-w-5xl overflow-y-auto rounded-3xl bg-white p-6 shadow-2xl dark:bg-gray-900">
        <button
          type="button"
          onClick={onClose}
          className="absolute right-4 top-4 rounded-full p-2 text-gray-500 transition hover:bg-gray-100 hover:text-gray-900 dark:hover:bg-gray-800 dark:hover:text-white"
          aria-label="Close tool detail modal"
        >
          <X className="h-5 w-5" />
        </button>

        {toolQuery.isPending ? (
          <div className="space-y-4">
            <div className="h-8 w-56 animate-pulse rounded bg-gray-200 dark:bg-gray-800" />
            <div className="h-72 animate-pulse rounded-3xl bg-gray-100 dark:bg-gray-800" />
          </div>
        ) : tool ? (
          <>
            <div className="mb-6">
              <p className="text-sm font-semibold uppercase tracking-[0.24em] text-primary">
                Tool Detail
              </p>
              <h2 className="mt-2 text-2xl font-semibold text-gray-900 dark:text-white">
                {tool.name}
              </h2>
            </div>

            <div className="grid gap-6 xl:grid-cols-[1.2fr_minmax(0,1fr)]">
              <div>
                <div className="overflow-hidden rounded-3xl bg-gray-100 dark:bg-gray-800">
                  {activeImage ? (
                    <img
                      src={activeImage.url}
                      alt={tool.name}
                      className="h-80 w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-80 items-center justify-center text-sm text-gray-500 dark:text-gray-400">
                      No image available
                    </div>
                  )}
                </div>
                {tool.images.length > 1 && (
                  <div className="mt-3 flex gap-3 overflow-x-auto">
                    {tool.images.map((image, index) => (
                      <button
                        key={image.id}
                        type="button"
                        onClick={() => setImageIndex(index)}
                        className={cn(
                          "overflow-hidden rounded-2xl border-2 transition",
                          index === imageIndex
                            ? "border-primary"
                            : "border-transparent hover:border-gray-300 dark:hover:border-gray-700"
                        )}
                      >
                        <img src={image.url} alt={`${tool.name} ${index + 1}`} className="h-16 w-20 object-cover" />
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div className="space-y-4">
                <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-1">
                  {[
                    ["Owner", tool.owner.name],
                    ["Category", tool.category.name],
                    ["City", tool.city],
                    ["Price / Day", currencyFormatter.format(tool.priceDaily)],
                    ["Availability", tool.isAvailable ? "Available" : "Unavailable"],
                    ["Status", tool.approvalStatus]
                  ].map(([label, value]) => (
                    <div key={label} className="rounded-2xl border border-gray-200 p-4 dark:border-gray-800">
                      <p className="text-xs font-semibold uppercase tracking-[0.18em] text-gray-500 dark:text-gray-400">
                        {label}
                      </p>
                      <p className="mt-2 text-sm font-medium text-gray-900 dark:text-white">{value}</p>
                    </div>
                  ))}
                </div>
                <div className="rounded-2xl border border-gray-200 p-4 dark:border-gray-800">
                  <p className="text-xs font-semibold uppercase tracking-[0.18em] text-gray-500 dark:text-gray-400">
                    Description
                  </p>
                  <p className="mt-2 text-sm leading-6 text-gray-700 dark:text-gray-300">
                    {tool.description ?? "No description available."}
                  </p>
                </div>
              </div>
            </div>

            <div className="mt-6 rounded-2xl border border-gray-200 p-4 dark:border-gray-800">
              <p className="text-lg font-semibold text-gray-900 dark:text-white">Booking History</p>
              <div className="mt-4 space-y-3">
                {tool.bookingHistory.length === 0 ? (
                  <p className="text-sm text-gray-500 dark:text-gray-400">No bookings recorded yet.</p>
                ) : (
                  tool.bookingHistory.map((booking) => (
                    <div key={booking.id} className="rounded-2xl bg-gray-50 p-4 dark:bg-gray-800/80">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div>
                          <p className="text-sm font-semibold text-gray-900 dark:text-white">
                            {booking.renter.name}
                          </p>
                          <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                            {format(new Date(booking.startDatetime), "dd MMM")} to{" "}
                            {format(new Date(booking.endDatetime), "dd MMM yyyy")}
                          </p>
                        </div>
                        <div className="text-right">
                          <p className="text-sm font-semibold text-gray-900 dark:text-white">
                            {currencyFormatter.format(booking.totalAmount)}
                          </p>
                          <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                            {booking.status}
                          </p>
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </>
        ) : null}
      </div>
    </div>
  );
}

function RejectModal({
  tool,
  onClose,
  onSubmit,
  isSubmitting
}: {
  tool: AdminToolListItem | null;
  onClose: () => void;
  onSubmit: (reason: string) => void;
  isSubmitting: boolean;
}) {
  const [reason, setReason] = useState("");

  useEffect(() => {
    setReason(tool?.rejectionReason ?? "");
  }, [tool]);

  if (!tool) {
    return null;
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-gray-950/60 px-4 py-6">
      <div className="w-full max-w-lg rounded-3xl bg-white p-6 shadow-2xl dark:bg-gray-900">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-sm font-semibold uppercase tracking-[0.24em] text-primary">Reject Tool</p>
            <h2 className="mt-2 text-2xl font-semibold text-gray-900 dark:text-white">
              {tool.name}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full p-2 text-gray-500 transition hover:bg-gray-100 hover:text-gray-900 dark:hover:bg-gray-800 dark:hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <textarea
          value={reason}
          onChange={(event) => setReason(event.target.value)}
          rows={4}
          placeholder="Explain why this listing is being rejected"
          className="mt-5 w-full rounded-2xl border border-gray-200 bg-white px-4 py-3 text-sm outline-none transition focus:border-primary dark:border-gray-700 dark:bg-gray-950 dark:text-white"
        />
        <div className="mt-5 flex justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            className="rounded-2xl border border-gray-200 px-4 py-2 text-sm font-medium text-gray-700 transition hover:bg-gray-50 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-gray-800"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={reason.trim().length < 10 || isSubmitting}
            onClick={() => onSubmit(reason.trim())}
            className="inline-flex items-center gap-2 rounded-2xl bg-red-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
            Reject Tool
          </button>
        </div>
      </div>
    </div>
  );
}

export function ToolsPage() {
  const queryClient = useQueryClient();
  const [viewMode, setViewMode] = useState<"grid" | "table">(() => {
    const stored = window.localStorage.getItem(VIEW_STORAGE_KEY);
    return stored === "table" ? "table" : "grid";
  });
  const [search, setSearch] = useState("");
  const [approvalStatus, setApprovalStatus] = useState("");
  const [city, setCity] = useState("");
  const [availability, setAvailability] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [page, setPage] = useState(1);
  const [detailToolId, setDetailToolId] = useState<string | null>(null);
  const [editingToolId, setEditingToolId] = useState<string | null>(null);
  const [rejectingTool, setRejectingTool] = useState<AdminToolListItem | null>(null);

  useEffect(() => {
    window.localStorage.setItem(VIEW_STORAGE_KEY, viewMode);
  }, [viewMode]);

  const toolsQuery = useQuery({
    queryKey: ["admin", "tools", { search, approvalStatus, city, availability, categoryId, page }],
    queryFn: () =>
      getAdminTools({
        q: search || undefined,
        approvalStatus: approvalStatus || undefined,
        city: city || undefined,
        categoryId: categoryId || undefined,
        isAvailable:
          availability === ""
            ? undefined
            : availability === "available"
              ? true
              : false,
        page,
        limit: 12
      })
  });
  const categoriesQuery = useQuery({
    queryKey: ["tool-categories"],
    queryFn: getToolCategories
  });

  const approveMutation = useMutation({
    mutationFn: (toolId: string) => approveTool(toolId),
    onSuccess: () => {
      toast.success("Tool approved");
      void queryClient.invalidateQueries({ queryKey: ["admin", "tools"] });
    },
    onError: () => {
      toast.error("Failed to approve tool");
    }
  });

  const rejectMutation = useMutation({
    mutationFn: ({ toolId, reason }: { toolId: string; reason: string }) => rejectTool(toolId, reason),
    onSuccess: () => {
      toast.success("Tool rejected");
      setRejectingTool(null);
      void queryClient.invalidateQueries({ queryKey: ["admin", "tools"] });
    },
    onError: () => {
      toast.error("Failed to reject tool");
    }
  });

  const tools = toolsQuery.data?.items ?? [];
  const categoryOptions = categoriesQuery.data ?? Array.from(
    new Map(tools.map((tool) => [tool.category.id, tool.category])).values()
  );

  const columns = [
    columnHelper.display({
      id: "image",
      header: "Image",
      cell: ({ row }) => (
        row.original.primaryImage ? (
          <img src={row.original.primaryImage} alt={row.original.name} className="h-12 w-16 rounded-xl object-cover" />
        ) : (
          <div className="flex h-12 w-16 items-center justify-center rounded-xl bg-gray-100 text-xs text-gray-500 dark:bg-gray-800 dark:text-gray-400">
            No image
          </div>
        )
      )
    }),
    columnHelper.display({
      id: "name",
      header: "Tool Name",
      cell: ({ row }) => (
        <button
          type="button"
          onClick={() => setDetailToolId(row.original.id)}
          className="font-medium text-primary transition hover:text-blue-700"
        >
          {row.original.name}
        </button>
      )
    }),
    columnHelper.display({
      id: "owner",
      header: "Owner",
      cell: ({ row }) => row.original.owner.name
    }),
    columnHelper.display({
      id: "category",
      header: "Category",
      cell: ({ row }) => row.original.category.name
    }),
    columnHelper.display({
      id: "priceDaily",
      header: "Price / Day",
      cell: ({ row }) => currencyFormatter.format(row.original.priceDaily)
    }),
    columnHelper.display({
      id: "city",
      header: "City",
      cell: ({ row }) => row.original.city
    }),
    columnHelper.display({
      id: "status",
      header: "Status",
      cell: ({ row }) => (
        <span
          className={cn(
            "rounded-full px-3 py-1 text-xs font-semibold",
            approvalStatusClasses[row.original.approvalStatus] ?? approvalStatusClasses.PENDING
          )}
        >
          {row.original.approvalStatus}
        </span>
      )
    }),
    columnHelper.display({
      id: "created",
      header: "Created",
      cell: ({ row }) => format(new Date(row.original.createdAt), "dd MMM yyyy")
    }),
    columnHelper.display({
      id: "actions",
      header: "Actions",
      cell: ({ row }) => (
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => approveMutation.mutate(row.original.id)}
            className="rounded-xl border border-emerald-200 p-2 text-emerald-600 transition hover:bg-emerald-50 dark:border-emerald-500/20 dark:hover:bg-emerald-500/10"
          >
            <Check className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => setRejectingTool(row.original)}
            className="rounded-xl border border-red-200 p-2 text-red-600 transition hover:bg-red-50 dark:border-red-500/20 dark:hover:bg-red-500/10"
          >
            <X className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => setEditingToolId(row.original.id)}
            className="rounded-xl border border-gray-200 p-2 text-gray-700 transition hover:bg-gray-50 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-gray-800"
          >
            <Pencil className="h-4 w-4" />
          </button>
        </div>
      )
    })
  ];

  const table = useReactTable({
    data: tools,
    columns,
    getCoreRowModel: getCoreRowModel()
  });

  return (
    <section className="py-6">
      <div className="mb-8">
        <p className="text-sm font-semibold uppercase tracking-[0.24em] text-primary">Admin Management</p>
        <h1 className="mt-2 text-3xl font-bold text-gray-900 dark:text-white">Tools</h1>
        <p className="mt-2 text-sm text-gray-600 dark:text-gray-400">
          Review new listings, switch between grid and table view, and inspect booking history.
        </p>
      </div>

      <div className="rounded-3xl border border-gray-200 bg-white p-5 shadow-sm dark:border-gray-800 dark:bg-gray-900">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="grid flex-1 gap-3 xl:grid-cols-[minmax(0,1.5fr)_repeat(4,minmax(0,1fr))]">
            <label className="relative block">
              <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
              <input
                value={search}
                onChange={(event) => {
                  setSearch(event.target.value);
                  setPage(1);
                }}
                placeholder="Search tools"
                className="w-full rounded-2xl border border-gray-200 bg-white py-3 pl-11 pr-4 text-sm outline-none transition focus:border-primary dark:border-gray-700 dark:bg-gray-950 dark:text-white"
              />
            </label>
            <select
              value={categoryId}
              onChange={(event) => {
                setCategoryId(event.target.value);
                setPage(1);
              }}
              className="rounded-2xl border border-gray-200 bg-white px-4 py-3 text-sm outline-none transition focus:border-primary dark:border-gray-700 dark:bg-gray-950 dark:text-white"
            >
              <option value="">All categories</option>
              {categoryOptions.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.name}
                </option>
              ))}
            </select>
            <select
              value={approvalStatus}
              onChange={(event) => {
                setApprovalStatus(event.target.value);
                setPage(1);
              }}
              className="rounded-2xl border border-gray-200 bg-white px-4 py-3 text-sm outline-none transition focus:border-primary dark:border-gray-700 dark:bg-gray-950 dark:text-white"
            >
              <option value="">All statuses</option>
              <option value="PENDING">Pending</option>
              <option value="APPROVED">Approved</option>
              <option value="REJECTED">Rejected</option>
            </select>
            <input
              value={city}
              onChange={(event) => {
                setCity(event.target.value);
                setPage(1);
              }}
              placeholder="City"
              className="rounded-2xl border border-gray-200 bg-white px-4 py-3 text-sm outline-none transition focus:border-primary dark:border-gray-700 dark:bg-gray-950 dark:text-white"
            />
            <select
              value={availability}
              onChange={(event) => {
                setAvailability(event.target.value);
                setPage(1);
              }}
              className="rounded-2xl border border-gray-200 bg-white px-4 py-3 text-sm outline-none transition focus:border-primary dark:border-gray-700 dark:bg-gray-950 dark:text-white"
            >
              <option value="">All availability</option>
              <option value="available">Available</option>
              <option value="unavailable">Unavailable</option>
            </select>
          </div>

          <div className="flex items-center gap-2 rounded-2xl border border-gray-200 p-1 dark:border-gray-700">
            <button
              type="button"
              onClick={() => setViewMode("grid")}
              className={cn(
                "rounded-2xl px-3 py-2 text-sm font-medium transition",
                viewMode === "grid"
                  ? "bg-primary text-white"
                  : "text-gray-600 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-gray-800"
              )}
            >
              <LayoutGrid className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode("table")}
              className={cn(
                "rounded-2xl px-3 py-2 text-sm font-medium transition",
                viewMode === "table"
                  ? "bg-primary text-white"
                  : "text-gray-600 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-gray-800"
              )}
            >
              <List className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="mt-6">
          {toolsQuery.isPending ? (
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {Array.from({ length: 6 }, (_, index) => (
                <div key={index} className="h-64 animate-pulse rounded-3xl bg-gray-100 dark:bg-gray-800" />
              ))}
            </div>
          ) : viewMode === "grid" ? (
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {tools.map((tool) => (
                <article
                  key={tool.id}
                  className="overflow-hidden rounded-3xl border border-gray-200 bg-white shadow-sm dark:border-gray-800 dark:bg-gray-950"
                >
                  {tool.primaryImage ? (
                    <img src={tool.primaryImage} alt={tool.name} className="h-44 w-full object-cover" />
                  ) : (
                    <div className="flex h-44 items-center justify-center bg-gray-100 text-sm text-gray-500 dark:bg-gray-800 dark:text-gray-400">
                      No image available
                    </div>
                  )}
                  <div className="p-5">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <h2 className="text-lg font-semibold text-gray-900 dark:text-white">{tool.name}</h2>
                        <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">{tool.owner.name}</p>
                      </div>
                      <span
                        className={cn(
                          "rounded-full px-3 py-1 text-xs font-semibold",
                          approvalStatusClasses[tool.approvalStatus] ?? approvalStatusClasses.PENDING
                        )}
                      >
                        {tool.approvalStatus}
                      </span>
                    </div>
                    <div className="mt-4 flex flex-wrap gap-2">
                      <span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-primary dark:bg-blue-500/10 dark:text-blue-300">
                        {tool.category.name}
                      </span>
                    </div>
                    <p className="mt-4 text-lg font-semibold text-gray-900 dark:text-white">
                      {currencyFormatter.format(tool.priceDaily)} / day
                    </p>
                    <div className="mt-5 flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => approveMutation.mutate(tool.id)}
                        className="inline-flex items-center gap-2 rounded-2xl bg-emerald-600 px-3 py-2 text-sm font-medium text-white transition hover:bg-emerald-700"
                      >
                        <Check className="h-4 w-4" />
                        Approve
                      </button>
                      <button
                        type="button"
                        onClick={() => setRejectingTool(tool)}
                        className="inline-flex items-center gap-2 rounded-2xl bg-red-600 px-3 py-2 text-sm font-medium text-white transition hover:bg-red-700"
                      >
                        <X className="h-4 w-4" />
                        Reject
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingToolId(tool.id)}
                        className="inline-flex items-center gap-2 rounded-2xl border border-gray-200 px-3 py-2 text-sm font-medium text-gray-700 transition hover:bg-gray-50 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-gray-800"
                      >
                        <Pencil className="h-4 w-4" />
                        Edit
                      </button>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <div className="overflow-hidden rounded-3xl border border-gray-200 dark:border-gray-800">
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
                    {tools.map((row) => (
                      <tr key={row.id} className="transition hover:bg-blue-50/60 dark:hover:bg-blue-500/10">
                        {table.getRowModel().rows.find((item) => item.original.id === row.id)?.getVisibleCells().map((cell) => (
                          <td key={cell.id} className="px-4 py-4 text-sm text-gray-600 dark:text-gray-300">
                            {flexRender(cell.column.columnDef.cell, cell.getContext())}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>

        <div className="mt-5 flex items-center justify-between">
          <p className="text-sm text-gray-500 dark:text-gray-400">
            Page {toolsQuery.data?.page ?? 1} of {toolsQuery.data?.totalPages ?? 1}
          </p>
          <div className="flex gap-3">
            <button
              type="button"
              onClick={() => setPage((current) => Math.max(current - 1, 1))}
              disabled={page === 1 || toolsQuery.isPending}
              className="rounded-2xl border border-gray-200 px-4 py-2 text-sm font-medium text-gray-700 transition hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-gray-800"
            >
              Previous
            </button>
            <button
              type="button"
              onClick={() => setPage((current) => Math.min(current + 1, toolsQuery.data?.totalPages ?? current))}
              disabled={page >= (toolsQuery.data?.totalPages ?? 1) || toolsQuery.isPending}
              className="rounded-2xl border border-gray-200 px-4 py-2 text-sm font-medium text-gray-700 transition hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-gray-800"
            >
              Next
            </button>
          </div>
        </div>
      </div>

      <ToolDetailModal toolId={detailToolId} onClose={() => setDetailToolId(null)} />
      <EditToolModal toolId={editingToolId} onClose={() => setEditingToolId(null)} />
      <RejectModal
        tool={rejectingTool}
        onClose={() => setRejectingTool(null)}
        isSubmitting={rejectMutation.isPending}
        onSubmit={(reason) => {
          if (!rejectingTool) {
            return;
          }

          rejectMutation.mutate({ toolId: rejectingTool.id, reason });
        }}
      />
    </section>
  );
}
