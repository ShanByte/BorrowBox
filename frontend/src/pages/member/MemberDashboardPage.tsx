import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  BadgeCheck,
  ClipboardList,
  PackagePlus,
  Search,
  Truck
} from "lucide-react";

import {
  getMemberOrders,
  getMyDeliveryJobs,
  getMyKyc,
  getOwnedTools,
  getPublicTools
} from "../../services/member.service";
import { useAuthStore } from "../../store/authStore";
import { getMemberWorkspaceRole } from "../../utils/authNavigation";
import { formatCurrency, formatDateTime, formatStatusLabel } from "../../utils/memberUi";

function SummaryCard({
  title,
  value,
  description,
  icon: Icon
}: {
  title: string;
  value: string;
  description: string;
  icon: typeof Search;
}) {
  return (
    <section className="rounded-[28px] border border-slate-200 bg-white p-6 shadow-sm">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-slate-500">{title}</p>
          <p className="mt-3 text-3xl font-bold text-slate-900">{value}</p>
          <p className="mt-2 text-sm leading-6 text-slate-500">{description}</p>
        </div>
        <div className="rounded-2xl bg-primary/10 p-3 text-primary">
          <Icon className="h-5 w-5" />
        </div>
      </div>
    </section>
  );
}

export function MemberDashboardPage() {
  const user = useAuthStore((state) => state.user);
  const activeRole = useAuthStore((state) => state.activeRole);
  const workspaceRole = getMemberWorkspaceRole(user, activeRole);
  const showOwner = workspaceRole === "OWNER";
  const showRenter = workspaceRole === "RENTER" || !workspaceRole;
  const showDelivery = workspaceRole === "DELIVERY_AGENT";

  const dashboardCopy = showOwner
    ? {
        eyebrow: "Owner dashboard",
        title: `Welcome back, ${user?.name ?? "BorrowBox owner"}`,
        description:
          "Keep your listings, booking approvals, and KYC readiness in one owner-focused view."
      }
    : showDelivery
      ? {
          eyebrow: "Delivery dashboard",
          title: `Welcome back, ${user?.name ?? "BorrowBox delivery partner"}`,
          description:
            "This workspace is focused on assigned jobs, pickup milestones, and delivery updates."
        }
      : {
          eyebrow: "Renter dashboard",
          title: `Welcome back, ${user?.name ?? "BorrowBox renter"}`,
          description:
            "Browse tools, review your bookings, and keep your renter profile ready before placing your next order."
        };

  const ownedToolsQuery = useQuery({
    queryKey: ["member", "owned-tools", "dashboard"],
    queryFn: () => getOwnedTools({ limit: 4 }),
    enabled: showOwner
  });

  const ownerOrdersQuery = useQuery({
    queryKey: ["member", "orders", "owner", "dashboard"],
    queryFn: () => getMemberOrders({ scope: "owner", limit: 4 }),
    enabled: showOwner
  });

  const renterOrdersQuery = useQuery({
    queryKey: ["member", "orders", "renter", "dashboard"],
    queryFn: () => getMemberOrders({ scope: "renter", limit: 4 }),
    enabled: showRenter
  });

  const deliveryJobsQuery = useQuery({
    queryKey: ["member", "delivery", "dashboard"],
    queryFn: () => getMyDeliveryJobs(),
    enabled: showDelivery
  });

  const browseQuery = useQuery({
    queryKey: ["member", "browse", "dashboard"],
    queryFn: () => getPublicTools({ limit: 4, sort: "rating" }),
    enabled: showRenter
  });

  const kycQuery = useQuery({
    queryKey: ["member", "kyc", "dashboard"],
    queryFn: getMyKyc,
    enabled: showOwner || showRenter
  });

  return (
    <div className="space-y-6">
      <section className="rounded-[28px] border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div>
            <p className="text-sm font-semibold uppercase tracking-[0.24em] text-primary">
              {dashboardCopy.eyebrow}
            </p>
            <h2 className="mt-2 text-3xl font-bold text-slate-900">
              {dashboardCopy.title}
            </h2>
            <p className="mt-3 max-w-3xl text-sm leading-6 text-slate-600">
              {dashboardCopy.description}
            </p>
          </div>

          {(showOwner || showRenter) && (
            <Link
              to="/app/kyc"
              className="inline-flex items-center gap-2 self-start rounded-2xl border border-slate-200 px-4 py-3 text-sm font-medium text-slate-700 transition hover:border-primary hover:text-primary"
            >
              <BadgeCheck className="h-4 w-4" />
              Review KYC status
            </Link>
          )}
        </div>
      </section>

      <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-4">
        {showOwner && (
          <SummaryCard
            title="Owner listings"
            value={String(ownedToolsQuery.data?.summary.total ?? 0)}
            description="Track how many listings are live, pending approval, or need an update."
            icon={PackagePlus}
          />
        )}

        {showOwner && (
          <SummaryCard
            title="Incoming orders"
            value={String(ownerOrdersQuery.data?.total ?? 0)}
            description="See renter requests quickly and confirm them before delivery gets assigned."
            icon={ClipboardList}
          />
        )}

        {showRenter && (
          <SummaryCard
            title="My bookings"
            value={String(renterOrdersQuery.data?.total ?? 0)}
            description="Review your active, upcoming, and completed rental orders in one place."
            icon={Search}
          />
        )}

        {showDelivery && (
          <SummaryCard
            title="Delivery jobs"
            value={String(deliveryJobsQuery.data?.items.length ?? 0)}
            description="Work through pickup and drop milestones and keep delivery status up to date."
            icon={Truck}
          />
        )}
      </div>

      <div className="grid gap-6 xl:grid-cols-2">
        {showOwner && (
          <section className="rounded-[28px] border border-slate-200 bg-white p-6 shadow-sm">
            <div className="flex items-center justify-between gap-4">
              <div>
                <h3 className="text-xl font-semibold text-slate-900">Latest owner listings</h3>
                <p className="mt-1 text-sm text-slate-500">
                  Keep an eye on approval status and active bookings.
                </p>
              </div>
              <Link
                to="/app/tools"
                className="inline-flex items-center gap-2 text-sm font-medium text-primary"
              >
                Open listings
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>

            <div className="mt-6 space-y-3">
              {ownedToolsQuery.data?.items.map((tool) => (
                <article
                  key={tool.id}
                  className="rounded-3xl border border-slate-200 bg-slate-50 p-4"
                >
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <h4 className="text-lg font-semibold text-slate-900">{tool.name}</h4>
                      <p className="mt-1 text-sm text-slate-500">
                        {tool.city} - {tool.category.name}
                      </p>
                    </div>
                    <span className="rounded-full bg-white px-3 py-1 text-xs font-semibold text-primary ring-1 ring-inset ring-blue-100">
                      {formatStatusLabel(tool.approvalStatus)}
                    </span>
                  </div>
                  <div className="mt-4 flex flex-wrap gap-4 text-sm text-slate-600">
                    <span>{formatCurrency(tool.priceDaily)} / day</span>
                    <span>{tool.activeOrdersCount} active orders</span>
                    <span>{tool.completedOrdersCount} completed</span>
                  </div>
                </article>
              ))}

              {!ownedToolsQuery.data?.items.length && (
                <div className="rounded-3xl border border-dashed border-slate-300 bg-slate-50 p-5 text-sm text-slate-500">
                  No owner listings yet. Open the listings page to publish your first tool.
                </div>
              )}
            </div>
          </section>
        )}

        {showRenter && (
          <section className="rounded-[28px] border border-slate-200 bg-white p-6 shadow-sm">
            <div className="flex items-center justify-between gap-4">
              <div>
                <h3 className="text-xl font-semibold text-slate-900">Tools ready to rent</h3>
                <p className="mt-1 text-sm text-slate-500">
                  Start from these highly rated listings and book directly from the member area.
                </p>
              </div>
              <Link
                to="/app/browse"
                className="inline-flex items-center gap-2 text-sm font-medium text-primary"
              >
                Browse all
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>

            <div className="mt-6 space-y-3">
              {browseQuery.data?.items.map((tool) => (
                <article key={tool.id} className="rounded-3xl border border-slate-200 bg-slate-50 p-4">
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <h4 className="text-lg font-semibold text-slate-900">{tool.name}</h4>
                      <p className="mt-1 text-sm text-slate-500">
                        {tool.city} - {tool.owner.name}
                      </p>
                    </div>
                    <span className="rounded-full bg-white px-3 py-1 text-xs font-semibold text-primary ring-1 ring-inset ring-blue-100">
                      {formatCurrency(tool.priceDaily)} / day
                    </span>
                  </div>
                  <p className="mt-3 line-clamp-2 text-sm leading-6 text-slate-600">
                    {tool.description || "This listing is ready to book."}
                  </p>
                </article>
              ))}

              {!browseQuery.data?.items.length && (
                <div className="rounded-3xl border border-dashed border-slate-300 bg-slate-50 p-5 text-sm text-slate-500">
                  No approved tools are currently available to browse.
                </div>
              )}
            </div>
          </section>
        )}
      </div>

      <div className="grid gap-6 xl:grid-cols-2">
        {(showOwner || showRenter) && (
          <section className="rounded-[28px] border border-slate-200 bg-white p-6 shadow-sm">
            <div className="flex items-center justify-between gap-4">
              <div>
                <h3 className="text-xl font-semibold text-slate-900">Recent orders</h3>
                <p className="mt-1 text-sm text-slate-500">
                  Stay ahead of approvals, deliveries, and returns.
                </p>
              </div>
              <Link
                to="/app/orders"
                className="inline-flex items-center gap-2 text-sm font-medium text-primary"
              >
                View orders
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>

            <div className="mt-6 space-y-3">
              {(showOwner ? ownerOrdersQuery.data?.items ?? [] : renterOrdersQuery.data?.items ?? [])
                .slice(0, 5)
                .map((order) => (
                  <article
                    key={order.id}
                    className="rounded-3xl border border-slate-200 bg-slate-50 p-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <h4 className="text-base font-semibold text-slate-900">{order.tool.name}</h4>
                        <p className="mt-1 text-sm text-slate-500">
                          {formatDateTime(order.startDatetime)} to {formatDateTime(order.endDatetime)}
                        </p>
                      </div>
                      <span className="rounded-full bg-white px-3 py-1 text-xs font-semibold text-primary ring-1 ring-inset ring-blue-100">
                        {formatStatusLabel(order.status)}
                      </span>
                    </div>
                  </article>
                ))}

              {!ownerOrdersQuery.data?.items.length && !renterOrdersQuery.data?.items.length && (
                <div className="rounded-3xl border border-dashed border-slate-300 bg-slate-50 p-5 text-sm text-slate-500">
                  No orders yet. New bookings and confirmations will appear here.
                </div>
              )}
            </div>
          </section>
        )}

        {showDelivery && (
          <section className="rounded-[28px] border border-slate-200 bg-white p-6 shadow-sm">
            <div className="flex items-center justify-between gap-4">
              <div>
                <h3 className="text-xl font-semibold text-slate-900">Assigned delivery jobs</h3>
                <p className="mt-1 text-sm text-slate-500">
                  Move each job through pickup, transit, and return milestones.
                </p>
              </div>
              <Link
                to="/app/deliveries"
                className="inline-flex items-center gap-2 text-sm font-medium text-primary"
              >
                Open jobs
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>

            <div className="mt-6 space-y-3">
              {deliveryJobsQuery.data?.items.slice(0, 4).map((job) => (
                <article key={job.id} className="rounded-3xl border border-slate-200 bg-slate-50 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h4 className="text-base font-semibold text-slate-900">{job.tool.name}</h4>
                      <p className="mt-1 text-sm text-slate-500">
                        Pickup: {job.pickupAddress}
                      </p>
                    </div>
                    <span className="rounded-full bg-white px-3 py-1 text-xs font-semibold text-primary ring-1 ring-inset ring-blue-100">
                      {formatStatusLabel(job.status)}
                    </span>
                  </div>
                </article>
              ))}

              {!deliveryJobsQuery.data?.items.length && (
                <div className="rounded-3xl border border-dashed border-slate-300 bg-slate-50 p-5 text-sm text-slate-500">
                  No delivery jobs are assigned yet. Assigned orders will appear here automatically.
                </div>
              )}
            </div>
          </section>
        )}
      </div>

      {(showOwner || showRenter) && (
        <section className="rounded-[28px] border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h3 className="text-xl font-semibold text-slate-900">KYC readiness</h3>
              <p className="mt-1 text-sm text-slate-500">
                Renters can only place orders when platform KYC rules are satisfied.
              </p>
            </div>
            <Link
              to="/app/kyc"
              className="inline-flex items-center gap-2 text-sm font-medium text-primary"
            >
              Manage KYC
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          <div className="mt-6 rounded-3xl bg-slate-50 p-5">
            <p className="text-sm font-medium text-slate-900">
              Latest KYC status: {formatStatusLabel(kycQuery.data?.latestStatus ?? "NOT_SUBMITTED")}
            </p>
            <p className="mt-2 text-sm leading-6 text-slate-600">
              {kycQuery.data?.requiredForRenting
                ? "This platform currently requires KYC approval before renters can place a booking."
                : "KYC is optional right now, but keeping your profile verified builds trust."}
            </p>
          </div>
        </section>
      )}
    </div>
  );
}
