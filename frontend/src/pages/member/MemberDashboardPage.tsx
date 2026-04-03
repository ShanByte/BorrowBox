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
  WorkspaceChip,
  WorkspaceEmptyState,
  WorkspaceHero,
  WorkspaceMetricCard,
  WorkspacePanel
} from "../../components/member/WorkspacePrimitives";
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
        title: `Welcome back, ${user?.name ?? "BorrowBox owner"}.`,
        description: "Keep listings, booking approvals, and KYC readiness in one owner-focused view."
      }
    : showDelivery
      ? {
          eyebrow: "Delivery dashboard",
          title: `Welcome back, ${user?.name ?? "BorrowBox delivery partner"}.`,
          description: "Assigned jobs, pickup milestones, and delivery updates stay visible from one delivery-focused workspace."
        }
      : {
          eyebrow: "Renter dashboard",
          title: `Welcome back, ${user?.name ?? "BorrowBox renter"}.`,
          description: "Browse tools, review bookings, and keep your renter profile ready before placing the next order."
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

  if (!showOwner && !showRenter && !showDelivery) {
    return (
      <WorkspaceEmptyState
        title="This workspace does not have renter, owner, or delivery access"
        description="Switch into a valid member role to use the BorrowBox workspace."
      />
    );
  }

  const recentOrders = (showOwner ? ownerOrdersQuery.data?.items ?? [] : renterOrdersQuery.data?.items ?? []).slice(0, 5);

  return (
    <div className="space-y-6">
      <WorkspaceHero
        kicker={dashboardCopy.eyebrow}
        title={dashboardCopy.title}
        description={dashboardCopy.description}
        actions={
          (showOwner || showRenter) ? (
            <Link
              to="/app/kyc"
              className="inline-flex items-center gap-2 rounded-xl border-2 border-white/20 px-5 py-3 text-sm font-semibold text-white transition-all hover:bg-white/10"
            >
              <BadgeCheck className="h-4 w-4" />
              Review KYC status
            </Link>
          ) : undefined
        }
      />

      <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-4">
        {showOwner ? (
          <>
            <WorkspaceMetricCard
              title="Owner listings"
              value={String(ownedToolsQuery.data?.summary.total ?? 0)}
              description="Track how many listings are live, pending approval, or need an update."
              icon={PackagePlus}
              accent="navy"
            />
            <WorkspaceMetricCard
              title="Incoming orders"
              value={String(ownerOrdersQuery.data?.total ?? 0)}
              description="See renter requests quickly and confirm them before delivery gets assigned."
              icon={ClipboardList}
              accent="gold"
            />
          </>
        ) : null}

        {showRenter ? (
          <WorkspaceMetricCard
            title="My bookings"
            value={String(renterOrdersQuery.data?.total ?? 0)}
            description="Review active, upcoming, and completed rental orders in one place."
            icon={Search}
            accent="accent"
          />
        ) : null}

        {showDelivery ? (
          <WorkspaceMetricCard
            title="Delivery jobs"
            value={String(deliveryJobsQuery.data?.items.length ?? 0)}
            description="Work through pickup and drop milestones and keep delivery status up to date."
            icon={Truck}
            accent="success"
          />
        ) : null}
      </div>

      <div className="grid gap-6 xl:grid-cols-2">
        {showOwner ? (
          <WorkspacePanel
            kicker="Inventory"
            title="Latest owner listings"
            description="Keep an eye on approval status and active bookings."
            action={<Link to="/app/tools" className="text-sm font-semibold text-primary hover:text-accent">Open listings</Link>}
          >
            <div className="space-y-3">
              {ownedToolsQuery.data?.items.map((tool) => (
                <article key={tool.id} className="rounded-card border border-slate-200 bg-slate-50 p-4">
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <h4 className="text-lg font-extrabold tracking-tight text-ink">{tool.name}</h4>
                      <p className="mt-2 text-sm text-muted">
                        {tool.city} · {tool.category.name}
                      </p>
                    </div>
                    <WorkspaceChip tone="navy">{formatStatusLabel(tool.approvalStatus)}</WorkspaceChip>
                  </div>
                  <div className="mt-4 flex flex-wrap gap-3 text-sm text-muted">
                    <WorkspaceChip>From {formatCurrency(tool.pricing.startingPrice)}</WorkspaceChip>
                    <WorkspaceChip tone="success">{tool.activeOrdersCount} active orders</WorkspaceChip>
                    <WorkspaceChip>{tool.completedOrdersCount} completed</WorkspaceChip>
                  </div>
                </article>
              ))}

              {!ownedToolsQuery.data?.items.length ? (
                <WorkspaceEmptyState
                  title="No owner listings yet"
                  description="Open the listings page to publish your first tool."
                />
              ) : null}
            </div>
          </WorkspacePanel>
        ) : null}

        {showRenter ? (
          <WorkspacePanel
            kicker="Browse"
            title="Tools ready to rent"
            description="Start from these highly rated listings and book directly from the member area."
            action={<Link to="/app/browse" className="text-sm font-semibold text-primary hover:text-accent">Browse all</Link>}
          >
            <div className="space-y-3">
              {browseQuery.data?.items.map((tool) => (
                <article key={tool.id} className="rounded-card border border-slate-200 bg-slate-50 p-4">
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <h4 className="text-lg font-extrabold tracking-tight text-ink">{tool.name}</h4>
                      <p className="mt-2 text-sm text-muted">
                        {tool.city} · {tool.owner.name}
                      </p>
                    </div>
                    <WorkspaceChip tone="gold">From {formatCurrency(tool.pricing.startingPrice)}</WorkspaceChip>
                  </div>
                  <p className="mt-3 line-clamp-2 text-sm leading-6 text-muted">
                    {tool.description || "This listing is ready to book."}
                  </p>
                </article>
              ))}

              {!browseQuery.data?.items.length ? (
                <WorkspaceEmptyState
                  title="No approved tools are currently available"
                  description="Check back soon for new listings."
                />
              ) : null}
            </div>
          </WorkspacePanel>
        ) : null}
      </div>

      <div className="grid gap-6 xl:grid-cols-2">
        {(showOwner || showRenter) ? (
          <WorkspacePanel
            kicker="Orders"
            title="Recent orders"
            description="Stay ahead of approvals, deliveries, and returns."
            action={<Link to="/app/orders" className="text-sm font-semibold text-primary hover:text-accent">View orders</Link>}
          >
            <div className="space-y-3">
              {recentOrders.map((order) => (
                <article key={order.id} className="rounded-card border border-slate-200 bg-slate-50 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h4 className="text-base font-extrabold tracking-tight text-ink">{order.tool.name}</h4>
                      <p className="mt-1 text-sm text-muted">
                        {formatDateTime(order.startDatetime)} to {formatDateTime(order.endDatetime)}
                      </p>
                    </div>
                    <WorkspaceChip tone="navy">{formatStatusLabel(order.status)}</WorkspaceChip>
                  </div>
                </article>
              ))}

              {!recentOrders.length ? (
                <WorkspaceEmptyState
                  title="No orders yet"
                  description="New bookings and confirmations will appear here."
                />
              ) : null}
            </div>
          </WorkspacePanel>
        ) : null}

        {showDelivery ? (
          <WorkspacePanel
            kicker="Jobs"
            title="Assigned delivery jobs"
            description="Move each job through pickup, transit, and return milestones."
            action={<Link to="/app/deliveries" className="text-sm font-semibold text-primary hover:text-accent">Open jobs</Link>}
          >
            <div className="space-y-3">
              {deliveryJobsQuery.data?.items.slice(0, 4).map((job) => (
                <article key={job.id} className="rounded-card border border-slate-200 bg-slate-50 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h4 className="text-base font-extrabold tracking-tight text-ink">{job.tool.name}</h4>
                      <p className="mt-1 text-sm text-muted">Pickup: {job.pickupAddress}</p>
                    </div>
                    <WorkspaceChip tone="gold">{formatStatusLabel(job.status)}</WorkspaceChip>
                  </div>
                </article>
              ))}

              {!deliveryJobsQuery.data?.items.length ? (
                <WorkspaceEmptyState
                  title="No delivery jobs are assigned yet"
                  description="Assigned orders will appear here automatically."
                />
              ) : null}
            </div>
          </WorkspacePanel>
        ) : null}
      </div>

      {(showOwner || showRenter) ? (
        <WorkspacePanel
          kicker="Verification"
          title="KYC readiness"
          description="Renters can only place orders when platform KYC rules are satisfied."
          action={<Link to="/app/kyc" className="text-sm font-semibold text-primary hover:text-accent">Manage KYC</Link>}
        >
          <div className="rounded-card bg-slate-50 p-5">
            <p className="text-sm font-semibold text-ink">
              Latest KYC status: {formatStatusLabel(kycQuery.data?.latestStatus ?? "NOT_SUBMITTED")}
            </p>
            <p className="mt-3 text-sm leading-6 text-muted">
              {kycQuery.data?.requiredForRenting
                ? "This platform currently requires KYC approval before renters can place a booking."
                : "KYC is optional right now, but keeping your profile verified builds trust."}
            </p>
          </div>
        </WorkspacePanel>
      ) : null}
    </div>
  );
}
