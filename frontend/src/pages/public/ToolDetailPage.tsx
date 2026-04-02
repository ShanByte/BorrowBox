import { useQuery } from "@tanstack/react-query";
import { addDays, format } from "date-fns";
import {
  BadgeCheck,
  CalendarDays,
  Loader2,
  MapPin,
  ShieldCheck,
  Star,
  Truck,
  Video
} from "lucide-react";
import { useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";

import { AvailabilityCalendar } from "../../components/public/AvailabilityCalendar";
import { PublicToolCard } from "../../components/public/PublicToolCard";
import { Button } from "../../components/ui/Button";
import { Card } from "../../components/ui/Card";
import { EmptyState } from "../../components/ui/EmptyState";
import { usePageMeta } from "../../hooks/usePageMeta";
import { getPublicToolById, getPublicTools } from "../../services/publicTool.service";
import { useAuthStore } from "../../store/authStore";
import { getWorkspaceHomePath } from "../../utils/authNavigation";
import { formatCompactCurrency, calculateBookingDays, calculateDeliveryFee } from "../../utils/publicSite";

function buildInitialDate(offsetDays: number) {
  return format(addDays(new Date(), offsetDays), "yyyy-MM-dd");
}

export function ToolDetailPage() {
  const { id = "" } = useParams();
  const { user, activeRole } = useAuthStore();
  const [activeImageIndex, setActiveImageIndex] = useState(0);
  const [bookingStart, setBookingStart] = useState(buildInitialDate(1));
  const [bookingEnd, setBookingEnd] = useState(buildInitialDate(2));
  const [needsDelivery, setNeedsDelivery] = useState(true);
  const [deliveryDistanceKm, setDeliveryDistanceKm] = useState(7);

  const toolQuery = useQuery({
    queryKey: ["public", "tool", id],
    queryFn: () => getPublicToolById(id),
    enabled: Boolean(id)
  });

  const similarToolsQuery = useQuery({
    queryKey: ["public", "tools", "similar", id, toolQuery.data?.category.id, toolQuery.data?.city],
    queryFn: async () => {
      const result = await getPublicTools({
        categoryId: toolQuery.data?.category.id,
        city: toolQuery.data?.city,
        limit: 4,
        sort: "rating"
      });

      return result.items.filter((item) => item.id !== id).slice(0, 3);
    },
    enabled: Boolean(toolQuery.data?.category.id)
  });

  const tool = toolQuery.data;
  usePageMeta({
    title: tool ? `${tool.name}` : "Tool listing",
    description:
      tool?.description ??
      "Inspect a BorrowBox tool listing, pricing, owner trust signals, and booking estimate before signing in.",
    path: `/tools/${id}`
  });
  const accountPath = getWorkspaceHomePath(user, activeRole);
  const canBookAsRenter = user?.roles.includes("RENTER") ?? false;
  const activeImage = tool?.images[activeImageIndex] ?? tool?.images[0] ?? null;

  const bookingSummary = useMemo(() => {
    if (!tool) {
      return null;
    }

    const bookingDays = calculateBookingDays(bookingStart, bookingEnd);
    const rentTotal = bookingDays * tool.priceDaily;
    const deliveryFee = needsDelivery ? calculateDeliveryFee(deliveryDistanceKm) : 0;

    return {
      bookingDays,
      rentTotal,
      deliveryFee,
      totalBeforeDeposit: rentTotal + deliveryFee,
      payableNow: rentTotal + deliveryFee + tool.securityDeposit
    };
  }, [bookingEnd, bookingStart, deliveryDistanceKm, needsDelivery, tool]);

  if (toolQuery.isPending) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="space-y-5">
          <Card className="h-20 animate-pulse bg-slate-100" />
          <div className="grid gap-6 lg:grid-cols-[1.1fr_0.9fr]">
          <Card className="h-[540px] animate-pulse bg-slate-100" />
          <Card className="h-[540px] animate-pulse bg-slate-100" />
        </div>
      </div>
      </div>
    );
  }

  if (!tool) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-16 text-center sm:px-6 lg:px-8">
        <EmptyState
          title="This listing could not be loaded."
          description="The tool may have been removed or is no longer publicly available."
          action={
            <Link to="/tools">
              <Button variant="outline">Back to browse</Button>
            </Link>
          }
        />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="rounded-[32px] border border-white/80 bg-white/90 p-6 shadow-card">
        <div className="flex flex-wrap items-center gap-3 text-sm text-slate-500">
          <Link to="/tools" className="font-semibold text-primary">
            Browse tools
          </Link>
          <span>/</span>
          <span>{tool.category.name}</span>
        </div>

        <div className="mt-5 grid gap-8 lg:grid-cols-[1.1fr_0.9fr]">
          <div>
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-full bg-blue-100 px-3 py-1 text-xs font-semibold uppercase tracking-[0.16em] text-primary">
                    {tool.category.name}
                  </span>
                  {tool.owner.kycVerified && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-3 py-1 text-xs font-semibold uppercase tracking-[0.16em] text-accent">
                      <BadgeCheck className="h-3.5 w-3.5" />
                      Verified owner
                    </span>
                  )}
                </div>
                <h1 className="mt-4 text-4xl font-black text-slate-950">{tool.name}</h1>
                <div className="mt-4 flex flex-wrap items-center gap-4 text-sm text-slate-600">
                  <span className="inline-flex items-center gap-1.5">
                    <Star className="h-4 w-4 fill-amber-400 text-amber-400" />
                    {tool.avgRating > 0 ? tool.avgRating.toFixed(1) : "New"} ({tool.reviewCount} reviews)
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <MapPin className="h-4 w-4 text-primary" />
                    {tool.city}
                  </span>
                  <span>{tool.condition}</span>
                </div>
              </div>

              <div className="rounded-[28px] bg-slate-950 px-5 py-4 text-white">
                <p className="text-xs uppercase tracking-[0.18em] text-white/70">Starting at</p>
                <p className="mt-2 text-3xl font-black">{formatCompactCurrency(tool.priceDaily)}</p>
                <p className="text-sm text-white/75">per day</p>
              </div>
            </div>

            <div className="mt-6">
              <p className="text-sm font-semibold uppercase tracking-[0.18em] text-primary">
                See how this tool works
              </p>
              <div className="mt-3 overflow-hidden rounded-[28px] border border-[rgba(15,42,71,0.08)] bg-slate-100">
                {tool.videoUrl ? (
                  <video
                    src={tool.videoUrl}
                    controls
                    poster={activeImage?.url ?? undefined}
                    loop={false}
                    preload="metadata"
                    className="aspect-[16/9] w-full bg-slate-950 object-cover"
                  />
                ) : (
                  <div className="flex aspect-[16/9] flex-col items-center justify-center gap-4 bg-[linear-gradient(145deg,#e9f4f1_0%,#edf3f8_100%)] px-6 text-center">
                    <div className="rounded-full bg-white p-4 text-accent shadow-sm">
                      <Video className="h-6 w-6" />
                    </div>
                    <div>
                      <p className="text-base font-semibold text-ink">
                        Video coming soon — owner has been notified.
                      </p>
                      <p className="mt-2 max-w-xl text-sm leading-6 text-muted">
                        BorrowBox now asks owners to upload a short demo video so renters can
                        understand the tool before booking.
                      </p>
                    </div>
                  </div>
                )}
              </div>
            </div>

            <div className="mt-6 overflow-hidden rounded-[28px] bg-slate-100">
              {activeImage ? (
                <img
                  src={activeImage.url}
                  alt={tool.name}
                  fetchPriority="high"
                  loading="eager"
                  decoding="async"
                  className="aspect-[16/10] w-full object-cover"
                />
              ) : (
                <div className="flex aspect-[16/10] items-center justify-center text-sm text-slate-500">
                  Listing image coming soon
                </div>
              )}
            </div>

            {tool.images.length > 1 && (
              <div className="mt-4 flex gap-3 overflow-x-auto pb-1">
                {tool.images.map((image, index) => (
                  <button
                    key={image.id}
                    type="button"
                    onClick={() => setActiveImageIndex(index)}
                    className={`overflow-hidden rounded-2xl border-2 transition ${
                      index === activeImageIndex ? "border-primary" : "border-transparent"
                    }`}
                  >
                    <img
                      src={image.url}
                      alt={`${tool.name} ${index + 1}`}
                      loading="lazy"
                      decoding="async"
                      className="h-20 w-24 object-cover"
                    />
                  </button>
                ))}
              </div>
            )}

            <div className="mt-8 grid gap-6 xl:grid-cols-[1.1fr_0.9fr]">
              <Card className="p-6">
                <h2 className="text-2xl font-black text-slate-950">About this listing</h2>
                <p className="mt-4 text-sm leading-8 text-slate-600">
                  {tool.description ?? "The owner has not added a longer description yet."}
                </p>

                <div className="mt-6 grid gap-4 sm:grid-cols-2">
                  {[
                    ["Owner", tool.owner.name],
                    ["Model", tool.modelNumber ?? "Not specified"],
                    ["Size", tool.sizeDescription ?? "Not specified"],
                    ["Weight", tool.weightKg ? `${tool.weightKg} kg` : "Not specified"],
                    ["Deposit", formatCompactCurrency(tool.securityDeposit)],
                    ["Address", `${tool.addressText}, ${tool.pincode}`]
                  ].map(([label, value]) => (
                    <div key={label} className="rounded-2xl bg-slate-50 px-4 py-4">
                      <p className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-500">
                        {label}
                      </p>
                      <p className="mt-2 text-sm font-medium text-slate-900">{value}</p>
                    </div>
                  ))}
                </div>
              </Card>

              <Card className="p-6">
                <h2 className="text-2xl font-black text-slate-950">Recent reviews</h2>
                <div className="mt-5 space-y-4">
                  {tool.recentReviews.length === 0 ? (
                    <p className="text-sm leading-7 text-slate-600">
                      This listing is new, so there are no public reviews yet.
                    </p>
                  ) : (
                    tool.recentReviews.map((review) => (
                      <div key={review.id} className="rounded-2xl border border-slate-200 p-4">
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <p className="font-semibold text-slate-950">{review.reviewer.name}</p>
                            <p className="mt-1 text-xs text-slate-500">
                              {format(new Date(review.createdAt), "dd MMM yyyy")}
                            </p>
                          </div>
                          <span className="inline-flex items-center gap-1 text-sm font-semibold text-slate-700">
                            <Star className="h-4 w-4 fill-amber-400 text-amber-400" />
                            {review.rating.toFixed(1)}
                          </span>
                        </div>
                        <p className="mt-3 text-sm leading-7 text-slate-600">
                          {review.comment ?? "No written comment was left for this review."}
                        </p>
                      </div>
                    ))
                  )}
                </div>
              </Card>
            </div>
          </div>

          <div className="space-y-6">
            <div className="sticky top-28">
              <Card className="p-6">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p className="text-sm font-semibold uppercase tracking-[0.18em] text-primary">
                      Booking Estimator
                    </p>
                    <h2 className="mt-2 text-2xl font-black text-slate-950">
                      Plan the cost before you sign in.
                    </h2>
                  </div>
                  <div className="rounded-2xl bg-blue-100 p-3 text-primary">
                    <CalendarDays className="h-5 w-5" />
                  </div>
                </div>

                <div className="mt-6 space-y-4">
                  <div className="grid gap-4 sm:grid-cols-2">
                    <label className="block">
                      <span className="text-sm font-semibold text-slate-700">Start date</span>
                      <input
                        type="date"
                        value={bookingStart}
                        min={buildInitialDate(1)}
                        onChange={(event) => setBookingStart(event.target.value)}
                        className="mt-2 w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm outline-none focus:border-primary"
                      />
                    </label>
                    <label className="block">
                      <span className="text-sm font-semibold text-slate-700">End date</span>
                      <input
                        type="date"
                        value={bookingEnd}
                        min={bookingStart}
                        onChange={(event) => setBookingEnd(event.target.value)}
                        className="mt-2 w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm outline-none focus:border-primary"
                      />
                    </label>
                  </div>

                  <label className="flex items-center justify-between rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm font-semibold text-slate-700">
                    Need delivery support
                    <input
                      type="checkbox"
                      checked={needsDelivery}
                      onChange={(event) => setNeedsDelivery(event.target.checked)}
                      className="h-4 w-4 rounded border-slate-300 text-primary focus:ring-primary"
                    />
                  </label>

                  {needsDelivery && (
                    <label className="block">
                      <span className="inline-flex items-center gap-2 text-sm font-semibold text-slate-700">
                        <Truck className="h-4 w-4 text-primary" />
                        Estimated delivery distance
                      </span>
                      <select
                        value={deliveryDistanceKm}
                        onChange={(event) => setDeliveryDistanceKm(Number(event.target.value))}
                        className="mt-2 w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm outline-none focus:border-primary"
                      >
                        <option value="5">Within 5 km</option>
                        <option value="7">Within 7 km</option>
                        <option value="10">Around 10 km</option>
                        <option value="15">Around 15 km</option>
                        <option value="20">Around 20 km</option>
                      </select>
                    </label>
                  )}
                </div>

                {bookingSummary && (
                  <div className="mt-6 rounded-[28px] bg-slate-950 p-5 text-white">
                    <div className="space-y-3 text-sm">
                      <div className="flex items-center justify-between gap-3">
                        <span>Rental ({bookingSummary.bookingDays} days)</span>
                        <span>{formatCompactCurrency(bookingSummary.rentTotal)}</span>
                      </div>
                      <div className="flex items-center justify-between gap-3">
                        <span>Delivery fee</span>
                        <span>
                          {needsDelivery ? formatCompactCurrency(bookingSummary.deliveryFee) : "Included"}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-3">
                        <span>Refundable deposit</span>
                        <span>{formatCompactCurrency(tool.securityDeposit)}</span>
                      </div>
                    </div>

                    <div className="mt-5 border-t border-white/15 pt-4">
                      <div className="flex items-center justify-between gap-3 text-sm">
                        <span>Total before deposit refund</span>
                        <span>{formatCompactCurrency(bookingSummary.payableNow)}</span>
                      </div>
                    </div>
                  </div>
                )}

                <div className="mt-6 space-y-3">
                  {user ? (
                    canBookAsRenter ? (
                      <Link to={`/book/${tool.id}`}>
                        <Button className="w-full">Continue to booking wizard</Button>
                      </Link>
                    ) : (
                      <Link to={accountPath}>
                        <Button className="w-full">Continue in my BorrowBox app</Button>
                      </Link>
                    )
                  ) : (
                    <>
                      <Link to="/register">
                        <Button className="w-full">Create an account to book</Button>
                      </Link>
                      <Link to="/login">
                        <Button variant="outline" className="w-full">
                          I already have an account
                        </Button>
                      </Link>
                    </>
                  )}
                </div>

                <div className="mt-6 rounded-2xl border border-emerald-200 bg-emerald-50 p-4">
                  <div className="flex items-start gap-3">
                    <ShieldCheck className="mt-0.5 h-5 w-5 text-accent" />
                    <div>
                      <p className="text-sm font-semibold text-slate-950">Trust signals</p>
                      <p className="mt-1 text-sm leading-6 text-slate-600">
                        Verified owners, visible deposit, and availability history are shown before
                        the booking flow starts.
                      </p>
                    </div>
                  </div>
                </div>
              </Card>
            </div>
          </div>
        </div>
      </div>

      <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_0.9fr]">
        <AvailabilityCalendar unavailableRanges={tool.unavailableRanges} />

        <Card className="p-6">
          <h2 className="text-2xl font-black text-slate-950">Owner snapshot</h2>
          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            <div className="rounded-2xl bg-slate-50 px-4 py-4">
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-500">
                Average rating
              </p>
              <p className="mt-2 text-2xl font-black text-slate-950">
                {tool.owner.avgRating > 0 ? tool.owner.avgRating.toFixed(1) : "New"}
              </p>
            </div>
            <div className="rounded-2xl bg-slate-50 px-4 py-4">
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-500">
                Owner reviews
              </p>
              <p className="mt-2 text-2xl font-black text-slate-950">{tool.owner.totalReviews}</p>
            </div>
            <div className="rounded-2xl bg-slate-50 px-4 py-4 sm:col-span-2">
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-500">
                Verification
              </p>
              <p className="mt-2 text-sm leading-7 text-slate-600">
                {tool.owner.kycVerified
                  ? "This owner has approved KYC on the platform."
                  : "This owner has not completed full verification yet."}
              </p>
            </div>
          </div>
        </Card>
      </div>

      <div className="mt-10">
        <div className="flex items-center justify-between gap-4">
          <div>
            <p className="text-sm font-semibold uppercase tracking-[0.24em] text-primary">
              Similar Listings
            </p>
            <h2 className="mt-2 text-3xl font-black text-slate-950">
              Keep a few alternatives in view.
            </h2>
          </div>
          {similarToolsQuery.isFetching && <Loader2 className="h-5 w-5 animate-spin text-slate-400" />}
        </div>

        <div className="mt-6 grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {(similarToolsQuery.data ?? []).length === 0 ? (
            <Card className="p-6 md:col-span-2 xl:col-span-3">
              <EmptyState
                title="No similar listings yet"
                description="There are no similar public listings in this city yet, but more inventory will appear here as the marketplace grows."
              />
            </Card>
          ) : (
            (similarToolsQuery.data ?? []).map((similarTool) => (
              <PublicToolCard key={similarTool.id} tool={similarTool} />
            ))
          )}
        </div>
      </div>
    </div>
  );
}
