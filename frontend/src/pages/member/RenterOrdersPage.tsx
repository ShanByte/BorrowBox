import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, CalendarDays, PackageCheck, Truck } from "lucide-react";
import { Link } from "react-router-dom";

import { getMemberOrders } from "../../services/member.service";
import { formatCurrency, formatDateTime, formatStatusLabel } from "../../utils/memberUi";

const statusOptions = ["", "PENDING", "CONFIRMED", "ACTIVE", "COMPLETED", "CANCELLED", "DISPUTED"];

export function RenterOrdersPage() {
  const [statusFilter, setStatusFilter] = useState("");

  const ordersQuery = useQuery({
    queryKey: ["renter", "orders", "list", statusFilter],
    queryFn: () =>
      getMemberOrders({
        scope: "renter",
        statuses: statusFilter ? [statusFilter] : undefined,
        limit: 30
      })
  });

  const summary = useMemo(() => {
    const items = ordersQuery.data?.items ?? [];
    return {
      active: items.filter((item) => ["PENDING", "CONFIRMED", "ACTIVE"].includes(item.status)).length,
      completed: items.filter((item) => item.status === "COMPLETED").length,
      deliveryInFlight: items.filter((item) =>
        ["ASSIGNED", "PICKED_UP", "OUT_FOR_DELIVERY", "RETURN_IN_TRANSIT"].includes(item.deliveryStatus)
      ).length
    };
  }, [ordersQuery.data]);

  return (
    <div className="space-y-6">
      <section className="rounded-[28px] border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div>
            <p className="text-sm font-semibold uppercase tracking-[0.24em] text-primary">
              My orders
            </p>
            <h2 className="mt-2 text-3xl font-bold text-slate-900">Track every rental from one place</h2>
            <p className="mt-3 max-w-3xl text-sm leading-6 text-slate-600">
              Follow booking approvals, delivery assignments, live rental windows, and completed
              orders without switching out of the renter app.
            </p>
          </div>

          <Link
            to="/app/browse"
            className="inline-flex items-center gap-2 rounded-2xl bg-primary px-4 py-3 text-sm font-medium text-white transition hover:bg-blue-700"
          >
            Browse tools
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        <div className="mt-6 grid gap-4 md:grid-cols-3">
          <div className="rounded-3xl bg-slate-50 p-5">
            <div className="flex items-center gap-3">
              <CalendarDays className="h-5 w-5 text-primary" />
              <p className="text-sm font-medium text-slate-500">Active bookings</p>
            </div>
            <p className="mt-3 text-3xl font-bold text-slate-900">{summary.active}</p>
          </div>
          <div className="rounded-3xl bg-slate-50 p-5">
            <div className="flex items-center gap-3">
              <Truck className="h-5 w-5 text-primary" />
              <p className="text-sm font-medium text-slate-500">Deliveries moving</p>
            </div>
            <p className="mt-3 text-3xl font-bold text-slate-900">{summary.deliveryInFlight}</p>
          </div>
          <div className="rounded-3xl bg-slate-50 p-5">
            <div className="flex items-center gap-3">
              <PackageCheck className="h-5 w-5 text-primary" />
              <p className="text-sm font-medium text-slate-500">Completed rentals</p>
            </div>
            <p className="mt-3 text-3xl font-bold text-slate-900">{summary.completed}</p>
          </div>
        </div>

        <div className="mt-6">
          <select
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value)}
            className="rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-primary"
          >
            {statusOptions.map((status) => (
              <option key={status || "ALL"} value={status}>
                {status ? formatStatusLabel(status) : "All statuses"}
              </option>
            ))}
          </select>
        </div>
      </section>

      <section className="space-y-4">
        {ordersQuery.data?.items.map((order) => (
          <Link
            key={order.id}
            to={`/my-orders/${order.id}`}
            className="block rounded-[28px] border border-slate-200 bg-white p-5 shadow-sm transition hover:border-primary hover:bg-blue-50"
          >
            <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
              <div>
                <div className="flex flex-wrap items-center gap-3">
                  <h3 className="text-xl font-semibold text-slate-900">{order.tool.name}</h3>
                  <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700">
                    {formatStatusLabel(order.status)}
                  </span>
                  <span className="rounded-full bg-blue-100 px-3 py-1 text-xs font-semibold text-primary">
                    Delivery {formatStatusLabel(order.deliveryStatus)}
                  </span>
                </div>
                <p className="mt-3 text-sm text-slate-500">
                  Owner: {order.owner.name} - {formatDateTime(order.startDatetime)} to{" "}
                  {formatDateTime(order.endDatetime)}
                </p>
              </div>

              <div className="grid gap-2 text-sm text-slate-600 lg:text-right">
                <span>Total: {formatCurrency(order.totalAmount)}</span>
                <span>Deposit: {formatCurrency(order.securityDeposit)}</span>
                <span>Created: {formatDateTime(order.createdAt)}</span>
              </div>
            </div>
          </Link>
        ))}

        {!ordersQuery.isPending && !ordersQuery.data?.items.length && (
          <div className="rounded-[28px] border border-dashed border-slate-300 bg-white p-8 text-sm text-slate-500 shadow-sm">
            No renter orders matched this filter yet.
          </div>
        )}
      </section>
    </div>
  );
}
