import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { format } from "date-fns";
import {
  Building2,
  Eye,
  RotateCcw,
  Search,
  X
} from "lucide-react";

import { getAdminOwnerPayouts, getUserById } from "../../services/user.service";
import { cn, currencyFormatter, maskPhone } from "../../utils/adminUi";

function SummaryCard({
  title,
  value,
  tone
}: {
  title: string;
  value: string;
  tone: string;
}) {
  return (
    <article className="rounded-3xl border border-gray-200 bg-white p-5 shadow-sm dark:border-gray-800 dark:bg-gray-900">
      <p className="text-sm font-medium text-gray-500 dark:text-gray-400">{title}</p>
      <p className={cn("mt-4 text-3xl font-semibold", tone)}>{value}</p>
    </article>
  );
}

function OwnerPayoutDetailModal({
  userId,
  onClose
}: {
  userId: string | null;
  onClose: () => void;
}) {
  const ownerQuery = useQuery({
    queryKey: ["admin", "owner-payouts", userId, "detail"],
    queryFn: () => getUserById(userId!),
    enabled: Boolean(userId)
  });

  if (!userId) {
    return null;
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-gray-950/60 px-4 py-6">
      <div className="relative max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-3xl bg-white p-6 shadow-2xl dark:bg-gray-900">
        <button
          type="button"
          onClick={onClose}
          className="absolute right-4 top-4 rounded-full p-2 text-gray-500 transition hover:bg-gray-100 hover:text-gray-900 dark:hover:bg-gray-800 dark:hover:text-white"
          aria-label="Close owner payout modal"
        >
          <X className="h-5 w-5" />
        </button>

        {ownerQuery.isPending ? (
          <div className="space-y-4">
            <div className="h-8 w-48 animate-pulse rounded bg-gray-200 dark:bg-gray-800" />
            <div className="grid gap-4 md:grid-cols-2">
              {Array.from({ length: 4 }).map((_, index) => (
                <div key={index} className="h-24 animate-pulse rounded-2xl bg-gray-100 dark:bg-gray-800" />
              ))}
            </div>
          </div>
        ) : ownerQuery.data ? (
          <>
            <div className="flex items-center gap-4">
              <div className="flex h-14 w-14 items-center justify-center rounded-full bg-primary text-lg font-semibold text-white">
                {ownerQuery.data.name
                  .split(/\s+/)
                  .map((part) => part.charAt(0))
                  .join("")
                  .slice(0, 2)
                  .toUpperCase()}
              </div>
              <div>
                <h2 className="text-2xl font-semibold text-gray-900 dark:text-white">
                  {ownerQuery.data.name}
                </h2>
                <p className="text-sm text-gray-500 dark:text-gray-400">{ownerQuery.data.email}</p>
              </div>
            </div>

            <div className="mt-6 grid gap-4 md:grid-cols-2">
              <div className="rounded-2xl border border-gray-200 p-4 dark:border-gray-800">
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-gray-500 dark:text-gray-400">
                  Phone
                </p>
                <p className="mt-2 text-sm font-semibold text-gray-900 dark:text-white">
                  {ownerQuery.data.phone}
                </p>
              </div>
              <div className="rounded-2xl border border-gray-200 p-4 dark:border-gray-800">
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-gray-500 dark:text-gray-400">
                  Owner orders
                </p>
                <p className="mt-2 text-sm font-semibold text-gray-900 dark:text-white">
                  {ownerQuery.data.stats.ownerOrdersCount}
                </p>
              </div>
            </div>

            {ownerQuery.data.ownerBankDetails ? (
              <div className="mt-6 rounded-3xl border border-emerald-200 bg-emerald-50/60 p-5 dark:border-emerald-500/20 dark:bg-emerald-500/10">
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-emerald-800 dark:text-emerald-300">
                  Bank details visible to admins only
                </p>
                <div className="mt-4 grid gap-4 md:grid-cols-2">
                  <div className="rounded-2xl bg-white p-4 dark:bg-gray-950">
                    <p className="text-xs font-semibold uppercase tracking-[0.16em] text-gray-500 dark:text-gray-400">
                      Account holder
                    </p>
                    <p className="mt-2 text-sm font-semibold text-gray-900 dark:text-white">
                      {ownerQuery.data.ownerBankDetails.accountHolderName}
                    </p>
                  </div>
                  <div className="rounded-2xl bg-white p-4 dark:bg-gray-950">
                    <p className="text-xs font-semibold uppercase tracking-[0.16em] text-gray-500 dark:text-gray-400">
                      Bank name
                    </p>
                    <p className="mt-2 text-sm font-semibold text-gray-900 dark:text-white">
                      {ownerQuery.data.ownerBankDetails.bankName}
                    </p>
                  </div>
                  <div className="rounded-2xl bg-white p-4 dark:bg-gray-950">
                    <p className="text-xs font-semibold uppercase tracking-[0.16em] text-gray-500 dark:text-gray-400">
                      Account number
                    </p>
                    <p className="mt-2 text-sm font-semibold text-gray-900 dark:text-white">
                      {ownerQuery.data.ownerBankDetails.accountNumber}
                    </p>
                  </div>
                  <div className="rounded-2xl bg-white p-4 dark:bg-gray-950">
                    <p className="text-xs font-semibold uppercase tracking-[0.16em] text-gray-500 dark:text-gray-400">
                      IFSC code
                    </p>
                    <p className="mt-2 text-sm font-semibold text-gray-900 dark:text-white">
                      {ownerQuery.data.ownerBankDetails.ifscCode}
                    </p>
                  </div>
                  <div className="rounded-2xl bg-white p-4 dark:bg-gray-950">
                    <p className="text-xs font-semibold uppercase tracking-[0.16em] text-gray-500 dark:text-gray-400">
                      Branch
                    </p>
                    <p className="mt-2 text-sm font-semibold text-gray-900 dark:text-white">
                      {ownerQuery.data.ownerBankDetails.branchName ?? "Not set"}
                    </p>
                  </div>
                  <div className="rounded-2xl bg-white p-4 dark:bg-gray-950">
                    <p className="text-xs font-semibold uppercase tracking-[0.16em] text-gray-500 dark:text-gray-400">
                      UPI ID
                    </p>
                    <p className="mt-2 text-sm font-semibold text-gray-900 dark:text-white">
                      {ownerQuery.data.ownerBankDetails.upiId ?? "Not set"}
                    </p>
                  </div>
                </div>
              </div>
            ) : (
              <div className="mt-6 rounded-2xl border border-dashed border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
                This owner has not added bank details yet.
              </div>
            )}
          </>
        ) : null}
      </div>
    </div>
  );
}

export function OwnerPayoutsPage() {
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<"" | "READY" | "MISSING">("");
  const [page, setPage] = useState(1);
  const [selectedOwnerId, setSelectedOwnerId] = useState<string | null>(null);

  const payoutsQuery = useQuery({
    queryKey: ["admin", "owner-payouts", { search, status, page }],
    queryFn: () =>
      getAdminOwnerPayouts({
        q: search || undefined,
        payoutStatus: status || undefined,
        page,
        limit: 20
      })
  });

  const pageNetTotal = useMemo(
    () =>
      currencyFormatter.format(
        (payoutsQuery.data?.items ?? []).reduce(
          (total, item) => total + item.lifetimeNetEarnings,
          0
        )
      ),
    [payoutsQuery.data?.items]
  );

  return (
    <section className="py-6">
      <div className="mb-8">
        <p className="text-sm font-semibold uppercase tracking-[0.24em] text-primary">
          Admin Operations
        </p>
        <h1 className="mt-2 text-3xl font-bold text-gray-900 dark:text-white">Owner Payouts</h1>
        <p className="mt-2 text-sm text-gray-600 dark:text-gray-400">
          Review the owner bank details admins need before transferring the platform payout share.
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <SummaryCard
          title="Owners payout-ready"
          value={String(payoutsQuery.data?.summary.ready ?? 0)}
          tone="text-emerald-600"
        />
        <SummaryCard
          title="Owners missing details"
          value={String(payoutsQuery.data?.summary.missing ?? 0)}
          tone="text-amber-600"
        />
        <SummaryCard title="Page net earnings" value={pageNetTotal} tone="text-primary" />
      </div>

      <div className="mt-6 rounded-3xl border border-gray-200 bg-white p-5 shadow-sm dark:border-gray-800 dark:bg-gray-900">
        <div className="grid gap-3 md:grid-cols-[minmax(0,1.5fr)_220px_auto]">
          <label className="relative block">
            <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
            <input
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
                setPage(1);
              }}
              placeholder="Search owner, email, phone, or bank"
              className="w-full rounded-2xl border border-gray-200 bg-white py-3 pl-11 pr-4 text-sm outline-none transition focus:border-primary dark:border-gray-700 dark:bg-gray-950 dark:text-white"
            />
          </label>
          <select
            value={status}
            onChange={(event) => {
              setStatus(event.target.value as "" | "READY" | "MISSING");
              setPage(1);
            }}
            className="rounded-2xl border border-gray-200 bg-white px-4 py-3 text-sm outline-none transition focus:border-primary dark:border-gray-700 dark:bg-gray-950 dark:text-white"
          >
            <option value="">All payout states</option>
            <option value="READY">Ready</option>
            <option value="MISSING">Missing</option>
          </select>
          <button
            type="button"
            onClick={() => {
              setSearch("");
              setStatus("");
              setPage(1);
            }}
            className="inline-flex items-center justify-center gap-2 rounded-2xl border border-gray-200 px-4 py-3 text-sm font-medium text-gray-700 transition hover:bg-gray-50 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-gray-800"
          >
            <RotateCcw className="h-4 w-4" />
            Reset
          </button>
        </div>

        <div className="mt-6 overflow-hidden rounded-3xl border border-gray-200 dark:border-gray-800">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200 dark:divide-gray-800">
              <thead className="bg-gray-50 dark:bg-gray-950">
                <tr>
                  {[
                    "Owner",
                    "Contact",
                    "Payout Status",
                    "Bank Summary",
                    "Listings",
                    "Net Earned",
                    "Actions"
                  ].map((label) => (
                    <th
                      key={label}
                      className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-[0.18em] text-gray-500 dark:text-gray-400"
                    >
                      {label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200 dark:divide-gray-800">
                {payoutsQuery.isPending ? (
                  Array.from({ length: 6 }).map((_, index) => (
                    <tr key={index}>
                      <td colSpan={7} className="px-4 py-4">
                        <div className="h-12 animate-pulse rounded-2xl bg-gray-100 dark:bg-gray-800" />
                      </td>
                    </tr>
                  ))
                ) : (payoutsQuery.data?.items.length ?? 0) === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-12 text-center">
                      <div className="flex flex-col items-center">
                        <div className="flex h-14 w-14 items-center justify-center rounded-full bg-blue-50 text-primary dark:bg-blue-500/10 dark:text-blue-300">
                          <Building2 className="h-6 w-6" />
                        </div>
                        <p className="mt-4 text-lg font-semibold text-gray-900 dark:text-white">
                          No owner payout records found
                        </p>
                        <p className="mt-2 text-sm text-gray-500 dark:text-gray-400">
                          Try widening the filters or wait for owners to add their bank details.
                        </p>
                      </div>
                    </td>
                  </tr>
                ) : (
                  payoutsQuery.data?.items.map((item) => (
                    <tr key={item.id} className="transition hover:bg-blue-50/60 dark:hover:bg-blue-500/10">
                      <td className="px-4 py-4">
                        <div className="flex items-center gap-3">
                          <div className="flex h-10 w-10 items-center justify-center rounded-full bg-primary text-sm font-semibold text-white">
                            {item.name
                              .split(/\s+/)
                              .map((part) => part.charAt(0))
                              .join("")
                              .slice(0, 2)
                              .toUpperCase()}
                          </div>
                          <div>
                            <p className="font-medium text-gray-900 dark:text-white">{item.name}</p>
                            <p className="text-xs text-gray-500 dark:text-gray-400">
                              Joined {format(new Date(item.createdAt), "dd MMM yyyy")}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-4 text-sm text-gray-600 dark:text-gray-300">
                        <p>{item.email}</p>
                        <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                          {maskPhone(item.phone)}
                        </p>
                      </td>
                      <td className="px-4 py-4">
                        <span
                          className={cn(
                            "rounded-full px-3 py-1 text-xs font-semibold",
                            item.payoutDetailsReady
                              ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300"
                              : "bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300"
                          )}
                        >
                          {item.payoutDetailsReady ? "Ready" : "Missing"}
                        </span>
                      </td>
                      <td className="px-4 py-4 text-sm text-gray-600 dark:text-gray-300">
                        {item.payoutDetails ? (
                          <>
                            <p className="font-medium text-gray-900 dark:text-white">
                              {item.payoutDetails.bankName}
                            </p>
                            <p className="mt-1">{item.payoutDetails.accountNumberMasked}</p>
                            <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                              {item.payoutDetails.ifscCode}
                            </p>
                          </>
                        ) : (
                          <span className="text-xs text-gray-400 dark:text-gray-500">
                            Owner has not submitted bank details
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-4 text-sm text-gray-600 dark:text-gray-300">
                        <div className="space-y-1">
                          <p>{item.toolsOwnedCount} listings</p>
                          <p className="text-xs text-gray-500 dark:text-gray-400">
                            {item.completedOrdersCount} completed orders
                          </p>
                        </div>
                      </td>
                      <td className="px-4 py-4 text-sm font-semibold text-gray-900 dark:text-white">
                        {currencyFormatter.format(item.lifetimeNetEarnings)}
                      </td>
                      <td className="px-4 py-4">
                        <button
                          type="button"
                          onClick={() => setSelectedOwnerId(item.id)}
                          className="inline-flex items-center gap-2 rounded-xl border border-gray-200 px-3 py-2 text-sm font-medium text-gray-700 transition hover:border-primary hover:text-primary dark:border-gray-700 dark:text-gray-300"
                        >
                          <Eye className="h-4 w-4" />
                          View
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div className="mt-5 flex items-center justify-between">
          <p className="text-sm text-gray-500 dark:text-gray-400">
            Page {payoutsQuery.data?.page ?? 1} of {payoutsQuery.data?.totalPages ?? 1}
          </p>
          <div className="flex gap-3">
            <button
              type="button"
              onClick={() => setPage((current) => Math.max(current - 1, 1))}
              disabled={page === 1 || payoutsQuery.isPending}
              className="rounded-2xl border border-gray-200 px-4 py-2 text-sm font-medium text-gray-700 transition hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-gray-800"
            >
              Previous
            </button>
            <button
              type="button"
              onClick={() =>
                setPage((current) => Math.min(current + 1, payoutsQuery.data?.totalPages ?? current))
              }
              disabled={page >= (payoutsQuery.data?.totalPages ?? 1) || payoutsQuery.isPending}
              className="rounded-2xl border border-gray-200 px-4 py-2 text-sm font-medium text-gray-700 transition hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-gray-800"
            >
              Next
            </button>
          </div>
        </div>
      </div>

      <OwnerPayoutDetailModal userId={selectedOwnerId} onClose={() => setSelectedOwnerId(null)} />
    </section>
  );
}
