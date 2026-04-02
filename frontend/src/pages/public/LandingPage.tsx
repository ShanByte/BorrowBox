import { useQuery } from "@tanstack/react-query";
import {
  ArrowRight,
  BadgeCheck,
  CheckCircle2,
  Clock3,
  HardHat,
  Leaf,
  Search,
  ShieldCheck,
  Sparkles,
  Truck,
  Wallet,
  Wrench,
  Hammer,
  Zap
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";

import { PublicToolCard } from "../../components/public/PublicToolCard";
import { Button } from "../../components/ui/Button";
import { Card } from "../../components/ui/Card";
import { usePageMeta } from "../../hooks/usePageMeta";
import { getPublicToolCategories, getPublicTools } from "../../services/publicTool.service";
import {
  formatCompactCurrency,
  getCategoryIcon,
  howItWorksSteps,
  testimonials
} from "../../utils/publicSite";
import { cn } from "../../utils/adminUi";

const heroFallbackCities = ["Pune", "Mumbai", "Bengaluru", "Hyderabad"];

const visualCategoryIcons = [Wrench, HardHat, Leaf, Hammer, Zap];
const visualCategoryBackgrounds = [
  "from-[#e9f5ff] to-[#ffffff]",
  "from-[#fff4df] to-[#ffffff]",
  "from-[#e7fbf4] to-[#ffffff]",
  "from-[#f2efff] to-[#ffffff]",
  "from-[#fff0e3] to-[#ffffff]"
];

export function LandingPage() {
  usePageMeta({
    title: "Verified tool rentals across your city",
    description:
      "BorrowBox helps renters compare verified tool listings, clear prices, and delivery-ready bookings before the workday starts."
  });

  const navigate = useNavigate();
  const [query, setQuery] = useState("");
  const [city, setCity] = useState("");
  const [activeSlide, setActiveSlide] = useState(0);

  const categoriesQuery = useQuery({
    queryKey: ["public", "tool-categories", "landing"],
    queryFn: getPublicToolCategories
  });

  const featuredToolsQuery = useQuery({
    queryKey: ["public", "tools", "featured", "hero"],
    queryFn: () =>
      getPublicTools({
        limit: 6,
        sort: "rating",
        availableNow: true
      })
  });

  const categories = categoriesQuery.data ?? [];
  const featuredTools = featuredToolsQuery.data?.items ?? [];
  const heroTools = featuredTools.slice(0, 4);
  const featuredGridTools = featuredTools.slice(0, 6);
  const cityOptions = useMemo(() => {
    const live = Array.from(new Set(featuredTools.map((tool) => tool.city)));
    return live.length > 0 ? live : heroFallbackCities;
  }, [featuredTools]);

  useEffect(() => {
    if (heroTools.length <= 1) {
      return;
    }

    const interval = window.setInterval(() => {
      setActiveSlide((current) => (current + 1) % heroTools.length);
    }, 3000);

    return () => window.clearInterval(interval);
  }, [heroTools.length]);

  const handleHeroSubmit = () => {
    const params = new URLSearchParams();

    if (query.trim()) {
      params.set("q", query.trim());
    }

    if (city.trim()) {
      params.set("city", city.trim());
    }

    navigate(`/tools${params.size > 0 ? `?${params.toString()}` : ""}`);
  };

  return (
    <div className="overflow-hidden">
      <section className="mx-auto max-w-7xl px-4 pb-16 pt-6 sm:px-6 lg:px-8 lg:pb-24">
        <div className="overflow-hidden rounded-[32px] product-card border border-[rgba(15,42,71,0.08)]">
          <div className="grid min-h-[calc(100vh-132px)] xl:grid-cols-[1.04fr_0.96fr]">
            <div className="relative overflow-hidden bg-[linear-gradient(135deg,#0f2a47_0%,#1a3a5c_100%)] px-6 py-10 text-white sm:px-10 lg:px-12 lg:py-14">
              <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_left,rgba(0,200,151,0.16),transparent_26%),radial-gradient(circle_at_bottom_left,rgba(245,166,35,0.14),transparent_22%)]" />
              <div className="relative">
                <div className="inline-flex items-center gap-2 rounded-full border border-white/12 bg-white/8 px-4 py-2 text-sm font-semibold text-white/82">
                  <Sparkles className="h-4 w-4 text-gold" />
                  Verified rentals across your city
                </div>

                <h1 className="mt-7 max-w-2xl text-[clamp(2.5rem,5vw,4.5rem)] font-extrabold leading-[0.94] text-white">
                  Borrow the exact tool you need without buying idle inventory.
                </h1>

                <p className="mt-6 max-w-xl text-base text-white/74 sm:text-lg">
                  Compare verified owners, clear deposits, citywide discovery, and delivery-ready
                  booking from one calmer marketplace built for real workdays.
                </p>

                <form
                  onSubmit={(event) => {
                    event.preventDefault();
                    handleHeroSubmit();
                  }}
                  className="mt-9 grid gap-3 rounded-[24px] bg-white p-4 text-ink shadow-[0_28px_60px_-36px_rgba(0,0,0,0.35)] sm:grid-cols-[1.1fr_0.8fr_auto]"
                >
                  <div className="input-shell flex items-center gap-3 px-4">
                    <Search className="h-4 w-4 text-muted" />
                    <input
                      value={query}
                      onChange={(event) => setQuery(event.target.value)}
                      placeholder="Search by tool name or project need"
                      className="w-full border-0 bg-transparent py-4 text-sm text-ink outline-none placeholder:text-muted"
                    />
                  </div>

                  <div className="input-shell px-4">
                    <select
                      value={city}
                      onChange={(event) => setCity(event.target.value)}
                      className="w-full border-0 bg-transparent py-4 text-sm font-medium text-ink outline-none"
                    >
                      <option value="">Choose city</option>
                      {cityOptions.map((option) => (
                        <option key={option} value={option}>
                          {option}
                        </option>
                      ))}
                    </select>
                  </div>

                  <Button
                    type="submit"
                    size="lg"
                    className="bg-accent text-white hover:bg-accent-700"
                    trailingIcon={<ArrowRight className="h-4 w-4" />}
                  >
                    Explore Tools
                  </Button>
                </form>

                <div className="mt-6 flex flex-wrap gap-3">
                  {[
                    "Verified owners and renters",
                    "Transparent deposit and pricing",
                    "Delivery support available"
                  ].map((item) => (
                    <span
                      key={item}
                      className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/8 px-4 py-2 text-sm text-white/82"
                    >
                      <CheckCircle2 className="h-4 w-4 text-accent" />
                      {item}
                    </span>
                  ))}
                </div>

                <div className="mt-8 flex flex-wrap gap-3">
                  <Button
                    className="bg-accent text-white hover:bg-accent-700"
                    onClick={() => navigate("/register")}
                  >
                    Get Started
                  </Button>
                  <Button
                    variant="secondary"
                    className="border-white/22 text-white hover:border-accent hover:bg-accent hover:text-white"
                    onClick={() => navigate("/tools")}
                  >
                    Browse Marketplace
                  </Button>
                </div>

                <div className="mt-10 grid gap-4 sm:grid-cols-3">
                  {[
                    { label: "Live listings", value: String(featuredToolsQuery.data?.total ?? 10) },
                    { label: "Category lanes", value: String(categories.length || 5) },
                    { label: "Delivery baseline", value: "Rs.50+" }
                  ].map((item) => (
                    <div
                      key={item.label}
                      className="rounded-[20px] border border-white/10 bg-white/8 px-4 py-4"
                    >
                      <p className="text-sm uppercase tracking-[0.16em] text-white/56">
                        {item.label}
                      </p>
                      <p className="mt-3 text-3xl font-extrabold text-white">{item.value}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="relative overflow-hidden bg-[linear-gradient(180deg,#fafdff_0%,#eef4f9_100%)] px-5 py-8 sm:px-8 lg:px-10">
              <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(0,200,151,0.10),transparent_26%),radial-gradient(circle_at_bottom_left,rgba(15,42,71,0.08),transparent_24%)]" />

              <div className="relative flex h-full flex-col justify-center">
                <div className="mb-6 flex items-center justify-between">
                  <div>
                    <p className="section-kicker">Featured Tools</p>
                    <h2 className="mt-3 text-3xl font-extrabold text-ink">
                      Tool listings renters are opening first
                    </h2>
                  </div>
                  <div className="rounded-full bg-white px-4 py-2 text-sm font-semibold text-muted shadow-sm">
                    Auto rotating
                  </div>
                </div>

                <div className="relative overflow-hidden rounded-[28px]">
                  <div
                    className="hero-carousel-track flex flex-col"
                    style={{ transform: `translateY(-${activeSlide * 100}%)` }}
                  >
                    {(heroTools.length > 0 ? heroTools : featuredGridTools).map((tool) => (
                      <div key={tool.id} className="h-full min-h-[520px] shrink-0">
                        <div className="product-card product-card--interactive h-full overflow-hidden border border-[rgba(15,42,71,0.08)] bg-white">
                          <div className="relative aspect-[16/9] overflow-hidden bg-[#dfe8f2]">
                            {tool.primaryImage ? (
                              <img
                                src={tool.primaryImage}
                                alt={tool.name}
                                className="h-full w-full object-cover"
                              />
                            ) : (
                              <div className="flex h-full items-center justify-center text-sm font-semibold text-muted">
                                Listing image coming soon
                              </div>
                            )}
                            <div className="absolute inset-x-0 bottom-0 h-1/2 bg-[linear-gradient(180deg,rgba(13,27,42,0)_0%,rgba(13,27,42,0.84)_100%)]" />
                            <div className="absolute left-5 top-5 rounded-full bg-accent px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.12em] text-white">
                              {tool.category.name}
                            </div>
                            <div className="absolute right-5 top-5 rounded-full bg-white px-3 py-1.5 text-sm font-extrabold text-primary shadow-sm">
                              {formatCompactCurrency(tool.priceDaily)}
                            </div>
                            {tool.owner.kycVerified && (
                              <div className="absolute bottom-5 right-5 inline-flex items-center gap-1 rounded-full bg-white/96 px-3 py-1.5 text-xs font-semibold uppercase tracking-[0.08em] text-success">
                                <BadgeCheck className="h-3.5 w-3.5" />
                                Verified
                              </div>
                            )}
                            <div className="absolute bottom-5 left-5">
                              <p className="text-sm uppercase tracking-[0.16em] text-white/68">
                                {tool.city}
                              </p>
                              <h3 className="mt-2 text-3xl font-extrabold text-white">
                                {tool.name}
                              </h3>
                            </div>
                          </div>

                          <div className="p-6">
                            <div className="flex items-center gap-2 text-sm text-muted">
                              <ShieldCheck className="h-4 w-4 text-accent" />
                              {tool.owner.name}
                            </div>

                            <div className="mt-5 grid gap-3 sm:grid-cols-3">
                              <div className="rounded-[18px] bg-[rgba(15,42,71,0.04)] px-4 py-3">
                                <p className="text-xs uppercase tracking-[0.12em] text-muted">
                                  Deposit
                                </p>
                                <p className="mt-2 text-lg font-bold text-ink">
                                  {formatCompactCurrency(tool.securityDeposit)}
                                </p>
                              </div>
                              <div className="rounded-[18px] bg-[rgba(0,200,151,0.08)] px-4 py-3">
                                <p className="text-xs uppercase tracking-[0.12em] text-muted">
                                  Trust
                                </p>
                                <p className="mt-2 text-lg font-bold text-ink">
                                  {tool.owner.kycVerified ? "Verified owner" : "Review owner"}
                                </p>
                              </div>
                              <div className="rounded-[18px] bg-[rgba(245,166,35,0.14)] px-4 py-3">
                                <p className="text-xs uppercase tracking-[0.12em] text-muted">
                                  Distance
                                </p>
                                <p className="mt-2 text-lg font-bold text-ink">
                                  {tool.distanceKm === null
                                    ? "Citywide"
                                    : `${tool.distanceKm.toFixed(1)} km`}
                                </p>
                              </div>
                            </div>

                            <Link
                              to={`/tools/${tool.id}`}
                              className="mt-6 inline-flex w-full items-center justify-center rounded-xl bg-accent px-6 py-3 text-sm font-semibold text-white shadow-lg transition-all hover:bg-accent-700"
                            >
                              View Listing
                            </Link>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="mt-5 flex items-center gap-2">
                  {(heroTools.length > 0 ? heroTools : featuredGridTools).map((tool, index) => (
                    <button
                      key={tool.id}
                      type="button"
                      onClick={() => setActiveSlide(index)}
                      className={cn(
                        "h-2.5 rounded-full transition-all",
                        index === activeSlide ? "w-10 bg-accent" : "w-2.5 bg-[rgba(15,42,71,0.2)]"
                      )}
                      aria-label={`Show featured listing ${index + 1}`}
                    />
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section id="why-borrowbox" className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-2xl">
            <p className="section-kicker">Tool Lanes</p>
            <h2 className="mt-4 text-3xl font-extrabold text-ink sm:text-4xl">
              Choose the category that matches the kind of work you need to finish this week.
            </h2>
          </div>
          <Button variant="ghost" onClick={() => navigate("/tools")}>
            View every listing
          </Button>
        </div>

        <div className="mt-8 grid gap-5 md:grid-cols-2 xl:grid-cols-5">
          {(categories.length > 0 ? categories.slice(0, 5) : Array.from({ length: 5 }, (_, index) => ({
            id: `placeholder-${index}`,
            name: heroFallbackCities[index] ?? "Tool Lane",
            description: "Explore listings with verified owners and clearer delivery signals."
          }))).map((category, index) => {
            const FallbackIcon = visualCategoryIcons[index % visualCategoryIcons.length];
            const CategoryIcon =
              "id" in category && !String(category.id).startsWith("placeholder")
                ? getCategoryIcon(category)
                : FallbackIcon;

            return (
              <Card
                key={category.id}
                className={cn(
                  "product-card--interactive overflow-hidden border border-[rgba(15,42,71,0.08)] bg-gradient-to-br p-6",
                  visualCategoryBackgrounds[index % visualCategoryBackgrounds.length]
                )}
              >
                <div className="inline-flex rounded-[16px] bg-white p-3 text-primary shadow-sm">
                  <CategoryIcon className="h-5 w-5" />
                </div>
                <h3 className="mt-8 text-2xl font-extrabold text-ink">{category.name}</h3>
                <p className="mt-3 text-sm text-muted">
                  {category.description ??
                    "Compare trusted listings, owner credibility, and clearer prices."}
                </p>
                <button
                  type="button"
                  onClick={() => navigate(`/tools?categoryIds=${category.id}`)}
                  className="mt-6 inline-flex items-center gap-2 text-sm font-semibold text-primary transition hover:text-accent"
                >
                  Explore lane
                  <ArrowRight className="h-4 w-4" />
                </button>
              </Card>
            );
          })}
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-4 sm:px-6 lg:px-8">
        <div className="grid gap-6 xl:grid-cols-[0.95fr_1.05fr]">
          <Card className="overflow-hidden border border-[rgba(15,42,71,0.08)] bg-[linear-gradient(135deg,#0f2a47_0%,#15395d_100%)] p-8 text-white">
            <p className="section-kicker !text-[#7ff0d4]">Booking Signals</p>
            <h2 className="mt-4 text-3xl font-extrabold">
              The marketplace tells you what matters before checkout gets risky.
            </h2>
            <p className="mt-4 max-w-xl text-sm text-white/72">
              BorrowBox is designed so trust, pricing, distance, and delivery details are easier to
              evaluate in one pass.
            </p>
          </Card>

          <div className="grid gap-4 md:grid-cols-3">
            {[
              {
                title: "Verified trust",
                description: "Owner status, price, and city are easy to scan before opening a listing.",
                icon: ShieldCheck
              },
              {
                title: "Predictable spend",
                description: "Daily price and deposit feel visible instead of buried in later steps.",
                icon: Wallet
              },
              {
                title: "Delivery clarity",
                description: "Pickup, drop-off, and return expectations stay visible through booking.",
                icon: Truck
              }
            ].map((item, index) => {
              const Icon = item.icon;

              return (
                <Card
                  key={item.title}
                  className={cn(
                    "product-card--interactive product-card--accent border border-[rgba(15,42,71,0.08)] p-6",
                    index === 1 ? "bg-[rgba(245,166,35,0.08)]" : "bg-white"
                  )}
                >
                  <div className="icon-float inline-flex rounded-[16px] bg-[rgba(0,200,151,0.12)] p-3 text-accent">
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="mt-6 text-xl font-extrabold text-ink">{item.title}</h3>
                  <p className="mt-3 text-sm text-muted">{item.description}</p>
                </Card>
              );
            })}
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-2xl">
            <p className="section-kicker">Featured Tools</p>
            <h2 className="mt-4 text-3xl font-extrabold text-ink sm:text-4xl">
              Listings that already look credible before the booking flow even starts.
            </h2>
          </div>
          <Button variant="secondary" onClick={() => navigate("/tools?sort=rating")}>
            See top rated tools
          </Button>
        </div>

        <div className="mt-8 grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {featuredToolsQuery.isPending
            ? Array.from({ length: 6 }, (_, index) => (
                <div key={index} className="product-card h-[420px] animate-pulse bg-slate-100" />
              ))
            : featuredGridTools.map((tool) => (
                <PublicToolCard key={tool.id} tool={tool} />
              ))}
        </div>
      </section>

      <section id="how-it-works" className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="max-w-3xl">
          <p className="section-kicker">How It Works</p>
          <h2 className="mt-4 text-3xl font-extrabold text-ink sm:text-4xl">
            A cleaner rental flow for first-time renters and repeat project teams.
          </h2>
        </div>

        <div className="relative mt-10 grid gap-5 lg:grid-cols-3">
          <div className="dotted-step-line absolute left-[16%] right-[16%] top-11 hidden h-1 lg:block" />
          {howItWorksSteps.map((step, index) => {
            const Icon = step.icon;

            return (
              <Card
                key={step.title}
                className="product-card--interactive relative border border-[rgba(15,42,71,0.08)] bg-white p-6"
              >
                <div className="flex items-center justify-between">
                  <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[rgba(0,200,151,0.12)] text-accent">
                    <Icon className="h-5 w-5" />
                  </div>
                  <span className="flex h-11 w-11 items-center justify-center rounded-full bg-primary text-sm font-extrabold text-white">
                    0{index + 1}
                  </span>
                </div>
                <h3 className="mt-8 text-2xl font-extrabold text-ink">{step.title}</h3>
                <p className="mt-3 text-sm text-muted">{step.description}</p>
              </Card>
            );
          })}
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 pb-20 pt-4 sm:px-6 lg:px-8">
        <div className="grid gap-6 xl:grid-cols-[0.86fr_1.14fr]">
          <Card className="border border-[rgba(15,42,71,0.08)] bg-[linear-gradient(180deg,#effbf6_0%,#ffffff_100%)] p-8">
            <p className="section-kicker">Why Teams Switch</p>
            <h2 className="mt-4 text-3xl font-extrabold text-ink sm:text-4xl">
              Fewer idle purchases. Faster project starts. Better visibility.
            </h2>
            <p className="mt-5 text-sm text-muted">
              BorrowBox helps renters move faster and helps owners present their inventory with more
              trust from the first glance.
            </p>

            <div className="mt-8 grid gap-3 sm:grid-cols-2">
              {[
                { label: "Compare nearby tools", icon: Clock3 },
                { label: "See owner trust instantly", icon: BadgeCheck },
                { label: "Understand delivery before booking", icon: Truck },
                { label: "Know the deposit upfront", icon: Wallet }
              ].map((item) => {
                const Icon = item.icon;

                return (
                  <div
                    key={item.label}
                    className="rounded-[18px] border border-[rgba(15,42,71,0.08)] bg-white px-4 py-4"
                  >
                    <div className="flex items-center gap-3">
                      <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[rgba(0,200,151,0.12)] text-accent">
                        <Icon className="h-4 w-4" />
                      </div>
                      <p className="text-sm font-semibold text-ink">{item.label}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          </Card>

          <div className="grid gap-5 md:grid-cols-3">
            {testimonials.map((item) => {
              const initials = item.name
                .split(/\s+/)
                .map((part) => part.charAt(0))
                .join("")
                .slice(0, 2)
                .toUpperCase();

              return (
                <Card
                  key={item.name}
                  className="border border-[rgba(15,42,71,0.08)] bg-[rgba(0,200,151,0.06)] p-6"
                >
                  <div className="text-5xl font-extrabold leading-none text-[rgba(15,42,71,0.12)]">
                    "
                  </div>
                  <p className="mt-3 text-sm text-muted">{item.quote}</p>
                  <div className="mt-8 flex items-center gap-3">
                    <div className="flex h-12 w-12 items-center justify-center rounded-full bg-primary text-sm font-bold text-white">
                      {initials}
                    </div>
                    <div>
                      <p className="font-extrabold text-ink">{item.name}</p>
                      <p className="text-sm text-muted">{item.role}</p>
                    </div>
                  </div>
                </Card>
              );
            })}
          </div>
        </div>
      </section>
    </div>
  );
}
