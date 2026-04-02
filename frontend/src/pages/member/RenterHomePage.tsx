import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowRight,
  BadgeCheck,
  Clock3,
  MapPin,
  Receipt,
  Sparkles,
  Wallet
} from "lucide-react";
import { Link } from "react-router-dom";

import {
  WorkspaceChip,
  WorkspaceEmptyState,
  WorkspaceHero,
  WorkspaceMetricCard,
  WorkspacePanel
} from "../../components/member/WorkspacePrimitives";
import { getMemberOrders, getMyKyc, getPublicTools } from "../../services/member.service";
import { getRenterProfile, getRenterSubscriptionSummary } from "../../services/renter.service";
import {
  formatCurrency,
  formatDateTime,
  formatStatusLabel,
  getCountdownLabel
} from "../../utils/memberUi";

export function RenterHomePage() {
  const profileQuery = useQuery({
    queryKey: ["renter", "profile", "home"],
    queryFn: getRenterProfile
  });

  const ordersQuery = useQuery({
    queryKey: ["renter", "orders", "home"],
    queryFn: () => getMemberOrders({ scope: "renter", limit: 12 })
  });

  const topRatedToolsQuery = useQuery({
    queryKey: ["renter", "tools", "top-rated", "home"],
    queryFn: () => getPublicTools({ limit: 4, sort: "rating" })
  });

  const nearbyToolsQuery = useQuery({
    queryKey: ["renter", "tools", "nearby-city", profileQuery.data?.savedAddresses[0]?.city],
    queryFn: () =>
      getPublicTools({
        limit: 4,
        sort: "price_asc",
        city: profileQuery.data?.savedAddresses[0]?.city ?? undefined
      }),
    enabled: Boolean(profileQuery.data?.savedAddresses[0]?.city)
  });

  const kycQuery = useQuery({
    queryKey: ["member", "kyc", "renter-home"],
    queryFn: getMyKyc
  });

  const subscriptionQuery = useQuery({
    queryKey: ["renter", "subscription", "home"],
    queryFn: getRenterSubscriptionSummary
  });

  const activeOrders = useMemo(
    () =>
      (ordersQuery.data?.items ?? []).filter((order) =>
        ["PENDING", "CONFIRMED", "ACTIVE"].includes(order.status)
      ),
    [ordersQuery.data]
  );

  const upcomingReturn = useMemo(
    () =>
      [...activeOrders].sort(
        (left, right) =>
          new Date(left.endDatetime).getTime() - new Date(right.endDatetime).getTime()
      )[0] ?? null,
    [activeOrders]
  );

  const defaultAddress = profileQuery.data?.savedAddresses.find((address) => address.isDefault);
  const featuredListings =
    nearbyToolsQuery.data?.items.length ? nearbyToolsQuery.data.items : topRatedToolsQuery.data?.items ?? [];

  return (
    <div className="space-y-6">
      <WorkspaceHero
        kicker="Renter workspace"
        title={`Welcome back, ${profileQuery.data?.name ?? "BorrowBox renter"}.`}
        description="Keep bookings, saved delivery addresses, subscriber savings, and trusted tools in one renter-first workspace designed for faster checkout decisions."
        actions={
          <>
            <Link
              to="/app/browse"
              className="inline-flex items-center gap-2 rounded-xl bg-accent px-5 py-3 text-sm font-semibold text-white transition-all hover:bg-accent-700"
            >
              Browse tools
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              to="/profile"
              className="inline-flex items-center gap-2 rounded-xl border-2 border-white/20 px-5 py-3 text-sm font-semibold text-white transition-all hover:bg-white/10"
            >
              Manage profile
            </Link>
          </>
        }
        stats={[
          {
            label: "Active bookings",
            value: String(activeOrders.length),
            detail: "Pending, confirmed, and live"
          },
          {
            label: "Saved addresses",
            value: String(profileQuery.data?.savedAddresses.length ?? 0),
            detail: defaultAddress ? defaultAddress.label : "No default yet"
          },
          {
            label: "Projected savings",
            value: formatCurrency(subscriptionQuery.data?.savings.projectedAnnualSavings ?? 0),
            detail: "BorrowBox Plus estimate"
          },
          {
            label: "KYC status",
            value: formatStatusLabel(kycQuery.data?.latestStatus ?? "NOT_SUBMITTED"),
            detail: "Readiness for instant booking"
          }
        ]}
      />

      <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-4">
        <WorkspaceMetricCard
          title="Active bookings"
          value={String(activeOrders.length)}
          description="Pending, confirmed, and in-progress rentals still needing your attention."
          icon={Clock3}
          accent="accent"
        />
        <WorkspaceMetricCard
          title="Saved addresses"
          value={String(profileQuery.data?.savedAddresses.length ?? 0)}
          description="Delivery locations ready for faster booking checkout."
          icon={MapPin}
          accent="navy"
        />
        <WorkspaceMetricCard
          title="Platform fees paid"
          value={formatCurrency(subscriptionQuery.data?.savings.platformFeesPaid ?? 0)}
          description="A direct signal of how much Plus could save over time."
          icon={Wallet}
          accent="gold"
        />
        <WorkspaceMetricCard
          title="Lifetime bookings"
          value={String(subscriptionQuery.data?.savings.lifetimeBookings ?? 0)}
          description="Current and completed rental history across BorrowBox."
          icon={Receipt}
          accent="success"
        />
      </div>

      <div className="grid gap-6 xl:grid-cols-[1.15fr_0.85fr]">
        <WorkspacePanel
          kicker="Bookings"
          title="Upcoming rentals"
          description="Track booking windows, returns, and the next order that needs follow-up."
          action={
            <Link to="/my-orders" className="text-sm font-semibold text-primary transition-colors hover:text-accent">
              View all
            </Link>
          }
        >
          {upcomingReturn ? (
            <div className="overflow-hidden rounded-card bg-[linear-gradient(135deg,#0f2a47_0%,#163759_60%,#00c897_145%)] p-6 text-white shadow-card-hover">
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-white/70">
                Next important booking
              </p>
              <h3 className="mt-3 text-3xl font-extrabold tracking-tight">{upcomingReturn.tool.name}</h3>
              <p className="mt-3 text-sm leading-7 text-white/80">
                {formatDateTime(upcomingReturn.startDatetime)} to {formatDateTime(upcomingReturn.endDatetime)}
              </p>
              <div className="mt-5 flex flex-wrap gap-3">
                <WorkspaceChip>{formatStatusLabel(upcomingReturn.status)}</WorkspaceChip>
                <WorkspaceChip tone="gold">{getCountdownLabel(upcomingReturn.endDatetime)}</WorkspaceChip>
                <WorkspaceChip tone="success">
                  Delivery {formatStatusLabel(upcomingReturn.deliveryStatus)}
                </WorkspaceChip>
              </div>
              <Link
                to={`/my-orders/${upcomingReturn.id}`}
                className="mt-6 inline-flex items-center gap-2 rounded-xl bg-white px-5 py-3 text-sm font-semibold text-primary transition-all hover:bg-slate-100"
              >
                Open booking detail
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          ) : (
            <WorkspaceEmptyState
              title="No active bookings yet"
              description="Browse approved tools and start the next rental. Your upcoming return timeline will appear here."
              action={
                <Link
                  to="/app/browse"
                  className="inline-flex items-center gap-2 rounded-xl bg-accent px-5 py-3 text-sm font-semibold text-white transition-all hover:bg-accent-700"
                >
                  Browse tools
                  <ArrowRight className="h-4 w-4" />
                </Link>
              }
            />
          )}

          {activeOrders.length > 0 ? (
            <div className="mt-5 space-y-3">
              {activeOrders.slice(0, 4).map((order) => (
                <Link
                  key={order.id}
                  to={`/my-orders/${order.id}`}
                  className="product-card--interactive block rounded-card border border-slate-200 bg-slate-50 p-4 shadow-card"
                >
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <h4 className="text-lg font-extrabold tracking-tight text-ink">{order.tool.name}</h4>
                      <p className="mt-2 text-sm text-muted">
                        {formatDateTime(order.startDatetime)} to {formatDateTime(order.endDatetime)}
                      </p>
                    </div>
                    <WorkspaceChip tone="navy">
                      Delivery {formatStatusLabel(order.deliveryStatus)}
                    </WorkspaceChip>
                  </div>
                </Link>
              ))}
            </div>
          ) : null}
        </WorkspacePanel>

        <div className="space-y-6">
          <WorkspacePanel
            kicker="Readiness"
            title="Account readiness"
            description="KYC, verification, and your default address all influence how quickly you can book."
          >
            <div className="space-y-3 text-sm text-muted">
              <div className="rounded-3xl bg-slate-50 p-5">
                <p className="font-semibold text-ink">
                  KYC status: {formatStatusLabel(kycQuery.data?.latestStatus ?? "NOT_SUBMITTED")}
                </p>
                <p className="mt-2 leading-6">
                  {kycQuery.data?.requiredForRenting
                    ? "Verified KYC is required before checkout on this platform."
                    : "KYC is optional right now, but it still improves trust during bookings."}
                </p>
              </div>
              <div className="rounded-3xl bg-slate-50 p-5">
                <p className="font-semibold text-ink">Default delivery address</p>
                <p className="mt-2 leading-6">
                  {defaultAddress
                    ? `${defaultAddress.label}: ${defaultAddress.addressText}`
                    : "No saved address yet. Add one from your renter profile."}
                </p>
              </div>
            </div>

            <div className="mt-5 flex flex-wrap gap-3">
              <Link
                to="/app/kyc"
                className="inline-flex items-center gap-2 rounded-xl border-2 border-accent px-4 py-3 text-sm font-semibold text-accent transition-all hover:bg-accent hover:text-white"
              >
                Manage KYC
              </Link>
              <Link
                to="/profile"
                className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-4 py-3 text-sm font-semibold text-primary transition-all hover:border-primary"
              >
                Saved addresses
              </Link>
            </div>
          </WorkspacePanel>

          <WorkspacePanel
            kicker="Subscriptions"
            title="BorrowBox Plus"
            description="See whether the annual plan makes sense for your current booking volume."
          >
            <div className="rounded-card bg-[linear-gradient(135deg,#fff4de_0%,#ffffff_100%)] p-5">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-lg font-extrabold tracking-tight text-ink">
                    {subscriptionQuery.data?.currentSubscription
                      ? `${subscriptionQuery.data.currentSubscription.planName} is active`
                      : "You are currently on the standard renter plan"}
                  </p>
                  <p className="mt-3 text-sm leading-6 text-muted">
                    Projected annual savings:{" "}
                    <span className="font-semibold text-ink">
                      {formatCurrency(subscriptionQuery.data?.savings.projectedAnnualSavings ?? 0)}
                    </span>
                  </p>
                  <p className="mt-2 text-sm leading-6 text-muted">
                    Break-even point:{" "}
                    <span className="font-semibold text-ink">
                      {subscriptionQuery.data?.savings.breakEvenBookings ?? "Not enough history yet"} bookings
                    </span>
                  </p>
                </div>
                <Sparkles className="h-5 w-5 text-[#b46b00]" />
              </div>
            </div>

            <Link
              to="/subscription"
              className="mt-5 inline-flex items-center gap-2 rounded-xl bg-accent px-5 py-3 text-sm font-semibold text-white transition-all hover:bg-accent-700"
            >
              View plan
              <ArrowRight className="h-4 w-4" />
            </Link>
          </WorkspacePanel>
        </div>
      </div>

      <WorkspacePanel
        kicker="Recommendations"
        title={nearbyToolsQuery.data?.items.length ? "Tools near your saved city" : "Top rated tools"}
        description="Use your saved address history and renter data to jump back into the next booking."
        action={
          <Link to="/app/browse" className="text-sm font-semibold text-primary transition-colors hover:text-accent">
            Browse more
          </Link>
        }
      >
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          {featuredListings.map((tool) => (
            <article
              key={tool.id}
              className="product-card--interactive overflow-hidden rounded-card border border-slate-200 bg-white shadow-card"
            >
              <div className="relative aspect-[16/10] overflow-hidden bg-slate-100">
                {tool.primaryImage ? (
                  <img src={tool.primaryImage} alt={tool.name} className="h-full w-full object-cover" />
                ) : (
                  <div className="flex h-full items-center justify-center bg-[linear-gradient(135deg,#e8eef8_0%,#d6fff5_100%)] text-primary">
                    <BadgeCheck className="h-8 w-8" />
                  </div>
                )}
                <div className="absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-[#0d1b2acc] to-transparent" />
                <div className="absolute left-4 bottom-4">
                  <WorkspaceChip tone="accent">{tool.category.name}</WorkspaceChip>
                </div>
                <div className="absolute right-4 top-4 rounded-full bg-white px-3 py-1 text-xs font-semibold text-primary shadow-sm">
                  {formatCurrency(tool.priceDaily)}/day
                </div>
              </div>

              <div className="p-5">
                <h3 className="text-lg font-extrabold tracking-tight text-ink">{tool.name}</h3>
                <p className="mt-2 text-sm text-muted">
                  {tool.city} · {tool.owner.name}
                </p>
                <p className="mt-3 line-clamp-2 text-sm leading-6 text-muted">
                  {tool.description || "Open the booking page to see live pricing and delivery detail."}
                </p>
                <Link
                  to={`/book/${tool.id}`}
                  className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-accent px-4 py-3 text-sm font-semibold text-white transition-all hover:bg-accent-700"
                >
                  Book this tool
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            </article>
          ))}

          {!featuredListings.length && (
            <div className="md:col-span-2 xl:col-span-4">
              <WorkspaceEmptyState
                title="No approved tools are available right now"
                description="Check back shortly for new listings, or broaden your saved city and booking preferences."
              />
            </div>
          )}
        </div>
      </WorkspacePanel>
    </div>
  );
}
