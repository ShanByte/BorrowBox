import { useState, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import type { ColumnDef, SortingState } from "@tanstack/react-table";
import {
  flexRender,
  getCoreRowModel,
  getSortedRowModel,
  useReactTable
} from "@tanstack/react-table";
import { format, formatDistanceToNow, parseISO } from "date-fns";
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  ChevronDown,
  ChevronUp,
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
import { cn } from "../../utils/cn";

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
  PENDING: "bg-amber-100 text-amber-800",
  CONFIRMED: "bg-sky-100 text-sky-800",
  ACTIVE: "bg-[#dff8ef] text-[#0f7b61]",
  COMPLETED: "bg-emerald-100 text-emerald-800",
  CANCELLED: "bg-red-100 text-red-700",
  DISPUTED: "bg-orange-100 text-orange-700"
};

const orderColumns: ColumnDef<DashboardOrder>[] = [
  {
    accessorKey: "id",
    header: "Order ID",
    cell: ({ row }) => <span className="font-semibold text-ink">#{row.original.id.slice(0, 8)}</span>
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
      <span className="font-semibold text-ink">{currencyFormatter.format(row.original.amount)}</span>
    )
  },
  {
    accessorKey: "status",
    header: "Status",
    cell: ({ row }) => (
      <span
        className={cn(
          "inline-flex rounded-full px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.12em]",
          statusClasses[row.original.status] ?? "bg-slate-100 text-slate-700"
        )}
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
  return <div className="h-44 animate-pulse rounded-card bg-slate-200/80" />;
}

function ChartSkeleton() {
  return <div className="h-[360px] animate-pulse rounded-card bg-slate-200/80" />;
}

function TableSkeleton() {
  return (
    <div className="product-card overflow-hidden border border-slate-200">
      <div className="border-b border-slate-200 px-6 py-5">
        <div className="h-5 w-40 animate-pulse rounded-full bg-slate-200" />
      </div>
      <div className="space-y-3 px-6 py-5">
        {Array.from({ length: 6 }, (_, index) => (
          <div key={`table-skeleton-${index}`} className="h-14 animate-pulse rounded-2xl bg-slate-100" />
        ))}
      </div>
    </div>
  );
}

function TransactionsSkeleton() {
  return (
    <div className="product-card border border-slate-200 p-6">
      <div className="h-5 w-36 animate-pulse rounded-full bg-slate-200" />
      <div className="mt-6 space-y-4">
        {Array.from({ length: 5 }, (_, index) => (
          <div key={`transaction-skeleton-${index}`} className="h-16 animate-pulse rounded-2xl bg-slate-100" />
        ))}
      </div>
    </div>
  );
}

function DashboardErrorState({ onRetry }: { onRetry: () => void }) {
  return (
    <section className="py-6">
      <div className="product-card border border-red-200 bg-red-50 p-10 text-center">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-red-100 text-red-600">
          <AlertTriangle className="h-7 w-7" />
        </div>
        <h1 className="mt-5 text-3xl font-extrabold tracking-tight text-ink">Failed to load dashboard</h1>
        <p className="mt-3 text-sm leading-7 text-muted">
          One or more dashboard requests failed. Retry after checking the admin routes.
        </p>
        <button
          type="button"
          onClick={onRetry}
          className="mt-6 inline-flex items-center gap-2 rounded-xl bg-accent px-5 py-3 text-sm font-semibold text-white transition-all duration-200 hover:bg-accent-700"
        >
          <RefreshCcw className="h-4 w-4" />
          Retry
        </button>
      </div>
    </section>
  );
}

function MetricCard({
  icon: Icon,
  label,
  value,
  trend,
  isCurrency,
  inverseTrend = false,
  gradient,
  chipTone
}: {
  icon: LucideIcon;
  label: string;
  value: number;
  trend: number;
  isCurrency?: boolean;
  inverseTrend?: boolean;
  gradient: string;
  chipTone: string;
}) {
  const isPositive = inverseTrend ? trend <= 0 : trend >= 0;
  const TrendIcon = isPositive ? TrendingUp : TrendingDown;

  return (
    <article
      className={cn(
        "rounded-card p-6 text-white shadow-card transition-all duration-300 ease-product hover:-translate-y-1 hover:shadow-card-hover",
        gradient
      )}
    >
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-white/80">{label}</p>
          <p className="mt-4 text-4xl font-extrabold tracking-tight">{formatMetricValue(value, isCurrency)}</p>
        </div>
        <div className={cn("rounded-2xl p-3 text-white shadow-lg", chipTone)}>
          <Icon className="h-5 w-5" />
        </div>
      </div>
      <div className="mt-8 flex items-center justify-between gap-3">
        <span className="text-sm text-white/80">Compared with yesterday</span>
        <span
          className={cn(
            "inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold",
            isPositive ? "bg-white/18 text-white" : "bg-black/15 text-white"
          )}
        >
          <TrendIcon className="h-3.5 w-3.5" />
          {Math.abs(trend).toFixed(1)}%
        </span>
      </div>
    </article>
  );
}

function ChartCard({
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
    <article className="product-card border border-slate-200 p-6">
      <div className="mb-6 flex items-start justify-between gap-4">
        <div>
          <p className="section-kicker">Analytics</p>
          <h2 className="mt-3 text-2xl font-extrabold tracking-tight text-ink">{title}</h2>
          <p className="mt-2 text-sm leading-6 text-muted">{subtitle}</p>
        </div>
        {action}
      </div>
      {children}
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
    <div className="rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-card">
      <p className="text-xs font-semibold uppercase tracking-[0.16em] text-muted">
        {format(parseISO(label), "dd MMM yyyy")}
      </p>
      <p className="mt-2 text-sm font-semibold text-ink">{payload[0]?.value ?? 0} rentals</p>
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
    <div className="rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-card">
      <p className="text-xs font-semibold uppercase tracking-[0.16em] text-muted">{label}</p>
      <p className="mt-2 text-sm font-semibold text-ink">
        {currencyFormatter.format(payload[0]?.value ?? 0)}
      </p>
    </div>
  );
}

function SortableHeader({
  label,
  direction,
  canSort
}: {
  label: string;
  direction: false | "asc" | "desc";
  canSort: boolean;
}) {
  return (
    <span className="inline-flex items-center gap-2">
      {label}
      {canSort ? (
        direction === "asc" ? (
          <ChevronUp className="h-3.5 w-3.5" />
        ) : direction === "desc" ? (
          <ChevronDown className="h-3.5 w-3.5" />
        ) : (
          <span className="flex flex-col text-slate-300">
            <ChevronUp className="-mb-1 h-3 w-3" />
            <ChevronDown className="h-3 w-3" />
          </span>
        )
      ) : null}
    </span>
  );
}

export function DashboardPage() {
  const navigate = useNavigate();
  const [sorting, setSorting] = useState<SortingState>([{ id: "createdAt", desc: true }]);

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
    state: { sorting },
    onSortingChange: setSorting,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel()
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
        { name: "Subscribers", value: subscriptionData.subscribers, color: "#00C897" },
        { name: "Free", value: subscriptionData.free, color: "#D8E0EC" }
      ]
    : [];
  const transactions = recentTransactionsQuery.data ?? [];

  return (
    <section className="space-y-6 py-4">
      <div className="overflow-hidden rounded-card bg-[linear-gradient(135deg,#0f2a47_0%,#163759_55%,#00c897_135%)] p-8 text-white shadow-card-hover">
        <div className="flex flex-col gap-5 xl:flex-row xl:items-end xl:justify-between">
          <div className="max-w-3xl">
            <p className="text-xs font-semibold uppercase tracking-[0.24em] text-white/75">
              BorrowBox Control Room
            </p>
            <h1 className="mt-4 text-4xl font-extrabold tracking-tight sm:text-5xl">
              See the full marketplace pulse at a glance.
            </h1>
            <p className="mt-4 max-w-2xl text-sm leading-7 text-white/80 sm:text-base">
              Gradient metrics, live rental movement, subscriber mix, recent orders, and fresh
              payments are all wired into one cleaner operating view for the admin team.
            </p>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div className="rounded-3xl border border-white/15 bg-white/10 px-4 py-4 backdrop-blur-sm">
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-white/65">Refresh</p>
              <p className="mt-2 text-lg font-bold">60 sec</p>
            </div>
            <div className="rounded-3xl border border-white/15 bg-white/10 px-4 py-4 backdrop-blur-sm">
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-white/65">Coverage</p>
              <p className="mt-2 text-lg font-bold">Users, tools, orders</p>
            </div>
            <div className="rounded-3xl border border-white/15 bg-white/10 px-4 py-4 backdrop-blur-sm">
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-white/65">Mode</p>
              <p className="mt-2 inline-flex items-center gap-2 text-lg font-bold">
                <RefreshCcw className="h-4 w-4" />
                Auto-refresh on
              </p>
            </div>
          </div>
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
              gradient="bg-[linear-gradient(135deg,#0f2a47_0%,#1d4365_100%)]"
              chipTone="bg-white/10"
            />
            <MetricCard
              icon={Package}
              label="Active Rentals"
              value={metrics?.activeRentals ?? 0}
              trend={trends.activeRentals ?? 0}
              gradient="bg-[linear-gradient(135deg,#0f2a47_0%,#00c897_140%)]"
              chipTone="bg-black/15"
            />
            <MetricCard
              icon={IndianRupee}
              label="Today's Revenue"
              value={metrics?.todayRevenue ?? 0}
              trend={trends.todayRevenue ?? 0}
              isCurrency
              gradient="bg-[linear-gradient(135deg,#f5a623_0%,#ff7a30_100%)]"
              chipTone="bg-white/15"
            />
            <MetricCard
              icon={ShieldAlert}
              label="Pending KYC"
              value={metrics?.pendingKyc ?? 0}
              trend={trends.pendingKyc ?? 0}
              inverseTrend
              gradient="bg-[linear-gradient(135deg,#7c2d12_0%,#e53e3e_100%)]"
              chipTone="bg-white/15"
            />
          </>
        )}
      </div>

      <div className="grid gap-6 xl:grid-cols-3">
        {dailyRentalsQuery.isPending ? (
          <ChartSkeleton />
        ) : (
          <ChartCard title="Daily rentals" subtitle="Rental request count across the last 30 days">
            <div className="h-[270px]">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={rentalsData}>
                  <CartesianGrid stroke="#d8e0ec" strokeDasharray="4 4" vertical={false} />
                  <XAxis
                    dataKey="date"
                    tickFormatter={(value: string) => format(parseISO(value), "MMM d")}
                    tick={{ fill: "#6B7A90", fontSize: 12 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{ fill: "#6B7A90", fontSize: 12 }}
                    allowDecimals={false}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip content={<DailyRentalsTooltip />} />
                  <Line
                    type="monotone"
                    dataKey="count"
                    stroke="#00C897"
                    strokeWidth={3}
                    dot={false}
                    activeDot={{ r: 5, fill: "#0F2A47" }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </ChartCard>
        )}

        {weeklyRevenueQuery.isPending ? (
          <ChartSkeleton />
        ) : (
          <ChartCard title="Weekly revenue" subtitle="Twelve-week payout trend with hover tooltips">
            <div className="h-[270px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={revenueData}>
                  <CartesianGrid stroke="#d8e0ec" strokeDasharray="4 4" vertical={false} />
                  <XAxis
                    dataKey="week"
                    tick={{ fill: "#6B7A90", fontSize: 12 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    tickFormatter={(value: number) => currencyFormatter.format(value)}
                    tick={{ fill: "#6B7A90", fontSize: 12 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip content={<RevenueTooltip />} />
                  <Bar dataKey="amount" fill="#0F2A47" radius={[12, 12, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </ChartCard>
        )}

        {subscriptionSplitQuery.isPending ? (
          <ChartSkeleton />
        ) : (
          <ChartCard title="Subscription split" subtitle="Subscriber share versus free users">
            <div className="relative h-[270px]">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={pieData}
                    dataKey="value"
                    innerRadius={72}
                    outerRadius={102}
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
                <span className="text-xs font-semibold uppercase tracking-[0.16em] text-muted">Audience</span>
                <span className="mt-2 text-4xl font-extrabold tracking-tight text-ink">
                  {numberFormatter.format(
                    (subscriptionData?.subscribers ?? 0) + (subscriptionData?.free ?? 0)
                  )}
                </span>
              </div>
            </div>

            <div className="mt-5 grid gap-3 sm:grid-cols-2">
              {pieData.map((entry) => (
                <div key={entry.name} className="rounded-2xl bg-slate-50 px-4 py-3">
                  <div className="flex items-center gap-3">
                    <span className="h-3 w-3 rounded-full" style={{ backgroundColor: entry.color }} />
                    <p className="text-sm font-semibold text-ink">{entry.name}</p>
                  </div>
                  <p className="mt-2 text-sm text-muted">{numberFormatter.format(entry.value)} accounts</p>
                </div>
              ))}
            </div>
          </ChartCard>
        )}
      </div>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,2fr)_minmax(340px,1fr)]">
        {recentOrdersQuery.isPending ? (
          <TableSkeleton />
        ) : (
          <div className="product-card overflow-hidden border border-slate-200">
            <div className="border-b border-slate-200 bg-slate-50/70 px-6 py-5">
              <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
                <div>
                  <p className="section-kicker">Operations</p>
                  <h2 className="mt-2 text-2xl font-extrabold tracking-tight text-ink">Recent orders</h2>
                  <p className="mt-2 text-sm leading-6 text-muted">
                    Striped rows, hover emphasis, and sortable columns for faster review.
                  </p>
                </div>
                <span className="rounded-full bg-[#dff8ef] px-3 py-1 text-xs font-semibold uppercase tracking-[0.14em] text-[#0f7b61]">
                  {table.getRowModel().rows.length} visible
                </span>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="min-w-full border-collapse">
                <thead className="bg-white">
                  {table.getHeaderGroups().map((headerGroup) => (
                    <tr key={headerGroup.id}>
                      {headerGroup.headers.map((header) => {
                        const canSort = header.column.getCanSort();
                        const direction = header.column.getIsSorted();

                        return (
                          <th
                            key={header.id}
                            className="px-6 py-4 text-left text-xs font-semibold uppercase tracking-[0.14em] text-muted"
                          >
                            {header.isPlaceholder ? null : (
                              <button
                                type="button"
                                onClick={canSort ? header.column.getToggleSortingHandler() : undefined}
                                className={cn(
                                  "inline-flex items-center gap-2 transition-colors",
                                  canSort ? "hover:text-primary" : "cursor-default"
                                )}
                              >
                                <SortableHeader
                                  label={String(
                                    flexRender(header.column.columnDef.header, header.getContext())
                                  )}
                                  direction={direction}
                                  canSort={canSort}
                                />
                              </button>
                            )}
                          </th>
                        );
                      })}
                    </tr>
                  ))}
                </thead>

                <tbody>
                  {table.getRowModel().rows.length === 0 ? (
                    <tr>
                      <td colSpan={orderColumns.length} className="px-6 py-12 text-center text-sm text-muted">
                        No recent orders found.
                      </td>
                    </tr>
                  ) : (
                    table.getRowModel().rows.map((row, index) => (
                      <tr
                        key={row.id}
                        onClick={() => navigate(`/orders/${row.original.id}`)}
                        className={cn(
                          "cursor-pointer border-t border-slate-200 text-sm text-muted transition-all duration-200 hover:bg-[#eef8f5]",
                          index % 2 === 0 ? "bg-white" : "bg-slate-50/70"
                        )}
                      >
                        {row.getVisibleCells().map((cell) => (
                          <td key={cell.id} className="px-6 py-4">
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
          <aside className="product-card border border-slate-200 p-6">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="section-kicker">Payments</p>
                <h2 className="mt-2 text-2xl font-extrabold tracking-tight text-ink">Live transactions</h2>
                <p className="mt-2 text-sm leading-6 text-muted">
                  Incoming payments and refunds with the freshest activity first.
                </p>
              </div>
              <span className="rounded-full bg-[#fff4de] px-3 py-1 text-xs font-semibold uppercase tracking-[0.14em] text-[#b46b00]">
                Realtime
              </span>
            </div>

            <div className="mt-6 space-y-4">
              {transactions.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-slate-200 px-4 py-10 text-center text-sm text-muted">
                  No transactions recorded yet.
                </div>
              ) : (
                transactions.map((transaction) => {
                  const isRefund = transaction.type === "REFUND" || transaction.status === "REFUNDED";
                  const ArrowIcon = isRefund ? ArrowDownRight : ArrowUpRight;

                  return (
                    <div key={transaction.id} className="rounded-3xl bg-slate-50 p-4">
                      <div className="flex items-start gap-3">
                        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-primary text-sm font-semibold text-white">
                          {getInitials(transaction.userName)}
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-start justify-between gap-3">
                            <div className="min-w-0">
                              <p className="truncate text-sm font-semibold text-ink">{transaction.userName}</p>
                              <p className="mt-1 text-xs text-muted">
                                {formatDistanceToNow(
                                  parseISO(transaction.completedAt ?? transaction.createdAt),
                                  { addSuffix: true }
                                )}
                              </p>
                            </div>
                            <span
                              className={cn(
                                "inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold",
                                isRefund ? "bg-red-100 text-red-700" : "bg-[#fff4de] text-[#b46b00]"
                              )}
                            >
                              <ArrowIcon className="h-3.5 w-3.5" />
                              {isRefund ? "-" : "+"}
                              {currencyFormatter.format(transaction.amount)}
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            <Link
              to="/payments"
              className="mt-6 inline-flex items-center gap-2 text-sm font-semibold text-primary transition-colors hover:text-accent"
            >
              See all payments
              <ArrowUpRight className="h-4 w-4" />
            </Link>
          </aside>
        )}
      </div>
    </section>
  );
}
