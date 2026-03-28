import { useQuery } from "@tanstack/react-query";
import { format, formatDistanceToNow, parseISO } from "date-fns";
import {
  AlertTriangle,
  FileDown,
  Package,
  RefreshCcw,
  ShieldAlert,
  TrendingUp,
  Wallet
} from "lucide-react";
import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from "recharts";

import {
  getDailyRentals,
  getMetrics,
  getSubscriptionSplit,
  getWeeklyRevenue
} from "../../services/dashboard.service";
import { getOrders } from "../../services/orderAdmin.service";
import { getAdminPayments } from "../../services/paymentAdmin.service";
import {
  cn,
  currencyFormatter,
  downloadCsv,
  orderStatusClasses,
  paymentStatusClasses,
  paymentTypeClasses,
  truncateId
} from "../../utils/adminUi";

const REPORT_SAMPLE_LIMIT = 100;
const queryOptions = { staleTime: 30_000 };
const numberFormatter = new Intl.NumberFormat("en-IN");

const statusColors: Record<string, string> = {
  COMPLETED: "#10B981",
  ACTIVE: "#0EA5E9",
  CONFIRMED: "#2563EB",
  PENDING: "#F59E0B",
  DISPUTED: "#F97316",
  CANCELLED: "#EF4444"
};

function StatCard({
  title,
  value,
  detail,
  tone,
  icon: Icon
}: {
  title: string;
  value: string;
  detail: string;
  tone: string;
  icon: typeof Package;
}) {
  return (
    <article className="rounded-3xl border border-gray-200 bg-white p-5 shadow-sm dark:border-gray-800 dark:bg-gray-900">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-gray-500 dark:text-gray-400">{title}</p>
          <p className="mt-4 text-3xl font-semibold text-gray-900 dark:text-white">{value}</p>
          <p className="mt-2 text-sm text-gray-500 dark:text-gray-400">{detail}</p>
        </div>
        <div className={cn("rounded-2xl p-3", tone)}>
          <Icon className="h-5 w-5" />
        </div>
      </div>
    </article>
  );
}

function Panel({
  title,
  subtitle,
  action,
  children
}: {
  title: string;
  subtitle: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <article className="rounded-3xl border border-gray-200 bg-white p-6 shadow-sm dark:border-gray-800 dark:bg-gray-900">
      <div className="mb-5 flex items-start justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold text-gray-900 dark:text-white">{title}</h2>
          <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">{subtitle}</p>
        </div>
        {action}
      </div>
      {children}
    </article>
  );
}

function LoadingBlock({ className }: { className: string }) {
  return <div className={cn("animate-pulse rounded-3xl bg-gray-200 dark:bg-gray-800", className)} />;
}

function ErrorState({ onRetry }: { onRetry: () => void }) {
  return (
    <section className="py-6">
      <div className="rounded-3xl border border-red-200 bg-red-50 p-8 text-center dark:border-red-500/20 dark:bg-red-500/10">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-red-100 text-red-600 dark:bg-red-500/20 dark:text-red-300">
          <AlertTriangle className="h-6 w-6" />
        </div>
        <h1 className="mt-5 text-2xl font-semibold text-gray-900 dark:text-white">
          Failed to load reports
        </h1>
        <p className="mt-2 text-sm text-gray-600 dark:text-gray-400">
          One or more analytics requests failed. Retry after checking the backend APIs.
        </p>
        <button
          type="button"
          onClick={onRetry}
          className="mt-6 inline-flex items-center gap-2 rounded-2xl bg-primary px-4 py-2.5 text-sm font-medium text-white transition hover:bg-primary/90"
        >
          <RefreshCcw className="h-4 w-4" />
          Retry
        </button>
      </div>
    </section>
  );
}

function EmptyState({ message }: { message: string }) {
  return (
    <div className="flex min-h-[220px] items-center justify-center rounded-2xl border border-dashed border-gray-200 px-6 text-center text-sm text-gray-500 dark:border-gray-700 dark:text-gray-400">
      {message}
    </div>
  );
}

export function ReportsPage() {
  const metricsQuery = useQuery({
    queryKey: ["dashboard", "metrics"],
    queryFn: getMetrics,
    ...queryOptions
  });
  const dailyRentalsQuery = useQuery({
    queryKey: ["dashboard", "daily-rentals", 30],
    queryFn: () => getDailyRentals(30),
    ...queryOptions
  });
  const weeklyRevenueQuery = useQuery({
    queryKey: ["dashboard", "weekly-revenue", 12],
    queryFn: () => getWeeklyRevenue(12),
    ...queryOptions
  });
  const subscriptionSplitQuery = useQuery({
    queryKey: ["dashboard", "subscription-split"],
    queryFn: getSubscriptionSplit,
    ...queryOptions
  });
  const ordersQuery = useQuery({
    queryKey: ["reports", "orders", REPORT_SAMPLE_LIMIT],
    queryFn: () => getOrders({ page: 1, limit: REPORT_SAMPLE_LIMIT }),
    ...queryOptions
  });
  const paymentsQuery = useQuery({
    queryKey: ["reports", "payments", REPORT_SAMPLE_LIMIT],
    queryFn: () =>
      getAdminPayments({ page: 1, limit: REPORT_SAMPLE_LIMIT, sort: "createdAt:desc" }),
    ...queryOptions
  });

  const hasError = [
    metricsQuery,
    dailyRentalsQuery,
    weeklyRevenueQuery,
    subscriptionSplitQuery,
    ordersQuery,
    paymentsQuery
  ].some((query) => query.isError);

  const handleRetry = () => {
    void Promise.all([
      metricsQuery.refetch(),
      dailyRentalsQuery.refetch(),
      weeklyRevenueQuery.refetch(),
      subscriptionSplitQuery.refetch(),
      ordersQuery.refetch(),
      paymentsQuery.refetch()
    ]);
  };

  if (hasError) {
    return <ErrorState onRetry={handleRetry} />;
  }

  const metrics = metricsQuery.data;
  const orders = ordersQuery.data?.items ?? [];
  const payments = paymentsQuery.data?.items ?? [];
  const paymentSummary = paymentsQuery.data?.summary;
  const weeklyRevenue = weeklyRevenueQuery.data ?? [];
  const rentalsLast30Days =
    dailyRentalsQuery.data?.reduce((sum, point) => sum + point.count, 0) ?? 0;

  const subscribers = subscriptionSplitQuery.data?.subscribers ?? 0;
  const freeUsers = subscriptionSplitQuery.data?.free ?? 0;
  const subscriberBase = subscribers + freeUsers;
  const subscriberShare = subscriberBase ? Math.round((subscribers / subscriberBase) * 100) : 0;

  const orderStatusData = Object.entries(
    orders.reduce<Record<string, number>>((result, order) => {
      result[order.status] = (result[order.status] ?? 0) + 1;
      return result;
    }, {})
  )
    .map(([status, count]) => ({ status, count }))
    .sort((left, right) => right.count - left.count);

  const paymentTypeData = Object.entries(
    payments.reduce<Record<string, number>>((result, payment) => {
      result[payment.type] = (result[payment.type] ?? 0) + 1;
      return result;
    }, {})
  ).sort((left, right) => right[1] - left[1]);

  const topTools = Object.values(
    orders.reduce<
      Record<
        string,
        { id: string; name: string; orders: number; revenue: number; lastBookedAt: string }
      >
    >((result, order) => {
      const current = result[order.tool.id] ?? {
        id: order.tool.id,
        name: order.tool.name,
        orders: 0,
        revenue: 0,
        lastBookedAt: order.createdAt
      };

      current.orders += 1;
      current.revenue += order.totalAmount;
      if (current.lastBookedAt < order.createdAt) {
        current.lastBookedAt = order.createdAt;
      }

      result[order.tool.id] = current;
      return result;
    }, {})
  )
    .sort((left, right) => right.revenue - left.revenue)
    .slice(0, 5);

  const watchlist = [
    ...orders
      .filter((order) => order.status === "DISPUTED" || order.status === "CANCELLED")
      .map((order) => ({
        id: order.id,
        label: order.status === "DISPUTED" ? "Dispute" : "Cancelled Order",
        tone:
          order.status === "DISPUTED"
            ? "bg-orange-50 text-orange-700 dark:bg-orange-500/10 dark:text-orange-300"
            : "bg-red-50 text-red-700 dark:bg-red-500/10 dark:text-red-300",
        detail: `${order.tool.name} for ${order.renter.name}`,
        amount: currencyFormatter.format(order.totalAmount),
        at: order.createdAt,
        href: `/orders/${order.id}`
      })),
    ...payments
      .filter((payment) => payment.status === "FAILED" || payment.status === "REFUNDED")
      .map((payment) => ({
        id: payment.id,
        label: payment.status === "FAILED" ? "Failed Payment" : "Refunded Payment",
        tone:
          payment.status === "FAILED"
            ? "bg-amber-50 text-amber-700 dark:bg-amber-500/10 dark:text-amber-300"
            : "bg-blue-50 text-blue-700 dark:bg-blue-500/10 dark:text-blue-300",
        detail: `${payment.userName} · ${payment.type}`,
        amount: currencyFormatter.format(payment.amount),
        at: payment.completedAt ?? payment.createdAt,
        href: "/payments"
      }))
  ]
    .sort((left, right) => right.at.localeCompare(left.at))
    .slice(0, 6);

  const exportSummary = () => {
    downloadCsv(`borrowbox-report-summary-${format(new Date(), "yyyy-MM-dd-HHmm")}.csv`, [
      {
        generatedAt: new Date().toISOString(),
        totalUsers: metrics?.totalUsers ?? 0,
        activeRentals: metrics?.activeRentals ?? 0,
        pendingKyc: metrics?.pendingKyc ?? 0,
        ordersTracked: ordersQuery.data?.total ?? 0,
        rentalsLast30Days,
        totalCollected: paymentSummary?.totalCollected ?? 0,
        totalRefunded: paymentSummary?.totalRefunded ?? 0,
        platformNet: paymentSummary?.platformNet ?? 0,
        failedPayments: paymentSummary?.failedPayments ?? 0,
        subscribers,
        freeUsers,
        subscriberSharePercent: subscriberShare
      }
    ]);
  };

  const exportOrders = () => {
    downloadCsv(
      `borrowbox-recent-orders-${format(new Date(), "yyyy-MM-dd-HHmm")}.csv`,
      orders.map((order) => ({
        orderId: order.id,
        status: order.status,
        tool: order.tool.name,
        renter: order.renter.name,
        owner: order.owner.name,
        totalAmount: order.totalAmount,
        deliveryStatus: order.deliveryStatus,
        startDatetime: order.startDatetime,
        endDatetime: order.endDatetime,
        createdAt: order.createdAt
      }))
    );
  };

  const exportPayments = () => {
    downloadCsv(
      `borrowbox-recent-payments-${format(new Date(), "yyyy-MM-dd-HHmm")}.csv`,
      payments.map((payment) => ({
        paymentId: payment.id,
        orderId: payment.orderId ?? "",
        userName: payment.userName,
        userEmail: payment.userEmail,
        type: payment.type,
        status: payment.status,
        amount: payment.amount,
        refundedAmount: payment.refundedAmount,
        createdAt: payment.createdAt,
        completedAt: payment.completedAt ?? ""
      }))
    );
  };

  return (
    <section className="py-6">
      <div className="mb-8">
        <div className="flex flex-col gap-4 xl:flex-row xl:items-end xl:justify-between">
          <div>
            <p className="text-sm font-semibold uppercase tracking-[0.24em] text-primary">
              Reporting Hub
            </p>
            <h1 className="mt-2 text-3xl font-bold text-gray-900 dark:text-white">Reports</h1>
            <p className="mt-2 max-w-3xl text-sm text-gray-600 dark:text-gray-400">
              This screen is aligned to your current BorrowBox admin APIs. Summary cards use live
              backend totals, and the detailed charts below analyze the latest{" "}
              {REPORT_SAMPLE_LIMIT} orders and payments for fast reporting.
            </p>
          </div>

          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={handleRetry}
              className="inline-flex items-center gap-2 rounded-2xl border border-gray-200 px-4 py-3 text-sm font-medium text-gray-700 transition hover:bg-gray-50 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-gray-800"
            >
              <RefreshCcw className="h-4 w-4" />
              Refresh
            </button>
            <button
              type="button"
              onClick={exportSummary}
              className="inline-flex items-center gap-2 rounded-2xl border border-gray-200 px-4 py-3 text-sm font-medium text-gray-700 transition hover:bg-gray-50 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-gray-800"
            >
              <FileDown className="h-4 w-4" />
              Export Summary
            </button>
            <button
              type="button"
              onClick={exportOrders}
              disabled={orders.length === 0}
              className="inline-flex items-center gap-2 rounded-2xl bg-primary px-4 py-3 text-sm font-medium text-white transition hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-60"
            >
              <FileDown className="h-4 w-4" />
              Export Orders
            </button>
            <button
              type="button"
              onClick={exportPayments}
              disabled={payments.length === 0}
              className="inline-flex items-center gap-2 rounded-2xl bg-gray-900 px-4 py-3 text-sm font-medium text-white transition hover:bg-gray-800 disabled:cursor-not-allowed disabled:opacity-60 dark:bg-white dark:text-gray-900 dark:hover:bg-gray-100"
            >
              <FileDown className="h-4 w-4" />
              Export Payments
            </button>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap gap-3">
          <span className="inline-flex items-center gap-2 rounded-full border border-blue-100 bg-blue-50 px-3 py-1.5 text-sm font-medium text-primary dark:border-blue-500/20 dark:bg-blue-500/10 dark:text-blue-300">
            <ShieldAlert className="h-4 w-4" />
            Subscriber share {subscriberShare}%
          </span>
          <span className="inline-flex rounded-full border border-gray-200 bg-white px-3 py-1.5 text-sm font-medium text-gray-600 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-300">
            Generated {format(new Date(), "dd MMM yyyy, hh:mm a")}
          </span>
        </div>
      </div>
 
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {metricsQuery.isPending ||
        dailyRentalsQuery.isPending ||
        ordersQuery.isPending ||
        paymentsQuery.isPending ? (
          Array.from({ length: 4 }, (_, index) => (
            <LoadingBlock key={index} className="h-40" />
          ))
        ) : (
          <>
            <StatCard
              title="Orders Tracked"
              value={numberFormatter.format(ordersQuery.data?.total ?? 0)}
              detail={`Latest sample: ${numberFormatter.format(orders.length)} orders`}
              tone="bg-blue-50 text-primary dark:bg-blue-500/10 dark:text-blue-300"
              icon={Package}
            />
            <StatCard
              title="Gross Collected"
              value={currencyFormatter.format(paymentSummary?.totalCollected ?? 0)}
              detail={`${numberFormatter.format(paymentSummary?.failedPayments ?? 0)} failed payments`}
              tone="bg-emerald-50 text-emerald-600 dark:bg-emerald-500/10 dark:text-emerald-300"
              icon={TrendingUp}
            />
            <StatCard
              title="Platform Net"
              value={currencyFormatter.format(paymentSummary?.platformNet ?? 0)}
              detail={`${currencyFormatter.format(paymentSummary?.totalRefunded ?? 0)} refunded`}
              tone="bg-sky-50 text-sky-600 dark:bg-sky-500/10 dark:text-sky-300"
              icon={Wallet}
            />
            <StatCard
              title="30-Day Rental Demand"
              value={numberFormatter.format(rentalsLast30Days)}
              detail={`${numberFormatter.format(metrics?.activeRentals ?? 0)} active rentals live`}
              tone="bg-amber-50 text-amber-600 dark:bg-amber-500/10 dark:text-amber-300"
              icon={ShieldAlert}
            />
          </>
        )}
      </div>

      <div className="mt-6 grid gap-6 2xl:grid-cols-[minmax(0,1.3fr)_minmax(360px,1fr)]">
        {weeklyRevenueQuery.isPending ? (
          <LoadingBlock className="h-[360px]" />
        ) : (
          <Panel
            title="Weekly Revenue"
            subtitle="Last 12 weeks of billed rental revenue"
            action={
              <Link
                to="/payments"
                className="text-sm font-medium text-primary transition hover:text-blue-700"
              >
                Open payments
              </Link>
            }
          >
            {weeklyRevenue.length === 0 ? (
              <EmptyState message="Revenue data will appear after successful payments are recorded." />
            ) : (
              <div className="h-[280px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={weeklyRevenue}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" />
                    <XAxis
                      dataKey="week"
                      tick={{ fill: "#6B7280", fontSize: 12 }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      tick={{ fill: "#6B7280", fontSize: 12 }}
                      axisLine={false}
                      tickLine={false}
                      tickFormatter={(value: number) => currencyFormatter.format(value)}
                    />
                    <Tooltip
                      contentStyle={{ borderRadius: "12px", borderColor: "#E5E7EB" }}
                      formatter={(value: number) => currencyFormatter.format(value)}
                    />
                    <Bar dataKey="amount" fill="#1D4ED8" radius={[8, 8, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </Panel>
        )}

        {ordersQuery.isPending ? (
          <LoadingBlock className="h-[360px]" />
        ) : (
          <Panel
            title="Recent Order Status Mix"
            subtitle={`Status distribution across the latest ${numberFormatter.format(orders.length)} orders`}
            action={
              <Link
                to="/orders"
                className="text-sm font-medium text-primary transition hover:text-blue-700"
              >
                Open orders
              </Link>
            }
          >
            {orderStatusData.length === 0 ? (
              <EmptyState message="Order status reporting will appear once rentals start flowing through the platform." />
            ) : (
              <>
                <div className="h-[240px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={orderStatusData} layout="vertical" margin={{ left: 12 }}>
                      <CartesianGrid
                        strokeDasharray="3 3"
                        stroke="#E5E7EB"
                        horizontal={false}
                      />
                      <XAxis type="number" allowDecimals={false} axisLine={false} tickLine={false} />
                      <YAxis
                        type="category"
                        dataKey="status"
                        width={90}
                        axisLine={false}
                        tickLine={false}
                        tick={{ fill: "#6B7280", fontSize: 12 }}
                      />
                      <Tooltip
                        contentStyle={{ borderRadius: "12px", borderColor: "#E5E7EB" }}
                        formatter={(value: number) => `${numberFormatter.format(value)} orders`}
                      />
                      <Bar dataKey="count" radius={[0, 10, 10, 0]}>
                        {orderStatusData.map((entry) => (
                          <Cell
                            key={entry.status}
                            fill={statusColors[entry.status] ?? "#6B7280"}
                          />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>

                <div className="mt-4 flex flex-wrap gap-3">
                  {orderStatusData.map((entry) => (
                    <span
                      key={entry.status}
                      className={cn(
                        "inline-flex rounded-full px-3 py-1.5 text-sm font-medium",
                        orderStatusClasses[entry.status] ??
                          "bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300"
                      )}
                    >
                      {entry.status}: {numberFormatter.format(entry.count)}
                    </span>
                  ))}
                </div>
              </>
            )}
          </Panel>
        )}
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-[minmax(0,1.2fr)_minmax(320px,0.9fr)]">
        {ordersQuery.isPending ? (
          <LoadingBlock className="h-[420px]" />
        ) : (
          <Panel
            title="Top Tools"
            subtitle={`Highest-earning tools across the latest ${numberFormatter.format(orders.length)} orders`}
          >
            {topTools.length === 0 ? (
              <EmptyState message="Top-performing tools will appear once new rentals are created." />
            ) : (
              <div className="overflow-hidden rounded-3xl border border-gray-200 dark:border-gray-800">
                <div className="overflow-x-auto">
                  <table className="min-w-full divide-y divide-gray-200 dark:divide-gray-800">
                    <thead className="bg-gray-50 dark:bg-gray-950">
                      <tr>
                        <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-[0.18em] text-gray-500 dark:text-gray-400">
                          Tool
                        </th>
                        <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-[0.18em] text-gray-500 dark:text-gray-400">
                          Orders
                        </th>
                        <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-[0.18em] text-gray-500 dark:text-gray-400">
                          Revenue
                        </th>
                        <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-[0.18em] text-gray-500 dark:text-gray-400">
                          Last booked
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-200 dark:divide-gray-800">
                      {topTools.map((tool) => (
                        <tr
                          key={tool.id}
                          className="transition hover:bg-blue-50/60 dark:hover:bg-blue-500/10"
                        >
                          <td className="px-4 py-4">
                            <p className="font-medium text-gray-900 dark:text-white">{tool.name}</p>
                            <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                              {truncateId(tool.id)}
                            </p>
                          </td>
                          <td className="px-4 py-4 text-sm text-gray-600 dark:text-gray-300">
                            {numberFormatter.format(tool.orders)}
                          </td>
                          <td className="px-4 py-4 text-sm font-semibold text-gray-900 dark:text-white">
                            {currencyFormatter.format(tool.revenue)}
                          </td>
                          <td className="px-4 py-4 text-sm text-gray-600 dark:text-gray-300">
                            {formatDistanceToNow(parseISO(tool.lastBookedAt), { addSuffix: true })}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </Panel>
        )}

        {ordersQuery.isPending || paymentsQuery.isPending ? (
          <LoadingBlock className="h-[420px]" />
        ) : (
          <Panel
            title="Audit Watchlist"
            subtitle="Disputes, refunds, and failures that deserve attention"
            action={
              <Link
                to="/notifications"
                className="text-sm font-medium text-primary transition hover:text-blue-700"
              >
                Open notifications
              </Link>
            }
          >
            {watchlist.length === 0 ? (
              <EmptyState message="No disputes, refunds, or failed payments are visible in the latest activity window." />
            ) : (
              <div className="space-y-4">
                {watchlist.map((item) => (
                  <Link
                    key={`${item.label}-${item.id}`}
                    to={item.href}
                    className="block rounded-3xl border border-gray-200 p-4 transition hover:border-primary hover:bg-blue-50/40 dark:border-gray-800 dark:hover:bg-blue-500/10"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <span
                          className={cn(
                            "inline-flex rounded-full px-2.5 py-1 text-xs font-semibold",
                            item.tone
                          )}
                        >
                          {item.label}
                        </span>
                        <p className="mt-3 truncate text-sm font-semibold text-gray-900 dark:text-white">
                          {item.detail}
                        </p>
                        <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                          {format(parseISO(item.at), "dd MMM yyyy, hh:mm a")}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="text-sm font-semibold text-gray-900 dark:text-white">
                          {item.amount}
                        </p>
                        <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                          {formatDistanceToNow(parseISO(item.at), { addSuffix: true })}
                        </p>
                      </div>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </Panel>
        )}
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-[minmax(0,1.1fr)_minmax(320px,0.9fr)]">
        {paymentsQuery.isPending ? (
          <LoadingBlock className="h-[260px]" />
        ) : (
          <Panel
            title="Payment Mix"
            subtitle={`Transaction mix across the latest ${numberFormatter.format(payments.length)} payments`}
            action={
              <Link
                to="/payments"
                className="text-sm font-medium text-primary transition hover:text-blue-700"
              >
                Review finance
              </Link>
            }
          >
            {paymentTypeData.length === 0 ? (
              <EmptyState message="Payment mix will appear after transactions are captured." />
            ) : (
              <div className="flex flex-wrap gap-3">
                {paymentTypeData.map(([type, count]) => (
                  <span
                    key={type}
                    className={cn(
                      "inline-flex rounded-full px-3 py-1.5 text-sm font-medium",
                      paymentTypeClasses[type] ??
                        "bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300"
                    )}
                  >
                    {type}: {numberFormatter.format(count)}
                  </span>
                ))}
              </div>
            )}
          </Panel>
        )}

        {paymentsQuery.isPending ? (
          <LoadingBlock className="h-[260px]" />
        ) : (
          <Panel
            title="Exception Snapshot"
            subtitle="Quick finance flags from recent activity"
          >
            <div className="flex flex-wrap gap-3">
              {payments
                .filter((payment) => payment.status === "FAILED" || payment.status === "REFUNDED")
                .slice(0, 4)
                .map((payment) => (
                  <span
                    key={payment.id}
                    className={cn(
                      "inline-flex rounded-full px-3 py-1.5 text-sm font-medium",
                      paymentStatusClasses[payment.status] ??
                        "bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300"
                    )}
                  >
                    {payment.status}: {truncateId(payment.id, 6, 4)}
                  </span>
                ))}
              {payments.filter(
                (payment) => payment.status === "FAILED" || payment.status === "REFUNDED"
              ).length === 0 && (
                <p className="text-sm text-gray-500 dark:text-gray-400">
                  No finance exceptions surfaced in the latest payment sample.
                </p>
              )}
            </div>
          </Panel>
        )}
      </div>
    </section>
  );
}
