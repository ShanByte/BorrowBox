import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, BadgeCheck, Clock3, MapPin, Receipt, Wallet } from "lucide-react";
import { Link } from "react-router-dom";

import { getMemberOrders, getMyKyc, getPublicTools } from "../../services/member.service";
import { getRenterProfile, getRenterSubscriptionSummary } from "../../services/renter.service";
import {
  formatCurrency,
  formatDateTime,
  formatStatusLabel,
  getCountdownLabel
} from "../../utils/memberUi";

function SummaryCard({
  title,
  value,
  description,
  icon: Icon
}: {
  title: string;
  value: string;
  description: string;
  icon: typeof Clock3;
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
      <section className="rounded-[28px] border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div>
            <p className="text-sm font-semibold uppercase tracking-[0.24em] text-primary">
              Renter dashboard
            </p>
            <h2 className="mt-2 text-3xl font-bold text-slate-900">
              Welcome back, {profileQuery.data?.name ?? "BorrowBox renter"}
            </h2>
            <p className="mt-3 max-w-3xl text-sm leading-6 text-slate-600">
              Keep active bookings, saved delivery details, subscription savings, and highly rated
              listings in one renter-focused workspace.
            </p>
          </div>

          <div className="flex flex-wrap gap-3">
            <Link
              to="/app/browse"
              className="inline-flex items-center gap-2 rounded-2xl bg-primary px-4 py-3 text-sm font-medium text-white transition hover:bg-blue-700"
            >
              Browse tools
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              to="/profile"
              className="inline-flex items-center gap-2 rounded-2xl border border-slate-200 px-4 py-3 text-sm font-medium text-slate-700 transition hover:border-primary hover:text-primary"
            >
              Manage profile
            </Link>
          </div>
        </div>
      </section>

      <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-4">
        <SummaryCard
          title="Active bookings"
          value={String(activeOrders.length)}
          description="Pending, confirmed, and in-progress rentals that still need your attention."
          icon={Clock3}
        />
        <SummaryCard
          title="Saved addresses"
          value={String(profileQuery.data?.savedAddresses.length ?? 0)}
          description="Delivery locations ready for faster booking checkout."
          icon={MapPin}
        />
        <SummaryCard
          title="Platform fees paid"
          value={formatCurrency(subscriptionQuery.data?.savings.platformFeesPaid ?? 0)}
          description="Use this to compare how much BorrowBox Plus could save over time."
          icon={Wallet}
        />
        <SummaryCard
          title="Lifetime bookings"
          value={String(subscriptionQuery.data?.savings.lifetimeBookings ?? 0)}
          description="Your completed and current rental history on BorrowBox."
          icon={Receipt}
        />
      </div>

      <div className="grid gap-6 xl:grid-cols-[1.15fr_0.85fr]">
        <section className="rounded-[28px] border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h3 className="text-xl font-semibold text-slate-900">Upcoming rentals</h3>
              <p className="mt-1 text-sm text-slate-500">
                Track booking windows, returns, and the next order that will need follow-up.
              </p>
            </div>
            <Link to="/my-orders" className="inline-flex items-center gap-2 text-sm font-medium text-primary">
              View all
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          {upcomingReturn ? (
            <div className="mt-6 rounded-[28px] bg-slate-950 p-5 text-white">
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-white/70">
                Next important booking
              </p>
              <h4 className="mt-2 text-2xl font-bold">{upcomingReturn.tool.name}</h4>
              <p className="mt-2 text-sm text-white/80">
                {formatDateTime(upcomingReturn.startDatetime)} to{" "}
                {formatDateTime(upcomingReturn.endDatetime)}
              </p>
              <div className="mt-4 flex flex-wrap gap-3 text-sm">
                <span className="rounded-full bg-white/10 px-3 py-1.5">
                  {formatStatusLabel(upcomingReturn.status)}
                </span>
                <span className="rounded-full bg-white/10 px-3 py-1.5">
                  {getCountdownLabel(upcomingReturn.endDatetime)}
                </span>
              </div>
              <Link
                to={`/my-orders/${upcomingReturn.id}`}
                className="mt-5 inline-flex items-center gap-2 rounded-2xl bg-white px-4 py-2.5 text-sm font-medium text-slate-900 transition hover:bg-slate-100"
              >
                Open booking detail
              </Link>
            </div>
          ) : (
            <div className="mt-6 rounded-[28px] border border-dashed border-slate-300 bg-slate-50 p-6 text-sm text-slate-500">
              No active bookings yet. Browse tools and start your next rental.
            </div>
          )}

          <div className="mt-5 space-y-3">
            {activeOrders.slice(0, 4).map((order) => (
              <Link
                key={order.id}
                to={`/my-orders/${order.id}`}
                className="block rounded-3xl border border-slate-200 bg-slate-50 p-4 transition hover:border-primary hover:bg-blue-50"
              >
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <h4 className="text-lg font-semibold text-slate-900">{order.tool.name}</h4>
                    <p className="mt-1 text-sm text-slate-500">
                      {formatDateTime(order.startDatetime)} to {formatDateTime(order.endDatetime)}
                    </p>
                  </div>
                  <span className="rounded-full bg-white px-3 py-1 text-xs font-semibold text-primary ring-1 ring-inset ring-blue-100">
                    {formatStatusLabel(order.deliveryStatus)}
                  </span>
                </div>
              </Link>
            ))}
          </div>
        </section>

        <section className="space-y-6">
          <article className="rounded-[28px] border border-slate-200 bg-white p-6 shadow-sm">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h3 className="text-xl font-semibold text-slate-900">Account readiness</h3>
                <p className="mt-1 text-sm text-slate-500">
                  KYC, verification, and default address all influence how quickly you can book.
                </p>
              </div>
              <BadgeCheck className="h-5 w-5 text-primary" />
            </div>

            <div className="mt-5 space-y-3 text-sm text-slate-600">
              <div className="rounded-2xl bg-slate-50 p-4">
                <p className="font-medium text-slate-900">
                  KYC status: {formatStatusLabel(kycQuery.data?.latestStatus ?? "NOT_SUBMITTED")}
                </p>
                <p className="mt-2">
                  {kycQuery.data?.requiredForRenting
                    ? "Verified KYC is required before checkout on this platform."
                    : "KYC is optional right now, but it improves trust during bookings."}
                </p>
              </div>
              <div className="rounded-2xl bg-slate-50 p-4">
                <p className="font-medium text-slate-900">Default delivery address</p>
                <p className="mt-2">
                  {defaultAddress
                    ? `${defaultAddress.label}: ${defaultAddress.addressText}`
                    : "No saved address yet. Add one from your renter profile."}
                </p>
              </div>
            </div>

            <div className="mt-5 flex flex-wrap gap-3">
              <Link
                to="/app/kyc"
                className="inline-flex items-center gap-2 rounded-2xl border border-slate-200 px-4 py-2.5 text-sm font-medium text-slate-700 transition hover:border-primary hover:text-primary"
              >
                Manage KYC
              </Link>
              <Link
                to="/profile"
                className="inline-flex items-center gap-2 rounded-2xl border border-slate-200 px-4 py-2.5 text-sm font-medium text-slate-700 transition hover:border-primary hover:text-primary"
              >
                Saved addresses
              </Link>
            </div>
          </article>

          <article className="rounded-[28px] border border-slate-200 bg-white p-6 shadow-sm">
            <div className="flex items-center justify-between gap-4">
              <div>
                <h3 className="text-xl font-semibold text-slate-900">BorrowBox Plus</h3>
                <p className="mt-1 text-sm text-slate-500">
                  See whether the annual plan makes sense for your current booking volume.
                </p>
              </div>
              <Link to="/subscription" className="text-sm font-medium text-primary">
                View plan
              </Link>
            </div>

            <div className="mt-5 rounded-3xl bg-slate-50 p-5">
              <p className="text-sm font-medium text-slate-900">
                {subscriptionQuery.data?.currentSubscription
                  ? `${subscriptionQuery.data.currentSubscription.planName} is active`
                  : "You are currently on the standard renter plan"}
              </p>
              <p className="mt-2 text-sm leading-6 text-slate-600">
                Projected annual savings:{" "}
                <span className="font-semibold text-slate-900">
                  {formatCurrency(subscriptionQuery.data?.savings.projectedAnnualSavings ?? 0)}
                </span>
              </p>
              <p className="mt-2 text-sm leading-6 text-slate-600">
                Break-even point:{" "}
                <span className="font-semibold text-slate-900">
                  {subscriptionQuery.data?.savings.breakEvenBookings ?? "Not enough history yet"} bookings
                </span>
              </p>
            </div>
          </article>
        </section>
      </div>

      <section className="rounded-[28px] border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h3 className="text-xl font-semibold text-slate-900">
              {nearbyToolsQuery.data?.items.length ? "Tools near your saved city" : "Top rated tools"}
            </h3>
            <p className="mt-1 text-sm text-slate-500">
              Use your saved address history to quickly jump back into new bookings.
            </p>
          </div>
          <Link to="/app/browse" className="inline-flex items-center gap-2 text-sm font-medium text-primary">
            Browse more
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        <div className="mt-6 grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          {featuredListings.map((tool) => (
            <article key={tool.id} className="rounded-3xl border border-slate-200 bg-slate-50 p-4">
              <div className="flex items-start justify-between gap-3">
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
                {tool.description || "Open the booking page to see delivery fees and live pricing."}
              </p>
              <Link
                to={`/book/${tool.id}`}
                className="mt-4 inline-flex items-center gap-2 text-sm font-medium text-primary"
              >
                Book this tool
                <ArrowRight className="h-4 w-4" />
              </Link>
            </article>
          ))}

          {!featuredListings.length && (
            <div className="rounded-3xl border border-dashed border-slate-300 bg-slate-50 p-6 text-sm text-slate-500 md:col-span-2 xl:col-span-4">
              No approved tools are available right now. Check back shortly for new listings.
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
