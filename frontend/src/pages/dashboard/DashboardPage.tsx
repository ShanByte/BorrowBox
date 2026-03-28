import { useQuery } from "@tanstack/react-query";
import type { ColumnDef } from "@tanstack/react-table";
import { flexRender, getCoreRowModel, useReactTable } from "@tanstack/react-table";
import { format, formatDistanceToNow, parseISO } from "date-fns";
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  IndianRupee,
  Package,
  RefreshCcw,
  ShieldAlert,
  TrendingDown,
  TrendingUp,
  Users,
  type LucideIcon
} from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from "recharts";

import {
  type DashboardOrder,
  getDailyRentals,
  getMetrics,
  getRecentOrders,
  getRecentTransactions,
  getSubscriptionSplit,
  getWeeklyRevenue
} from "../../services/dashboard.service";

const queryOptions = {
  staleTime: 30_000,
  refetchInterval: 60_000
};

const currencyFormatter = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 0
});

const numberFormatter = new Intl.NumberFormat("en-IN");

const statusClasses: Record<string, string> = {
  PENDING: "bg-yellow-100 text-yellow-700 dark:bg-yellow-500/15 dark:text-yellow-300",
  CONFIRMED: "bg-blue-100 text-blue-700 dark:bg-blue-500/15 dark:text-blue-300",
  ACTIVE: "bg-blue-100 text-blue-700 dark:bg-blue-500/15 dark:text-blue-300",
  COMPLETED: "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300",
  CANCELLED: "bg-red-100 text-red-700 dark:bg-red-500/15 dark:text-red-300",
  DISPUTED: "bg-orange-100 text-orange-700 dark:bg-orange-500/15 dark:text-orange-300"
};

const orderColumns: ColumnDef<DashboardOrder>[] = [
  {
    accessorKey: "id",
    header: "Order ID",
    cell: ({ row }) => (
      <span className="font-medium text-gray-900 dark:text-white">
        #{row.original.id.slice(0, 8)}
      </span>
    )
  },
  {
    accessorKey: "tool",
    header: "Tool"
  },
  {
    accessorKey: "renter",
    header: "Renter"
  },
  {
    accessorKey: "amount",
    header: "Amount",
    cell: ({ row }) => (
      <span className="font-medium text-gray-900 dark:text-white">
        {currencyFormatter.format(row.original.amount)}
      </span>
    )
  },
  {
    accessorKey: "status",
    header: "Status",
    cell: ({ row }) => (
      <span
        className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${
          statusClasses[row.original.status] ??
          "bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300"
        }`}
      >
        {row.original.status}
      </span>
    )
  },
  {
    accessorKey: "createdAt",
    header: "Date",
    cell: ({ row }) => format(parseISO(row.original.createdAt), "dd MMM yyyy")
  }
];

function formatMetricValue(value: number, isCurrency?: boolean) {
  return isCurrency ? currencyFormatter.format(value) : numberFormatter.format(value);
}

function getInitials(name: string) {
  const initials = name
    .split(/\s+/)
    .map((part) => part.charAt(0))
    .join("")
    .slice(0, 2)
    .toUpperCase();

  return initials || "BB";
}

function MetricSkeleton() {
  return <div className="h-40 animate-pulse rounded-2xl bg-gray-200 dark:bg-gray-800" />;
}

function ChartSkeleton() {
  return <div className="h-[340px] animate-pulse rounded-2xl bg-gray-200 dark:bg-gray-800" />;
}

function TableSkeleton() {
  return (
    <div className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm dark:border-gray-800 dark:bg-gray-900">
      <div className="border-b border-gray-200 px-6 py-4 dark:border-gray-800">
        <div className="h-5 w-40 animate-pulse rounded bg-gray-200 dark:bg-gray-800" />
      </div>
      <div className="space-y-3 px-6 py-4">
        {Array.from({ length: 5 }, (_, index) => (
          <div
            key={`table-skeleton-${index}`}
            className="h-14 animate-pulse rounded-xl bg-gray-100 dark:bg-gray-800"
          />
        ))}
      </div>
    </div>
  );
}

function TransactionsSkeleton() {
  return (
    <div className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm dark:border-gray-800 dark:bg-gray-900">
      <div className="h-5 w-32 animate-pulse rounded bg-gray-200 dark:bg-gray-800" />
      <div className="mt-6 space-y-4">
        {Array.from({ length: 5 }, (_, index) => (
          <div
            key={`transaction-skeleton-${index}`}
            className="h-14 animate-pulse rounded-xl bg-gray-100 dark:bg-gray-800"
          />
        ))}
      </div>
    </div>
  );
}

function ChartCard({
  title,
  subtitle,
  children
}: {
  title: string;
  subtitle: string;
  children: React.ReactNode;
}) {
  return (
    <article className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm transition-colors duration-200 ease-in-out dark:border-gray-800 dark:bg-gray-900">
      <div className="mb-5">
        <h2 className="text-lg font-semibold text-gray-900 dark:text-white">{title}</h2>
        <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">{subtitle}</p>
      </div>
      {children}
    </article>
  );
}

function MetricCard({
  icon: Icon,
  label,
  value,
  trend,
  accent,
  isCurrency,
  inverseTrend = false
}: {
  icon: LucideIcon;
  label: string;
  value: number;
  trend: number;
  accent: string;
  isCurrency?: boolean;
  inverseTrend?: boolean;
}) {
  const isPositive = inverseTrend ? trend <= 0 : trend >= 0;
  const TrendIcon = isPositive ? TrendingUp : TrendingDown;
  const trendTextClass = isPositive
    ? "text-emerald-600 dark:text-emerald-400"
    : "text-red-600 dark:text-red-400";

  return (
    <article className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm transition-colors duration-200 ease-in-out dark:border-gray-800 dark:bg-gray-900">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-gray-500 dark:text-gray-400">{label}</p>
          <p className="mt-4 text-3xl font-semibold text-gray-900 dark:text-white">
            {formatMetricValue(value, isCurrency)}
          </p>
        </div>
        <div className={`rounded-2xl p-3 ${accent}`}>
          <Icon className="h-5 w-5" />
        </div>
      </div>
      <div className={`mt-5 flex items-center gap-2 text-sm font-medium ${trendTextClass}`}>
        <TrendIcon className="h-4 w-4" />
        <span>{Math.abs(trend).toFixed(1)}% vs yesterday</span>
      </div>
    </article>
  );
}

function DailyRentalsTooltip({
  active,
  payload,
  label
}: {
  active?: boolean;
  payload?: Array<{ value?: number }>;
  label?: string;
}) {
  if (!active || !payload?.length || !label) {
    return null;
  }

  return (
    <div className="rounded-xl border border-gray-200 bg-white px-3 py-2 shadow-sm dark:border-gray-700 dark:bg-gray-900">
      <p className="text-xs font-medium text-gray-500 dark:text-gray-400">
        {format(parseISO(label), "dd MMM yyyy")}
      </p>
      <p className="mt-1 text-sm font-semibold text-gray-900 dark:text-white">
        {payload[0]?.value ?? 0} rentals
      </p>
    </div>
  );
}

function RevenueTooltip({
  active,
  payload,
  label
}: {
  active?: boolean;
  payload?: Array<{ value?: number }>;
  label?: string;
}) {
  if (!active || !payload?.length || !label) {
    return null;
  }

  return (
    <div className="rounded-xl border border-gray-200 bg-white px-3 py-2 shadow-sm dark:border-gray-700 dark:bg-gray-900">
      <p className="text-xs font-medium text-gray-500 dark:text-gray-400">{label}</p>
      <p className="mt-1 text-sm font-semibold text-gray-900 dark:text-white">
        {currencyFormatter.format(payload[0]?.value ?? 0)}
      </p>
    </div>
  );
}

function DashboardErrorState({ onRetry }: { onRetry: () => void }) {
  return (
    <section className="py-6">
      <div className="rounded-2xl border border-red-200 bg-red-50 p-8 text-center dark:border-red-500/20 dark:bg-red-500/10">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-red-100 text-red-600 dark:bg-red-500/20 dark:text-red-300">
          <AlertTriangle className="h-6 w-6" />
        </div>
        <h1 className="mt-5 text-2xl font-semibold text-gray-900 dark:text-white">
          Failed to load dashboard
        </h1>
        <p className="mt-2 text-sm text-gray-600 dark:text-gray-400">
          One or more dashboard requests failed. Retry after checking the admin API routes.
        </p>
        <button
          type="button"
          onClick={onRetry}
          className="mt-6 inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-medium text-white transition-colors duration-200 ease-in-out hover:bg-primary/90"
        >
          <RefreshCcw className="h-4 w-4" />
          Retry
        </button>
      </div>
    </section>
  );
}

export function DashboardPage() {
  const navigate = useNavigate();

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
  const recentOrdersQuery = useQuery({
    queryKey: ["dashboard", "recent-orders", 10],
    queryFn: () => getRecentOrders(10),
    ...queryOptions
  });
  const recentTransactionsQuery = useQuery({
    queryKey: ["dashboard", "recent-transactions", 5],
    queryFn: () => getRecentTransactions(5),
    ...queryOptions
  });

  const hasError = [
    metricsQuery,
    dailyRentalsQuery,
    weeklyRevenueQuery,
    subscriptionSplitQuery,
    recentOrdersQuery,
    recentTransactionsQuery
  ].some((query) => query.isError);

  const handleRetry = () => {
    void Promise.all([
      metricsQuery.refetch(),
      dailyRentalsQuery.refetch(),
      weeklyRevenueQuery.refetch(),
      subscriptionSplitQuery.refetch(),
      recentOrdersQuery.refetch(),
      recentTransactionsQuery.refetch()
    ]);
  };

  const table = useReactTable({
    data: recentOrdersQuery.data ?? [],
    columns: orderColumns,
    getCoreRowModel: getCoreRowModel()
  });

  if (hasError) {
    return <DashboardErrorState onRetry={handleRetry} />;
  }

  const metrics = metricsQuery.data;
  const trends = metrics?.trends ?? {};
  const rentalsData = dailyRentalsQuery.data ?? [];
  const revenueData = weeklyRevenueQuery.data ?? [];
  const subscriptionData = subscriptionSplitQuery.data;
  const pieData = subscriptionData
    ? [
        { name: "Subscribers", value: subscriptionData.subscribers, color: "#1A56DB" },
        { name: "Free", value: subscriptionData.free, color: "#E5E7EB" }
      ]
    : [];
  const transactions = recentTransactionsQuery.data ?? [];

  return (
    <section className="py-6">
      <div className="mb-8">
        <p className="text-sm font-semibold uppercase tracking-[0.24em] text-primary">
          BorrowBox Admin
        </p>
        <div className="mt-3 flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <h1 className="text-3xl font-bold text-gray-900 dark:text-white">Dashboard</h1>
            <p className="mt-2 text-sm text-gray-600 dark:text-gray-400">
              Live platform snapshot with auto-refresh every 60 seconds.
            </p>
          </div>
          <span className="inline-flex w-fit items-center gap-2 rounded-full border border-blue-100 bg-blue-50 px-3 py-1.5 text-sm font-medium text-primary dark:border-blue-500/20 dark:bg-blue-500/10 dark:text-blue-300">
            <RefreshCcw className="h-4 w-4" />
            Auto-refresh enabled
          </span>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {metricsQuery.isPending ? (
          Array.from({ length: 4 }, (_, index) => <MetricSkeleton key={`metric-${index}`} />)
        ) : (
          <>
            <MetricCard
              icon={Users}
              label="Total Users"
              value={metrics?.totalUsers ?? 0}
              trend={trends.totalUsers ?? 0}
              accent="bg-blue-50 text-primary dark:bg-blue-500/10 dark:text-blue-300"
            />
            <MetricCard
              icon={Package}
              label="Active Rentals"
              value={metrics?.activeRentals ?? 0}
              trend={trends.activeRentals ?? 0}
              accent="bg-sky-50 text-sky-600 dark:bg-sky-500/10 dark:text-sky-300"
            />
            <MetricCard
              icon={IndianRupee}
              label="Today's Revenue"
              value={metrics?.todayRevenue ?? 0}
              trend={trends.todayRevenue ?? 0}
              accent="bg-emerald-50 text-emerald-600 dark:bg-emerald-500/10 dark:text-emerald-300"
              isCurrency
            />
            <MetricCard
              icon={ShieldAlert}
              label="Pending KYC"
              value={metrics?.pendingKyc ?? 0}
              trend={trends.pendingKyc ?? 0}
              accent="bg-amber-50 text-amber-600 dark:bg-amber-500/10 dark:text-amber-300"
              inverseTrend
            />
          </>
        )}
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-3">
        {dailyRentalsQuery.isPending ? (
          <ChartSkeleton />
        ) : (
          <ChartCard title="Daily Rentals" subtitle="Last 30 days">
            <div className="h-[260px]">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={rentalsData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" />
                  <XAxis
                    dataKey="date"
                    tickFormatter={(value: string) => format(parseISO(value), "MMM d")}
                    tick={{ fill: "#6B7280", fontSize: 12 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{ fill: "#6B7280", fontSize: 12 }}
                    allowDecimals={false}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip content={<DailyRentalsTooltip />} />
                  <Line
                    type="monotone"
                    dataKey="count"
                    stroke="#1A56DB"
                    strokeWidth={3}
                    dot={false}
                    activeDot={{ r: 5, fill: "#1A56DB" }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </ChartCard>
        )}

        {weeklyRevenueQuery.isPending ? (
          <ChartSkeleton />
        ) : (
          <ChartCard title="Weekly Revenue" subtitle="Last 12 weeks">
            <div className="h-[260px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={revenueData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" />
                  <XAxis
                    dataKey="week"
                    tick={{ fill: "#6B7280", fontSize: 12 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    tickFormatter={(value: number) => currencyFormatter.format(value)}
                    tick={{ fill: "#6B7280", fontSize: 12 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip content={<RevenueTooltip />} />
                  <Bar dataKey="amount" fill="#1A56DB" radius={[8, 8, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </ChartCard>
        )}

        {subscriptionSplitQuery.isPending ? (
          <ChartSkeleton />
        ) : (
          <ChartCard title="Subscription Split" subtitle="Subscribers vs free users">
            <div className="relative h-[260px]">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={pieData}
                    dataKey="value"
                    innerRadius={70}
                    outerRadius={96}
                    paddingAngle={4}
                    strokeWidth={0}
                  >
                    {pieData.map((entry) => (
                      <Cell key={entry.name} fill={entry.color} />
                    ))}
                  </Pie>
                </PieChart>
              </ResponsiveContainer>

              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-sm font-medium text-gray-500 dark:text-gray-400">Total</span>
                <span className="mt-1 text-3xl font-semibold text-gray-900 dark:text-white">
                  {numberFormatter.format(
                    (subscriptionData?.subscribers ?? 0) + (subscriptionData?.free ?? 0)
                  )}
                </span>
              </div>
            </div>

            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              {pieData.map((entry) => (
                <div
                  key={entry.name}
                  className="flex items-center gap-3 rounded-xl bg-gray-50 px-3 py-2 dark:bg-gray-800/80"
                >
                  <span
                    className="h-3 w-3 rounded-full"
                    style={{ backgroundColor: entry.color }}
                  />
                  <div>
                    <p className="text-sm font-medium text-gray-900 dark:text-white">
                      {entry.name}
                    </p>
                    <p className="text-xs text-gray-500 dark:text-gray-400">
                      {entry.name} ({numberFormatter.format(entry.value)})
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </ChartCard>
        )}
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-[minmax(0,2fr)_minmax(320px,1fr)]">
        {recentOrdersQuery.isPending ? (
          <TableSkeleton />
        ) : (
          <div className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm dark:border-gray-800 dark:bg-gray-900">
            <div className="border-b border-gray-200 px-6 py-4 dark:border-gray-800">
              <h2 className="text-lg font-semibold text-gray-900 dark:text-white">
                Recent Orders
              </h2>
              <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
                Latest rental activity across the platform.
              </p>
            </div>

            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-gray-200 dark:divide-gray-800">
                <thead className="bg-gray-50 dark:bg-gray-950">
                  {table.getHeaderGroups().map((headerGroup) => (
                    <tr key={headerGroup.id}>
                      {headerGroup.headers.map((header) => (
                        <th
                          key={header.id}
                          className="px-6 py-3 text-left text-xs font-semibold uppercase tracking-[0.18em] text-gray-500 dark:text-gray-400"
                        >
                          {header.isPlaceholder
                            ? null
                            : flexRender(
                                header.column.columnDef.header,
                                header.getContext()
                              )}
                        </th>
                      ))}
                    </tr>
                  ))}
                </thead>

                <tbody className="divide-y divide-gray-200 dark:divide-gray-800">
                  {table.getRowModel().rows.length === 0 ? (
                    <tr>
                      <td
                        colSpan={orderColumns.length}
                        className="px-6 py-10 text-center text-sm text-gray-500 dark:text-gray-400"
                      >
                        No recent orders found.
                      </td>
                    </tr>
                  ) : (
                    table.getRowModel().rows.map((row) => (
                      <tr
                        key={row.id}
                        onClick={() => navigate(`/orders/${row.original.id}`)}
                        className="cursor-pointer transition-colors duration-200 ease-in-out hover:bg-blue-50/70 dark:hover:bg-blue-500/10"
                      >
                        {row.getVisibleCells().map((cell) => (
                          <td
                            key={cell.id}
                            className="px-6 py-4 text-sm text-gray-600 dark:text-gray-300"
                          >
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
        )}

        {recentTransactionsQuery.isPending ? (
          <TransactionsSkeleton />
        ) : (
          <aside className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm dark:border-gray-800 dark:bg-gray-900">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-semibold text-gray-900 dark:text-white">
                  Live Transactions
                </h2>
                <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
                  Latest payment activity.
                </p>
              </div>
            </div>

            <div className="mt-6 space-y-4">
              {transactions.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-gray-200 px-4 py-8 text-center text-sm text-gray-500 dark:border-gray-700 dark:text-gray-400">
                  No transactions recorded yet.
                </div>
              ) : (
                transactions.map((transaction) => {
                  const isRefund =
                    transaction.type === "REFUND" || transaction.status === "REFUNDED";
                  const ArrowIcon = isRefund ? ArrowDownRight : ArrowUpRight;
                  const toneClasses = isRefund
                    ? "bg-red-50 text-red-600 dark:bg-red-500/10 dark:text-red-300"
                    : "bg-emerald-50 text-emerald-600 dark:bg-emerald-500/10 dark:text-emerald-300";

                  return (
                    <div
                      key={transaction.id}
                      className="flex items-start gap-3 rounded-2xl bg-gray-50 p-3 dark:bg-gray-800/80"
                    >
                      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-primary text-sm font-semibold text-white">
                        {getInitials(transaction.userName)}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <p className="truncate text-sm font-semibold text-gray-900 dark:text-white">
                              {transaction.userName}
                            </p>
                            <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                              {formatDistanceToNow(
                                parseISO(transaction.completedAt ?? transaction.createdAt),
                                { addSuffix: true }
                              )}
                            </p>
                          </div>
                          <span
                            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold ${toneClasses}`}
                          >
                            <ArrowIcon className="h-3.5 w-3.5" />
                            {isRefund ? "-" : "+"}
                            {currencyFormatter.format(transaction.amount)}
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            <Link
              to="/payments"
              className="mt-6 inline-flex text-sm font-medium text-primary transition-colors duration-200 ease-in-out hover:text-blue-700"
            >
              See all payments
            </Link>
          </aside>
        )}
      </div>
    </section>
  );
}
