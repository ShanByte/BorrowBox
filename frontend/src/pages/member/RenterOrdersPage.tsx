import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, CalendarDays, PackageCheck, Truck } from "lucide-react";
import { Link } from "react-router-dom";

import {
  WorkspaceChip,
  WorkspaceEmptyState,
  WorkspaceHero,
  WorkspaceMetricCard,
  WorkspacePanel
} from "../../components/member/WorkspacePrimitives";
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
      <WorkspaceHero
        kicker="Renter orders"
        title="Track every rental from one place."
        description="Follow booking approvals, delivery assignments, live rental windows, payments, and completed orders without leaving the renter workspace."
        actions={
          <Link
            to="/app/browse"
            className="inline-flex items-center gap-2 rounded-xl bg-accent px-5 py-3 text-sm font-semibold text-white transition-all hover:bg-accent-700"
          >
            Browse tools
            <ArrowRight className="h-4 w-4" />
          </Link>
        }
        stats={[
          { label: "Active", value: String(summary.active), detail: "Pending to in-use" },
          { label: "Moving", value: String(summary.deliveryInFlight), detail: "Delivery in flight" },
          { label: "Completed", value: String(summary.completed), detail: "Finished rentals" }
        ]}
      />

      <div className="grid gap-5 md:grid-cols-3">
        <WorkspaceMetricCard
          title="Active bookings"
          value={String(summary.active)}
          description="Orders still moving through confirmation or live rental use."
          icon={CalendarDays}
          accent="accent"
        />
        <WorkspaceMetricCard
          title="Deliveries moving"
          value={String(summary.deliveryInFlight)}
          description="Bookings that currently have live delivery progress."
          icon={Truck}
          accent="navy"
        />
        <WorkspaceMetricCard
          title="Completed rentals"
          value={String(summary.completed)}
          description="Orders that have already returned and closed successfully."
          icon={PackageCheck}
          accent="success"
        />
      </div>

      <WorkspacePanel
        kicker="Filters"
        title="Rental activity"
        description="Focus on one order status or scan everything in a single timeline."
      >
        <div className="flex flex-wrap gap-2">
          {statusOptions.map((status) => {
            const active = statusFilter === status;

            return (
              <button
                key={status || "ALL"}
                type="button"
                onClick={() => setStatusFilter(status)}
                className={`rounded-full px-4 py-2 text-sm font-semibold transition-all ${
                  active
                    ? "bg-accent text-white shadow-sm"
                    : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                }`}
              >
                {status ? formatStatusLabel(status) : "All statuses"}
              </button>
            );
          })}
        </div>

        <div className="mt-6 space-y-4">
          {ordersQuery.data?.items.map((order) => (
            <Link
              key={order.id}
              to={`/my-orders/${order.id}`}
              className="product-card--interactive block rounded-card border border-slate-200 bg-white p-5 shadow-card"
            >
              <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                <div>
                  <div className="flex flex-wrap items-center gap-3">
                    <h3 className="text-xl font-extrabold tracking-tight text-ink">{order.tool.name}</h3>
                    <WorkspaceChip>{formatStatusLabel(order.status)}</WorkspaceChip>
                    <WorkspaceChip tone="navy">
                      Delivery {formatStatusLabel(order.deliveryStatus)}
                    </WorkspaceChip>
                  </div>
                  <p className="mt-3 text-sm leading-6 text-muted">
                    Owner: {order.owner.name} · {formatDateTime(order.startDatetime)} to {formatDateTime(order.endDatetime)}
                  </p>
                </div>

                <div className="grid gap-2 text-sm text-muted lg:text-right">
                  <span>Total: {formatCurrency(order.totalAmount)}</span>
                  <span>Deposit: {formatCurrency(order.securityDeposit)}</span>
                  <span>Created: {formatDateTime(order.createdAt)}</span>
                </div>
              </div>
            </Link>
          ))}

          {!ordersQuery.isPending && !ordersQuery.data?.items.length ? (
            <WorkspaceEmptyState
              title="No renter orders matched this filter"
              description="Try another status or browse new tools to start the next booking."
            />
          ) : null}
        </div>
      </WorkspacePanel>
    </div>
  );
}
