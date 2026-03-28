import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { format, formatDistanceToNowStrict } from "date-fns";
import {
  AlertTriangle,
  Loader2,
  RefreshCcw,
  RotateCcw,
  Search,
  ShieldX,
  Star,
  Wallet,
  X
} from "lucide-react";
import { useState } from "react";
import toast from "react-hot-toast";

import {
  getAdminSubscriptions,
  extendSubscription,
  revokeSubscription,
  toggleSubscriptionAutoRenew,
  type AdminSubscriptionItem
} from "../../services/subscriptionAdmin.service";
import { cn, currencyFormatter, subscriptionStatusClasses } from "../../utils/adminUi";

const FILTER_TABS = [
  { key: "all", label: "All" },
  { key: "active", label: "Active" },
  { key: "expired", label: "Expired" },
  { key: "expiringSoon", label: "Expiring Soon" }
] as const;

function SummaryCard({
  title,
  value,
  icon: Icon,
  tone
}: {
  title: string;
  value: string;
  icon: typeof Star;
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

function ConfirmRevokeModal({
  subscription,
  onClose,
  onConfirm,
  isSubmitting
}: {
  subscription: AdminSubscriptionItem | null;
  onClose: () => void;
  onConfirm: () => void;
  isSubmitting: boolean;
}) {
  if (!subscription) {
    return null;
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-gray-950/60 px-4 py-6">
      <div className="w-full max-w-lg rounded-3xl bg-white p-6 shadow-2xl dark:bg-gray-900">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-sm font-semibold uppercase tracking-[0.24em] text-primary">
              Revoke Subscription
            </p>
            <h2 className="mt-2 text-2xl font-semibold text-gray-900 dark:text-white">
              {subscription.user.name}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full p-2 text-gray-500 transition hover:bg-gray-100 hover:text-gray-900 dark:hover:bg-gray-800 dark:hover:text-white"
            aria-label="Close revoke modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-5 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700 dark:border-red-500/20 dark:bg-red-500/10 dark:text-red-200">
          This will cancel the subscription and disable auto-renew for this user.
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
            disabled={isSubmitting}
            onClick={onConfirm}
            className="inline-flex items-center gap-2 rounded-2xl bg-red-600 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
            Revoke
          </button>
        </div>
      </div>
    </div>
  );
}

export function SubscriptionsPage() {
  const queryClient = useQueryClient();
  const [filter, setFilter] = useState<(typeof FILTER_TABS)[number]["key"]>("all");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [selectedSubscription, setSelectedSubscription] = useState<AdminSubscriptionItem | null>(null);

  const subscriptionsQuery = useQuery({
    queryKey: ["admin", "subscriptions", { filter, search, page }],
    queryFn: () =>
      getAdminSubscriptions({
        filter,
        q: search || undefined,
        page,
        limit: 12
      })
  });

  const toggleAutoRenewMutation = useMutation({
    mutationFn: ({ subscriptionId, autoRenew }: { subscriptionId: string; autoRenew: boolean }) =>
      toggleSubscriptionAutoRenew(subscriptionId, autoRenew),
    onSuccess: () => {
      toast.success("Auto-renew updated");
      void queryClient.invalidateQueries({ queryKey: ["admin", "subscriptions"] });
      void queryClient.invalidateQueries({ queryKey: ["admin", "notifications"] });
    },
    onError: () => {
      toast.error("Failed to update auto-renew");
    }
  });

  const revokeMutation = useMutation({
    mutationFn: (subscriptionId: string) => revokeSubscription(subscriptionId),
    onSuccess: () => {
      toast.success("Subscription revoked");
      setSelectedSubscription(null);
      void queryClient.invalidateQueries({ queryKey: ["admin", "subscriptions"] });
      void queryClient.invalidateQueries({ queryKey: ["admin", "notifications"] });
    },
    onError: () => {
      toast.error("Failed to revoke subscription");
    }
  });

  const extendMutation = useMutation({
    mutationFn: (subscriptionId: string) => extendSubscription(subscriptionId, 30),
    onSuccess: () => {
      toast.success("Subscription extended by 30 days");
      void queryClient.invalidateQueries({ queryKey: ["admin", "subscriptions"] });
      void queryClient.invalidateQueries({ queryKey: ["admin", "notifications"] });
      void queryClient.invalidateQueries({ queryKey: ["admin", "audit-logs"] });
    },
    onError: () => {
      toast.error("Failed to extend subscription");
    }
  });

  const rows = subscriptionsQuery.data?.items ?? [];

  const resetFilters = () => {
    setFilter("all");
    setSearch("");
    setPage(1);
  };

  return (
    <section className="py-6">
      <div className="mb-8">
        <p className="text-sm font-semibold uppercase tracking-[0.24em] text-primary">
          Membership Control
        </p>
        <h1 className="mt-2 text-3xl font-bold text-gray-900 dark:text-white">Subscriptions</h1>
        <p className="mt-2 text-sm text-gray-600 dark:text-gray-400">
          Manage subscriber plans, renewal behavior, and upcoming expiries.
        </p>
      </div>

      {subscriptionsQuery.data && subscriptionsQuery.data.warningItems.length > 0 && (
        <div className="mb-6 rounded-3xl border border-red-200 bg-red-50 p-5 dark:border-red-500/20 dark:bg-red-500/10">
          <div className="flex items-start gap-3">
            <div className="rounded-2xl bg-red-100 p-2 text-red-600 dark:bg-red-500/20 dark:text-red-300">
              <AlertTriangle className="h-5 w-5" />
            </div>
            <div>
              <p className="font-semibold text-red-700 dark:text-red-200">
                Subscription expiry warning
              </p>
              <p className="mt-1 text-sm text-red-700/80 dark:text-red-200/80">
                {subscriptionsQuery.data.warningItems.length} subscription(s) expire within 7 days.
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                {subscriptionsQuery.data.warningItems.slice(0, 4).map((item) => (
                  <span
                    key={item.id}
                    className="rounded-full bg-white px-3 py-1 text-xs font-semibold text-red-700 shadow-sm dark:bg-red-500/10 dark:text-red-100"
                  >
                    {item.user.name} • {format(new Date(item.expiresAt), "dd MMM")}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {subscriptionsQuery.isPending ? (
          Array.from({ length: 3 }, (_, index) => <SummaryCardSkeleton key={index} />)
        ) : (
          <>
            <SummaryCard
              title="Active Subscribers"
              value={String(subscriptionsQuery.data?.summary.activeSubscribers ?? 0)}
              icon={Star}
              tone="bg-blue-50 text-primary dark:bg-blue-500/10 dark:text-blue-300"
            />
            <SummaryCard
              title="Expired This Month"
              value={String(subscriptionsQuery.data?.summary.expiredThisMonth ?? 0)}
              icon={ShieldX}
              tone="bg-red-50 text-red-600 dark:bg-red-500/10 dark:text-red-300"
            />
            <SummaryCard
              title="Total Revenue"
              value={currencyFormatter.format(subscriptionsQuery.data?.summary.totalRevenue ?? 0)}
              icon={Wallet}
              tone="bg-emerald-50 text-emerald-600 dark:bg-emerald-500/10 dark:text-emerald-300"
            />
          </>
        )}
      </div>

      <div className="mt-6 rounded-3xl border border-gray-200 bg-white p-5 shadow-sm dark:border-gray-800 dark:bg-gray-900">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2 rounded-2xl bg-gray-100 p-1 dark:bg-gray-800">
            {FILTER_TABS.map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => {
                  setFilter(tab.key);
                  setPage(1);
                }}
                className={cn(
                  "rounded-2xl px-4 py-2 text-sm font-medium transition",
                  filter === tab.key
                    ? "bg-primary text-white"
                    : "text-gray-600 hover:bg-white dark:text-gray-300 dark:hover:bg-gray-700"
                )}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="flex flex-1 flex-wrap justify-end gap-3">
            <label className="relative min-w-[260px]">
              <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
              <input
                value={search}
                onChange={(event) => {
                  setSearch(event.target.value);
                  setPage(1);
                }}
                placeholder="Search by user or plan"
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
                <tr>
                  {["User", "Plan", "Start Date", "Expiry Date", "Status", "Auto-renew", "Actions"].map(
                    (header) => (
                      <th
                        key={header}
                        className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-[0.18em] text-gray-500 dark:text-gray-400"
                      >
                        {header}
                      </th>
                    )
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200 dark:divide-gray-800">
                {subscriptionsQuery.isPending ? (
                  Array.from({ length: 6 }, (_, index) => (
                    <tr key={index}>
                      <td colSpan={7} className="px-4 py-4">
                        <div className="h-12 animate-pulse rounded-2xl bg-gray-100 dark:bg-gray-800" />
                      </td>
                    </tr>
                  ))
                ) : rows.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-14">
                      <div className="flex flex-col items-center justify-center text-center">
                        <div className="flex h-14 w-14 items-center justify-center rounded-full bg-blue-50 text-primary dark:bg-blue-500/10 dark:text-blue-300">
                          <Star className="h-6 w-6" />
                        </div>
                        <p className="mt-4 text-lg font-semibold text-gray-900 dark:text-white">
                          No subscriptions found
                        </p>
                        <p className="mt-2 text-sm text-gray-500 dark:text-gray-400">
                          Try another filter or search term.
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
                  rows.map((subscription) => (
                    <tr key={subscription.id} className="transition hover:bg-blue-50/60 dark:hover:bg-blue-500/10">
                      <td className="px-4 py-4 text-sm">
                        <div>
                          <p className="font-medium text-gray-900 dark:text-white">
                            {subscription.user.name}
                          </p>
                          <p className="text-xs text-gray-500 dark:text-gray-400">
                            {subscription.user.email}
                          </p>
                        </div>
                      </td>
                      <td className="px-4 py-4 text-sm text-gray-700 dark:text-gray-200">
                        <p>{subscription.planName}</p>
                        <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                          {currencyFormatter.format(subscription.price)}
                        </p>
                      </td>
                      <td className="px-4 py-4 text-sm text-gray-700 dark:text-gray-200">
                        {format(new Date(subscription.startsAt), "dd MMM yyyy")}
                      </td>
                      <td className="px-4 py-4 text-sm">
                        <p className="text-gray-700 dark:text-gray-200">
                          {format(new Date(subscription.expiresAt), "dd MMM yyyy")}
                        </p>
                        <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                          {subscription.daysUntilExpiry >= 0
                            ? `in ${formatDistanceToNowStrict(new Date(subscription.expiresAt))}`
                            : `${Math.abs(subscription.daysUntilExpiry)} day(s) ago`}
                        </p>
                      </td>
                      <td className="px-4 py-4 text-sm">
                        <span
                          className={cn(
                            "rounded-full px-3 py-1 text-xs font-semibold",
                            subscriptionStatusClasses[subscription.status] ??
                              "bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300"
                          )}
                        >
                          {subscription.status}
                        </span>
                      </td>
                      <td className="px-4 py-4 text-sm">
                        <label className="inline-flex items-center gap-3">
                          <span className="relative inline-flex h-7 w-12 items-center">
                            <input
                              type="checkbox"
                              checked={subscription.autoRenew}
                              onChange={(event) =>
                                toggleAutoRenewMutation.mutate({
                                  subscriptionId: subscription.id,
                                  autoRenew: event.target.checked
                                })
                              }
                              className="peer sr-only"
                            />
                            <span className="absolute inset-0 rounded-full bg-gray-300 transition peer-checked:bg-primary dark:bg-gray-700" />
                            <span className="absolute left-1 h-5 w-5 rounded-full bg-white transition peer-checked:translate-x-5" />
                          </span>
                          <span className="text-sm text-gray-700 dark:text-gray-300">
                            {subscription.autoRenew ? "On" : "Off"}
                          </span>
                        </label>
                      </td>
                      <td className="px-4 py-4 text-sm">
                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            onClick={() => extendMutation.mutate(subscription.id)}
                            className="inline-flex items-center gap-2 rounded-2xl border border-blue-200 px-3 py-2 text-sm font-medium text-primary transition hover:bg-blue-50 dark:border-blue-500/20 dark:hover:bg-blue-500/10"
                          >
                            <RefreshCcw className="h-4 w-4" />
                            Extend
                          </button>
                          <button
                            type="button"
                            onClick={() => setSelectedSubscription(subscription)}
                            className="inline-flex items-center gap-2 rounded-2xl border border-red-200 px-3 py-2 text-sm font-medium text-red-600 transition hover:bg-red-50 dark:border-red-500/20 dark:hover:bg-red-500/10"
                          >
                            <ShieldX className="h-4 w-4" />
                            Revoke
                          </button>
                        </div>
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
            Page {subscriptionsQuery.data?.page ?? 1} of {subscriptionsQuery.data?.totalPages ?? 1}
          </p>
          <div className="flex gap-3">
            <button
              type="button"
              onClick={() => setPage((current) => Math.max(current - 1, 1))}
              disabled={page === 1 || subscriptionsQuery.isPending}
              className="rounded-2xl border border-gray-200 px-4 py-2 text-sm font-medium text-gray-700 transition hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-gray-800"
            >
              Previous
            </button>
            <button
              type="button"
              onClick={() =>
                setPage((current) =>
                  Math.min(current + 1, subscriptionsQuery.data?.totalPages ?? current)
                )
              }
              disabled={
                page >= (subscriptionsQuery.data?.totalPages ?? 1) || subscriptionsQuery.isPending
              }
              className="rounded-2xl border border-gray-200 px-4 py-2 text-sm font-medium text-gray-700 transition hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-gray-800"
            >
              Next
            </button>
          </div>
        </div>
      </div>

      <ConfirmRevokeModal
        subscription={selectedSubscription}
        onClose={() => setSelectedSubscription(null)}
        isSubmitting={revokeMutation.isPending}
        onConfirm={() => {
          if (!selectedSubscription) {
            return;
          }

          revokeMutation.mutate(selectedSubscription.id);
        }}
      />
    </section>
  );
}
