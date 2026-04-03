import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  createColumnHelper,
  flexRender,
  getCoreRowModel,
  useReactTable
} from "@tanstack/react-table";
import { format } from "date-fns";
import {
  Building2,
  Download,
  Eye,
  Loader2,
  Lock,
  RotateCcw,
  Search,
  ShieldCheck,
  Snowflake,
  UserX,
  X
} from "lucide-react";
import { useState } from "react";
import toast from "react-hot-toast";
import { useNavigate } from "react-router-dom";

import {
  freezeUser,
  getUserById,
  getUsers,
  type AdminUserListItem,
  unfreezeUser
} from "../../services/user.service";
import { cn, downloadCsv, kycStatusClasses, maskPhone } from "../../utils/adminUi";

const columnHelper = createColumnHelper<AdminUserListItem>();

function UserProfileModal({
  userId,
  onClose
}: {
  userId: string | null;
  onClose: () => void;
}) {
  const userQuery = useQuery({
    queryKey: ["admin", "users", userId, "profile"],
    queryFn: () => getUserById(userId!),
    enabled: Boolean(userId)
  });

  if (!userId) {
    return null;
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-gray-950/60 px-4 py-6">
      <div className="relative max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-3xl bg-white p-6 shadow-2xl dark:bg-gray-900">
        <button
          type="button"
          onClick={onClose}
          className="absolute right-4 top-4 rounded-full p-2 text-gray-500 transition hover:bg-gray-100 hover:text-gray-900 dark:hover:bg-gray-800 dark:hover:text-white"
          aria-label="Close user profile modal"
        >
          <X className="h-5 w-5" />
        </button>

        {userQuery.isPending ? (
          <div className="space-y-4">
            <div className="h-8 w-48 animate-pulse rounded bg-gray-200 dark:bg-gray-800" />
            <div className="grid gap-4 md:grid-cols-2">
              {Array.from({ length: 4 }, (_, index) => (
                <div key={index} className="h-24 animate-pulse rounded-2xl bg-gray-100 dark:bg-gray-800" />
              ))}
            </div>
          </div>
        ) : userQuery.data ? (
          <>
            <div className="flex items-center gap-4">
              <div className="flex h-14 w-14 items-center justify-center rounded-full bg-primary text-lg font-semibold text-white">
                {userQuery.data.name
                  .split(/\s+/)
                  .map((part) => part.charAt(0))
                  .join("")
                  .slice(0, 2)
                  .toUpperCase()}
              </div>
              <div>
                <h2 className="text-2xl font-semibold text-gray-900 dark:text-white">
                  {userQuery.data.name}
                </h2>
                <p className="text-sm text-gray-500 dark:text-gray-400">{userQuery.data.email}</p>
              </div>
            </div>

            <div className="mt-6 grid gap-4 md:grid-cols-2">
              <div className="rounded-2xl border border-gray-200 p-4 dark:border-gray-800">
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-gray-500 dark:text-gray-400">
                  Contact
                </p>
                <p className="mt-2 text-sm text-gray-900 dark:text-white">{userQuery.data.phone}</p>
              </div>
              <div className="rounded-2xl border border-gray-200 p-4 dark:border-gray-800">
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-gray-500 dark:text-gray-400">
                  Roles
                </p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {userQuery.data.roles.map((role) => (
                    <span
                      key={role}
                      className="rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-primary dark:bg-blue-500/10 dark:text-blue-300"
                    >
                      {role}
                    </span>
                  ))}
                </div>
              </div>
              <div className="rounded-2xl border border-gray-200 p-4 dark:border-gray-800">
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-gray-500 dark:text-gray-400">
                  Account Status
                </p>
                <p className="mt-2 text-sm font-medium text-gray-900 dark:text-white">
                  {userQuery.data.isFrozen ? "Frozen" : "Active"}
                </p>
              </div>
              <div className="rounded-2xl border border-gray-200 p-4 dark:border-gray-800">
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-gray-500 dark:text-gray-400">
                  Joined
                </p>
                <p className="mt-2 text-sm font-medium text-gray-900 dark:text-white">
                  {format(new Date(userQuery.data.createdAt), "dd MMM yyyy")}
                </p>
              </div>
            </div>

            {userQuery.data.ownerBankDetails ? (
              <div className="mt-6 rounded-2xl border border-emerald-200 bg-emerald-50/60 p-4 dark:border-emerald-500/20 dark:bg-emerald-500/10">
                <div className="flex items-start gap-3">
                  <div className="rounded-2xl bg-white p-3 text-emerald-700 shadow-sm dark:bg-gray-950 dark:text-emerald-300">
                    <Building2 className="h-5 w-5" />
                  </div>
                  <div className="flex-1">
                    <p className="text-xs font-semibold uppercase tracking-[0.18em] text-emerald-800 dark:text-emerald-300">
                      Owner payout details
                    </p>
                    <div className="mt-4 grid gap-4 md:grid-cols-2">
                      <div className="rounded-2xl bg-white p-4 dark:bg-gray-950">
                        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-gray-500 dark:text-gray-400">
                          Account holder
                        </p>
                        <p className="mt-2 text-sm font-semibold text-gray-900 dark:text-white">
                          {userQuery.data.ownerBankDetails.accountHolderName}
                        </p>
                      </div>
                      <div className="rounded-2xl bg-white p-4 dark:bg-gray-950">
                        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-gray-500 dark:text-gray-400">
                          Bank name
                        </p>
                        <p className="mt-2 text-sm font-semibold text-gray-900 dark:text-white">
                          {userQuery.data.ownerBankDetails.bankName}
                        </p>
                      </div>
                      <div className="rounded-2xl bg-white p-4 dark:bg-gray-950">
                        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-gray-500 dark:text-gray-400">
                          Account number
                        </p>
                        <p className="mt-2 text-sm font-semibold text-gray-900 dark:text-white">
                          {userQuery.data.ownerBankDetails.accountNumber}
                        </p>
                      </div>
                      <div className="rounded-2xl bg-white p-4 dark:bg-gray-950">
                        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-gray-500 dark:text-gray-400">
                          IFSC code
                        </p>
                        <p className="mt-2 text-sm font-semibold text-gray-900 dark:text-white">
                          {userQuery.data.ownerBankDetails.ifscCode}
                        </p>
                      </div>
                      <div className="rounded-2xl bg-white p-4 dark:bg-gray-950">
                        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-gray-500 dark:text-gray-400">
                          Branch
                        </p>
                        <p className="mt-2 text-sm font-semibold text-gray-900 dark:text-white">
                          {userQuery.data.ownerBankDetails.branchName ?? "Not set"}
                        </p>
                      </div>
                      <div className="rounded-2xl bg-white p-4 dark:bg-gray-950">
                        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-gray-500 dark:text-gray-400">
                          UPI ID
                        </p>
                        <p className="mt-2 text-sm font-semibold text-gray-900 dark:text-white">
                          {userQuery.data.ownerBankDetails.upiId ?? "Not set"}
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            ) : null}

            <div className="mt-6 rounded-2xl border border-gray-200 p-4 dark:border-gray-800">
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-gray-500 dark:text-gray-400">
                KYC Documents
              </p>
              <div className="mt-4 space-y-3">
                {userQuery.data.kycDocuments.length === 0 ? (
                  <p className="text-sm text-gray-500 dark:text-gray-400">No KYC documents submitted.</p>
                ) : (
                  userQuery.data.kycDocuments.map((doc) => (
                    <div key={doc.id} className="rounded-2xl bg-gray-50 p-4 dark:bg-gray-800/80">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div>
                          <p className="text-sm font-semibold text-gray-900 dark:text-white">
                            {doc.docType.replaceAll("_", " ")}
                          </p>
                          <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                            {doc.docNumberMasked ?? "Document number not available"}
                          </p>
                        </div>
                        <span
                          className={cn(
                            "rounded-full px-3 py-1 text-xs font-semibold",
                            kycStatusClasses[doc.status] ?? kycStatusClasses.NOT_SUBMITTED
                          )}
                        >
                          {doc.status}
                        </span>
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

export function UsersPage() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [search, setSearch] = useState("");
  const [role, setRole] = useState("");
  const [kycStatus, setKycStatus] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [page, setPage] = useState(1);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [profileUserId, setProfileUserId] = useState<string | null>(null);

  const usersQuery = useQuery({
    queryKey: ["admin", "users", { search, role, kycStatus, dateFrom, dateTo, page }],
    queryFn: () =>
      getUsers({
        q: search || undefined,
        role: role || undefined,
        kycStatus: kycStatus || undefined,
        dateFrom: dateFrom || undefined,
        dateTo: dateTo || undefined,
        page,
        limit: 20
      })
  });

  const toggleFreezeMutation = useMutation({
    mutationFn: async ({ userId, isFrozen }: { userId: string; isFrozen: boolean }) =>
      isFrozen ? unfreezeUser(userId) : freezeUser(userId),
    onSuccess: (_data, variables) => {
      toast.success(variables.isFrozen ? "User unfrozen" : "User frozen");
      void queryClient.invalidateQueries({ queryKey: ["admin", "users"] });
    },
    onError: () => {
      toast.error("Failed to update user status");
    }
  });

  const freezeSelectedMutation = useMutation({
    mutationFn: async (userIds: string[]) => Promise.all(userIds.map((userId) => freezeUser(userId))),
    onSuccess: () => {
      toast.success("Selected users frozen");
      setSelectedIds([]);
      void queryClient.invalidateQueries({ queryKey: ["admin", "users"] });
    },
    onError: () => {
      toast.error("Failed to freeze selected users");
    }
  });

  const rows = usersQuery.data?.items ?? [];
  const allPageRowsSelected = rows.length > 0 && rows.every((row) => selectedIds.includes(row.id));

  const columns = [
    columnHelper.display({
      id: "select",
      header: () => (
        <input
          type="checkbox"
          checked={allPageRowsSelected}
          onChange={(event) => {
            if (event.target.checked) {
              setSelectedIds(Array.from(new Set([...selectedIds, ...rows.map((row) => row.id)])));
              return;
            }

            setSelectedIds(selectedIds.filter((id) => !rows.some((row) => row.id === id)));
          }}
          className="h-4 w-4 rounded border-gray-300 text-primary focus:ring-primary"
        />
      ),
      cell: ({ row }) => (
        <input
          type="checkbox"
          checked={selectedIds.includes(row.original.id)}
          onChange={(event) => {
            setSelectedIds(
              event.target.checked
                ? Array.from(new Set([...selectedIds, row.original.id]))
                : selectedIds.filter((id) => id !== row.original.id)
            );
          }}
          className="h-4 w-4 rounded border-gray-300 text-primary focus:ring-primary"
        />
      )
    }),
    columnHelper.display({
      id: "name",
      header: "Name",
      cell: ({ row }) => (
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-full bg-primary text-sm font-semibold text-white">
            {row.original.name.split(/\s+/).map((part) => part.charAt(0)).join("").slice(0, 2).toUpperCase()}
          </div>
          <div>
            <p className="font-medium text-gray-900 dark:text-white">{row.original.name}</p>
            <p className="text-xs text-gray-500 dark:text-gray-400">
              {row.original.latestKyc?.docType?.replaceAll("_", " ") ?? "No KYC yet"}
            </p>
          </div>
        </div>
      )
    }),
    columnHelper.accessor("email", { header: "Email" }),
    columnHelper.display({
      id: "phone",
      header: "Phone",
      cell: ({ row }) => maskPhone(row.original.phone)
    }),
    columnHelper.display({
      id: "roles",
      header: "Roles",
      cell: ({ row }) => (
        <div className="flex flex-wrap gap-2">
          {row.original.roles.map((item) => (
            <span
              key={item}
              className="rounded-full bg-blue-50 px-2.5 py-1 text-xs font-semibold text-primary dark:bg-blue-500/10 dark:text-blue-300"
            >
              {item}
            </span>
          ))}
        </div>
      )
    }),
    columnHelper.display({
      id: "kycStatus",
      header: "KYC Status",
      cell: ({ row }) => (
        <span
          className={cn(
            "rounded-full px-3 py-1 text-xs font-semibold",
            kycStatusClasses[row.original.kycStatus] ?? kycStatusClasses.NOT_SUBMITTED
          )}
        >
          {row.original.kycStatus}
        </span>
      )
    }),
    columnHelper.display({
      id: "payout",
      header: "Payout",
      cell: ({ row }) =>
        row.original.roles.includes("OWNER") ? (
          <span
            className={cn(
              "rounded-full px-3 py-1 text-xs font-semibold",
              row.original.ownerPayoutReady
                ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300"
                : "bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300"
            )}
          >
            {row.original.ownerPayoutReady ? "Ready" : "Missing"}
          </span>
        ) : (
          <span className="text-xs text-gray-400 dark:text-gray-500">Not owner</span>
        )
    }),
    columnHelper.display({
      id: "accountStatus",
      header: "Account Status",
      cell: ({ row }) => (
        <span
          className={cn(
            "rounded-full px-3 py-1 text-xs font-semibold",
            row.original.isFrozen
              ? "bg-red-100 text-red-800 dark:bg-red-500/15 dark:text-red-300"
              : "bg-emerald-100 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300"
          )}
        >
          {row.original.isFrozen ? "Frozen" : "Active"}
        </span>
      )
    }),
    columnHelper.display({
      id: "joinedDate",
      header: "Joined Date",
      cell: ({ row }) => format(new Date(row.original.createdAt), "dd MMM yyyy")
    }),
    columnHelper.display({
      id: "actions",
      header: "Actions",
      cell: ({ row }) => (
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setProfileUserId(row.original.id)}
            className="rounded-xl border border-gray-200 p-2 text-gray-600 transition hover:border-primary hover:text-primary dark:border-gray-700 dark:text-gray-300"
          >
            <Eye className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => navigate("/admin/kyc")}
            disabled={!row.original.latestKyc}
            className="rounded-xl border border-gray-200 p-2 text-gray-600 transition hover:border-emerald-500 hover:text-emerald-600 disabled:cursor-not-allowed disabled:opacity-50 dark:border-gray-700 dark:text-gray-300"
          >
            <ShieldCheck className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() =>
              toggleFreezeMutation.mutate({
                userId: row.original.id,
                isFrozen: row.original.isFrozen
              })
            }
            className="rounded-xl border border-gray-200 p-2 text-gray-600 transition hover:border-red-500 hover:text-red-600 dark:border-gray-700 dark:text-gray-300"
          >
            {row.original.isFrozen ? <Lock className="h-4 w-4" /> : <Snowflake className="h-4 w-4" />}
          </button>
        </div>
      )
    })
  ];

  const table = useReactTable({
    data: rows,
    columns,
    getCoreRowModel: getCoreRowModel()
  });

  const resetFilters = () => {
    setSearch("");
    setRole("");
    setKycStatus("");
    setDateFrom("");
    setDateTo("");
    setPage(1);
    setSelectedIds([]);
  };

  return (
    <section className="py-6">
      <div className="mb-8">
        <p className="text-sm font-semibold uppercase tracking-[0.24em] text-primary">Admin Management</p>
        <h1 className="mt-2 text-3xl font-bold text-gray-900 dark:text-white">Users</h1>
        <p className="mt-2 text-sm text-gray-600 dark:text-gray-400">
          Manage accounts here, then use the dedicated KYC Review and Owner Payouts queues for moderation and settlement operations.
        </p>
      </div>

      <div className="rounded-3xl border border-gray-200 bg-white p-5 shadow-sm dark:border-gray-800 dark:bg-gray-900">
        <div className="grid gap-3 xl:grid-cols-[minmax(0,1.6fr)_repeat(4,minmax(0,1fr))]">
          <label className="relative block">
            <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
            <input
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
                setPage(1);
              }}
              placeholder="Search by name, email, or phone"
              className="w-full rounded-2xl border border-gray-200 bg-white py-3 pl-11 pr-4 text-sm outline-none transition focus:border-primary dark:border-gray-700 dark:bg-gray-950 dark:text-white"
            />
          </label>
          <select
            value={role}
            onChange={(event) => {
              setRole(event.target.value);
              setPage(1);
            }}
            className="rounded-2xl border border-gray-200 bg-white px-4 py-3 text-sm outline-none transition focus:border-primary dark:border-gray-700 dark:bg-gray-950 dark:text-white"
          >
            <option value="">All roles</option>
            <option value="ADMIN">Admin</option>
            <option value="OWNER">Owner</option>
            <option value="RENTER">Renter</option>
            <option value="DELIVERY_AGENT">Delivery Agent</option>
          </select>
          <select
            value={kycStatus}
            onChange={(event) => {
              setKycStatus(event.target.value);
              setPage(1);
            }}
            className="rounded-2xl border border-gray-200 bg-white px-4 py-3 text-sm outline-none transition focus:border-primary dark:border-gray-700 dark:bg-gray-950 dark:text-white"
          >
            <option value="">All KYC statuses</option>
            <option value="PENDING">Pending</option>
            <option value="APPROVED">Approved</option>
            <option value="REJECTED">Rejected</option>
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

        <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
          <div>
            {selectedIds.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  const idsToFreeze = rows.filter((row) => selectedIds.includes(row.id) && !row.isFrozen).map((row) => row.id);
                  if (idsToFreeze.length === 0) {
                    toast("All selected users are already frozen.");
                    return;
                  }
                  freezeSelectedMutation.mutate(idsToFreeze);
                }}
                className="inline-flex items-center gap-2 rounded-2xl bg-red-600 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-red-700"
              >
                {freezeSelectedMutation.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
                Freeze selected
              </button>
            )}
          </div>
          <button
            type="button"
            onClick={() =>
              downloadCsv(
                "borrowbox-users.csv",
                rows.map((row) => ({
                  Name: row.name,
                  Email: row.email,
                  Phone: maskPhone(row.phone),
                  Roles: row.roles.join(" | "),
                  KycStatus: row.kycStatus,
                  AccountStatus: row.isFrozen ? "Frozen" : "Active",
                  JoinedDate: format(new Date(row.createdAt), "yyyy-MM-dd")
                }))
              )
            }
            className="inline-flex items-center gap-2 rounded-2xl border border-gray-200 px-4 py-2.5 text-sm font-medium text-gray-700 transition hover:bg-gray-50 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-gray-800"
          >
            <Download className="h-4 w-4" />
            Export CSV
          </button>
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
                {usersQuery.isPending ? (
                  Array.from({ length: 6 }, (_, index) => (
                    <tr key={index}>
                      <td colSpan={columns.length} className="px-4 py-4">
                        <div className="h-12 animate-pulse rounded-2xl bg-gray-100 dark:bg-gray-800" />
                      </td>
                    </tr>
                  ))
                ) : rows.length === 0 ? (
                  <tr>
                    <td colSpan={columns.length} className="px-4 py-12">
                      <div className="flex flex-col items-center justify-center text-center">
                        <div className="flex h-14 w-14 items-center justify-center rounded-full bg-blue-50 text-primary dark:bg-blue-500/10 dark:text-blue-300">
                          <UserX className="h-6 w-6" />
                        </div>
                        <p className="mt-4 text-lg font-semibold text-gray-900 dark:text-white">No users found</p>
                        <p className="mt-2 text-sm text-gray-500 dark:text-gray-400">
                          Try widening your search or reset the current filters.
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
            Page {usersQuery.data?.page ?? 1} of {usersQuery.data?.totalPages ?? 1}
          </p>
          <div className="flex gap-3">
            <button
              type="button"
              onClick={() => setPage((current) => Math.max(current - 1, 1))}
              disabled={page === 1 || usersQuery.isPending}
              className="rounded-2xl border border-gray-200 px-4 py-2 text-sm font-medium text-gray-700 transition hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-gray-800"
            >
              Previous
            </button>
            <button
              type="button"
              onClick={() => setPage((current) => Math.min(current + 1, usersQuery.data?.totalPages ?? current))}
              disabled={page >= (usersQuery.data?.totalPages ?? 1) || usersQuery.isPending}
              className="rounded-2xl border border-gray-200 px-4 py-2 text-sm font-medium text-gray-700 transition hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-gray-800"
            >
              Next
            </button>
          </div>
        </div>
      </div>

      <UserProfileModal userId={profileUserId} onClose={() => setProfileUserId(null)} />
    </section>
  );
}
