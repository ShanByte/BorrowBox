import { useQuery } from "@tanstack/react-query";
import {
  ArrowRight,
  BadgeCheck,
  CheckCircle2,
  Clock3,
  Search,
  ShieldCheck,
  Sparkles,
  Truck,
  Wallet
} from "lucide-react";
import { useMemo, useState } from "react";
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

const categoryToneClasses = [
  "border-[#eadbc6] bg-[linear-gradient(180deg,#fff7ed_0%,#ffffff_100%)]",
  "border-[#dce5f5] bg-[linear-gradient(180deg,#eef4ff_0%,#ffffff_100%)]",
  "border-[#d7ebe0] bg-[linear-gradient(180deg,#eefaf2_0%,#ffffff_100%)]",
  "border-[#ece1d8] bg-[linear-gradient(180deg,#faf4ed_0%,#ffffff_100%)]",
  "border-[#e7dcf2] bg-[linear-gradient(180deg,#f7f2ff_0%,#ffffff_100%)]"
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

  const categoriesQuery = useQuery({
    queryKey: ["public", "tool-categories", "landing"],
    queryFn: getPublicToolCategories
  });

  const featuredToolsQuery = useQuery({
    queryKey: ["public", "tools", "featured"],
    queryFn: () =>
      getPublicTools({
        limit: 6,
        sort: "rating",
        availableNow: true
      })
  });

  const categories = categoriesQuery.data ?? [];
  const featuredTools = featuredToolsQuery.data?.items ?? [];
  const spotlightTool = featuredTools[0] ?? null;
  const quickTools = featuredTools.slice(1, 4);
  const totalFeaturedCount =
    featuredToolsQuery.data?.total ?? (featuredTools.length > 0 ? featuredTools.length : 10);
  const categoryPreview = categories.slice(0, 5);
  const liveCities = useMemo(
    () => Array.from(new Set(featuredTools.map((tool) => tool.city))).slice(0, 4),
    [featuredTools]
  );

  const handleHeroSubmit = () => {
    const params = new URLSearchParams();

    if (query.trim()) {
      params.set("q", query.trim());
    }

    if (city.trim()) {
      params.set("city", city.trim());
    }

    navigate(`/tools${params.toString() ? `?${params.toString()}` : ""}`);
  };

  return (
    <div className="overflow-hidden">
      <section className="relative isolate overflow-hidden">
        <div className="absolute inset-0 bg-[linear-gradient(135deg,#fbf2e8_0%,#eef3ff_44%,#eff8f1_100%)]" />
        <div className="public-grid absolute inset-0 opacity-60" />
        <div className="public-orb absolute -left-24 top-16 h-72 w-72 rounded-full bg-[rgba(249,115,22,0.16)] blur-3xl" />
        <div className="public-orb public-orb--delayed absolute right-0 top-20 h-80 w-80 rounded-full bg-[rgba(37,99,235,0.14)] blur-3xl" />
        <div className="public-orb absolute bottom-0 left-1/2 h-72 w-72 -translate-x-1/2 rounded-full bg-[rgba(16,185,129,0.12)] blur-3xl" />

        <div className="relative mx-auto max-w-7xl px-4 pb-20 pt-12 sm:px-6 lg:px-8 lg:pb-24 lg:pt-16">
          <div className="grid gap-12 xl:grid-cols-[1.02fr_0.98fr] xl:items-center">
            <div>
              <div className="inline-flex items-center gap-2 rounded-full border border-white/80 bg-white/84 px-4 py-2 text-sm font-semibold text-slate-700 shadow-sm backdrop-blur-sm">
                <Sparkles className="h-4 w-4 text-[#ea580c]" />
                Rent the tool. Skip the dead purchase.
              </div>

              <h1 className="mt-6 max-w-4xl text-[2.9rem] font-black leading-[0.95] text-slate-950 sm:text-[4.35rem]">
                Source verified tools before the workday loses momentum.
              </h1>

              <p className="mt-6 max-w-2xl text-lg leading-8 text-slate-600">
                BorrowBox gives renters a calmer way to compare tools. Price, deposit, city,
                verification, and delivery signals show up before the booking guesswork starts.
              </p>

              <div className="mt-6 flex flex-wrap gap-3">
                {[
                  "Verified owners and renters",
                  "Transparent deposits and pricing",
                  "Delivery support from Rs.50"
                ].map((item) => (
                  <span
                    key={item}
                    className="inline-flex items-center gap-2 rounded-full border border-white/80 bg-white/80 px-4 py-2.5 text-sm font-medium text-slate-700 shadow-sm backdrop-blur-sm"
                  >
                    <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                    {item}
                  </span>
                ))}
              </div>

              <form
                onSubmit={(event) => {
                  event.preventDefault();
                  handleHeroSubmit();
                }}
                className="mt-10 rounded-[32px] border border-white/80 bg-white/82 p-5 shadow-[0_32px_80px_-46px_rgba(15,23,42,0.35)] backdrop-blur-sm"
              >
                <div className="grid gap-4 xl:grid-cols-[1.2fr_0.85fr_auto]">
                  <label className="block">
                    <span className="mb-2 block text-sm font-semibold text-slate-700">
                      What do you need?
                    </span>
                    <div className="flex items-center gap-3 rounded-2xl border border-[#eadfce] bg-[#fbf6ef] px-4 py-3">
                      <Search className="h-4 w-4 text-slate-400" />
                      <input
                        value={query}
                        onChange={(event) => setQuery(event.target.value)}
                        placeholder="Drill machine, tile cutter, concrete mixer..."
                        className="w-full bg-transparent text-sm text-slate-900 outline-none placeholder:text-slate-400"
                      />
                    </div>
                  </label>

                  <label className="block">
                    <span className="mb-2 block text-sm font-semibold text-slate-700">City</span>
                    <input
                      value={city}
                      onChange={(event) => setCity(event.target.value)}
                      placeholder="Pune"
                      className="w-full rounded-2xl border border-[#eadfce] bg-[#fbf6ef] px-4 py-3 text-sm text-slate-900 outline-none placeholder:text-slate-400 focus:border-slate-400"
                    />
                  </label>

                  <div className="flex items-end">
                    <Button
                      type="submit"
                      size="lg"
                      className="w-full bg-slate-950 text-white shadow-[0_22px_40px_-28px_rgba(15,23,42,0.88)] hover:bg-slate-800"
                      trailingIcon={<ArrowRight className="h-4 w-4" />}
                    >
                      Explore Tools
                    </Button>
                  </div>
                </div>
              </form>

              <div className="mt-8 flex flex-wrap gap-3">
                <Button
                  className="bg-[#ea580c] text-white shadow-[0_22px_40px_-28px_rgba(234,88,12,0.85)] hover:bg-[#c2410c]"
                  onClick={() => navigate("/tools")}
                >
                  Browse Marketplace
                </Button>
                <Button
                  variant="outline"
                  className="border-[#d9d0c6] bg-white/72 text-slate-800 hover:bg-white hover:text-slate-950"
                  onClick={() => navigate("/register")}
                >
                  Create Account
                </Button>
              </div>
            </div>

            <div className="space-y-5">
              <div className="rounded-[36px] border border-white/10 bg-[linear-gradient(160deg,#0f172a_0%,#1e293b_46%,#0f766e_100%)] p-6 text-white shadow-[0_42px_100px_-42px_rgba(15,23,42,0.78)] sm:p-8">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-semibold uppercase tracking-[0.28em] text-white/65">
                      Live Marketplace
                    </p>
                    <h2 className="mt-3 text-2xl font-black">
                      Verified sourcing that feels immediate, not chaotic.
                    </h2>
                  </div>
                  <div className="rounded-full border border-white/15 bg-white/10 px-4 py-2 text-sm font-semibold text-white/80">
                    {liveCities.length > 0
                      ? liveCities.join(" | ")
                      : "Pune | Mumbai | Bengaluru"}
                  </div>
                </div>

                {spotlightTool ? (
                  <Link
                    to={`/tools/${spotlightTool.id}`}
                    className="mt-8 block overflow-hidden rounded-[30px] border border-white/10"
                  >
                    <div className="relative aspect-[16/10]">
                      {spotlightTool.primaryImage ? (
                        <img
                          src={spotlightTool.primaryImage}
                          alt={spotlightTool.name}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div className="flex h-full items-center justify-center bg-white/5 text-sm text-white/65">
                          Spotlight listing image
                        </div>
                      )}
                      <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(15,23,42,0.08)_0%,rgba(15,23,42,0.18)_42%,rgba(15,23,42,0.86)_100%)]" />
                      <div className="absolute inset-x-0 bottom-0 p-5">
                        <p className="text-sm font-semibold uppercase tracking-[0.24em] text-white/62">
                          {spotlightTool.category.name}
                        </p>
                        <div className="mt-2 flex flex-wrap items-end justify-between gap-4">
                          <div>
                            <h3 className="text-3xl font-black text-white">
                              {spotlightTool.name}
                            </h3>
                            <p className="mt-2 text-sm text-white/74">
                              {spotlightTool.owner.name} | {spotlightTool.city}
                            </p>
                          </div>
                          <div className="rounded-[24px] bg-white px-4 py-3 text-right text-slate-950 shadow-sm">
                            <p className="text-2xl font-black">
                              {formatCompactCurrency(spotlightTool.priceDaily)}
                            </p>
                            <p className="text-xs font-semibold uppercase tracking-[0.24em] text-slate-500">
                              per day
                            </p>
                          </div>
                        </div>
                      </div>
                    </div>
                  </Link>
                ) : (
                  <div className="mt-8 h-[320px] animate-pulse rounded-[30px] bg-white/10" />
                )}

                <div className="mt-6 grid gap-4 sm:grid-cols-3">
                  {[
                    {
                      label: "Ready listings",
                      value: String(totalFeaturedCount),
                      icon: BadgeCheck
                    },
                    {
                      label: "Category lanes",
                      value: String(categories.length || 5),
                      icon: ShieldCheck
                    },
                    {
                      label: "Delivery baseline",
                      value: "Rs.50+",
                      icon: Truck
                    }
                  ].map((item) => {
                    const Icon = item.icon;

                    return (
                      <div
                        key={item.label}
                        className="rounded-[24px] border border-white/10 bg-white/8 px-4 py-4 backdrop-blur-sm"
                      >
                        <div className="inline-flex rounded-2xl bg-white/10 p-2.5 text-white">
                          <Icon className="h-4 w-4" />
                        </div>
                        <p className="mt-4 text-3xl font-black text-white">{item.value}</p>
                        <p className="mt-1 text-sm text-white/65">{item.label}</p>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="grid gap-4 lg:grid-cols-[0.86fr_1.14fr]">
                <Card className="border-[#e7ded1] bg-[rgba(255,252,247,0.9)] p-5">
                  <p className="text-sm font-semibold uppercase tracking-[0.24em] text-primary">
                    Booking Signals
                  </p>
                  <div className="mt-5 space-y-4">
                    {[
                      {
                        title: "Trust is visible early",
                        description:
                          "Owner verification and price show up before click two.",
                        icon: ShieldCheck
                      },
                      {
                        title: "Delivery stays understandable",
                        description:
                          "Pickup, drop-off, and return feel coordinated.",
                        icon: Truck
                      },
                      {
                        title: "Spending feels less risky",
                        description:
                          "Daily rate and deposit are easy to compare fast.",
                        icon: Wallet
                      }
                    ].map((item) => {
                      const Icon = item.icon;

                      return (
                        <div
                          key={item.title}
                          className="flex gap-3 rounded-[22px] bg-[#f7f1e8] p-4"
                        >
                          <div className="mt-0.5 inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-white text-slate-900 shadow-sm">
                            <Icon className="h-4 w-4" />
                          </div>
                          <div>
                            <p className="font-semibold text-slate-950">{item.title}</p>
                            <p className="mt-1 text-sm leading-6 text-slate-600">
                              {item.description}
                            </p>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </Card>

                <Card className="border-[#e7ded1] bg-white/90 p-5">
                  <div className="flex items-center justify-between gap-3">
                    <p className="text-sm font-semibold uppercase tracking-[0.24em] text-primary">
                      Quick Browse
                    </p>
                    <span className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-400">
                      This week
                    </span>
                  </div>
                  <div className="mt-5 space-y-3">
                    {quickTools.length === 0
                      ? Array.from({ length: 3 }, (_, index) => (
                          <div
                            key={index}
                            className="h-24 animate-pulse rounded-[22px] bg-slate-100"
                          />
                        ))
                      : quickTools.map((tool) => (
                          <Link
                            key={tool.id}
                            to={`/tools/${tool.id}`}
                            className="flex items-center gap-4 rounded-[22px] border border-[#efe5d8] bg-[#fffaf4] p-3 transition hover:-translate-y-0.5 hover:shadow-[0_20px_60px_-44px_rgba(15,23,42,0.4)]"
                          >
                            <div className="h-20 w-20 overflow-hidden rounded-[18px] bg-slate-100">
                              {tool.primaryImage ? (
                                <img
                                  src={tool.primaryImage}
                                  alt={tool.name}
                                  className="h-full w-full object-cover"
                                />
                              ) : (
                                <div className="flex h-full items-center justify-center text-xs text-slate-500">
                                  No image
                                </div>
                              )}
                            </div>
                            <div className="min-w-0 flex-1">
                              <p className="truncate text-lg font-bold text-slate-950">
                                {tool.name}
                              </p>
                              <p className="mt-1 text-sm text-slate-500">
                                {tool.category.name} | {tool.city}
                              </p>
                              <div className="mt-3 flex flex-wrap gap-2">
                                <span className="rounded-full bg-[#eaf1fb] px-3 py-1 text-xs font-semibold text-slate-700">
                                  {formatCompactCurrency(tool.priceDaily)}/day
                                </span>
                                <span className="rounded-full bg-[#eef7f1] px-3 py-1 text-xs font-semibold text-emerald-700">
                                  {tool.owner.kycVerified
                                    ? "Verified owner"
                                    : "New owner"}
                                </span>
                              </div>
                            </div>
                          </Link>
                        ))}
                  </div>
                </Card>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section
        id="why-borrowbox"
        className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8"
      >
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-2xl">
            <p className="text-sm font-semibold uppercase tracking-[0.28em] text-primary">
              Tool Lanes
            </p>
            <h2 className="mt-3 text-3xl font-black leading-tight text-slate-950 sm:text-4xl">
              Pick the category that matches the way your week is actually moving.
            </h2>
          </div>
          <Button
            variant="ghost"
            className="self-start rounded-full bg-white/70 px-5 text-slate-800 shadow-sm hover:bg-white"
            onClick={() => navigate("/tools")}
          >
            View every listing
          </Button>
        </div>

        <div className="mt-8 grid gap-5 lg:grid-cols-[0.85fr_1.15fr]">
          <Card className="border-[#e9dcc9] bg-[linear-gradient(160deg,#231815_0%,#3d2a20_100%)] p-7 text-white shadow-[0_30px_90px_-48px_rgba(15,23,42,0.7)]">
            <p className="text-sm font-semibold uppercase tracking-[0.28em] text-white/60">
              Why BorrowBox
            </p>
            <h3 className="mt-4 text-3xl font-black leading-tight">
              Built for job sites, studios, repair bays, and one-off projects.
            </h3>
            <p className="mt-4 text-sm leading-7 text-white/74">
              BorrowBox is shaped around fast renter decisions: what it costs, who owns it,
              how it moves, and whether the return flow feels manageable.
            </p>
            <div className="mt-8 grid gap-3 sm:grid-cols-2">
              {[
                "Verified listings first",
                "Flexible citywide discovery",
                "Clear owner credibility",
                "Delivery-aware pricing"
              ].map((item) => (
                <div
                  key={item}
                  className="rounded-[20px] border border-white/10 bg-white/8 px-4 py-3 text-sm font-medium text-white/88"
                >
                  {item}
                </div>
              ))}
            </div>
          </Card>

          <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
            {categoryPreview.length === 0
              ? Array.from({ length: 5 }, (_, index) => (
                  <Card key={index} className="h-56 animate-pulse bg-slate-100" />
                ))
              : categoryPreview.map((category, index) => {
                  const Icon = getCategoryIcon(category);

                  return (
                    <Card
                      key={category.id}
                      className={cn(
                        "group p-6 shadow-[0_26px_70px_-46px_rgba(15,23,42,0.28)] transition duration-300 hover:-translate-y-1 hover:shadow-[0_30px_80px_-44px_rgba(15,23,42,0.34)]",
                        categoryToneClasses[index % categoryToneClasses.length]
                      )}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="inline-flex rounded-2xl bg-white p-3 text-slate-950 shadow-sm">
                          <Icon className="h-5 w-5" />
                        </div>
                        <span className="rounded-full bg-white/80 px-3 py-1 text-xs font-semibold uppercase tracking-[0.18em] text-slate-500">
                          {String(index + 1).padStart(2, "0")}
                        </span>
                      </div>
                      <h3 className="mt-8 text-2xl font-black text-slate-950">
                        {category.name}
                      </h3>
                      <p className="mt-3 text-sm leading-7 text-slate-600">
                        {category.description ??
                          "Compare verified tools, daily rates, and city availability in this lane."}
                      </p>
                      <button
                        type="button"
                        onClick={() => navigate(`/tools?categoryIds=${category.id}`)}
                        className="mt-6 inline-flex items-center gap-2 text-sm font-semibold text-slate-950 transition group-hover:text-primary"
                      >
                        Explore category
                        <ArrowRight className="h-4 w-4" />
                      </button>
                    </Card>
                  );
                })}
          </div>
        </div>
      </section>

      <section className="relative overflow-hidden bg-[#111827] py-20 text-white">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_left,_rgba(59,130,246,0.2),_transparent_28%),radial-gradient(circle_at_bottom_right,_rgba(16,185,129,0.16),_transparent_22%)]" />
        <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
            <div className="max-w-2xl">
              <p className="text-sm font-semibold uppercase tracking-[0.28em] text-[#8fb0e8]">
                Featured Listings
              </p>
              <h2 className="mt-3 text-3xl font-black leading-tight sm:text-4xl">
                Browse the listings renters are most likely to open first.
              </h2>
              <p className="mt-4 text-sm leading-7 text-white/68">
                Clearer cards, stronger imagery, faster trust signals, and pricing that does
                not hide in the corner.
              </p>
            </div>
            <Button
              variant="outline"
              className="self-start border-white/12 bg-white/8 text-white hover:border-white/20 hover:bg-white/12 hover:text-white"
              onClick={() => navigate("/tools?sort=rating")}
            >
              See top-rated tools
            </Button>
          </div>

          <div className="mt-10 grid gap-5 md:grid-cols-2 xl:grid-cols-3">
            {featuredToolsQuery.isPending
              ? Array.from({ length: 6 }, (_, index) => (
                  <Card
                    key={index}
                    className="h-[380px] animate-pulse border-white/10 bg-white/10"
                  />
                ))
              : featuredTools.map((tool, index) => (
                  <div key={tool.id} className={index === 0 ? "xl:col-span-2" : ""}>
                    <PublicToolCard tool={tool} featured={index === 0} />
                  </div>
                ))}
          </div>
        </div>
      </section>

      <section
        id="how-it-works"
        className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8"
      >
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-3xl">
            <p className="text-sm font-semibold uppercase tracking-[0.28em] text-primary">
              How It Works
            </p>
            <h2 className="mt-3 text-3xl font-black leading-tight text-slate-950 sm:text-4xl">
              A rental flow that feels guided for first-time renters and repeat project teams.
            </h2>
          </div>
          <div className="rounded-full border border-[#e7ded1] bg-white/75 px-4 py-2 text-sm font-medium text-slate-600 shadow-sm">
            Search - compare - book - coordinate return
          </div>
        </div>

        <div className="relative mt-10 grid gap-5 lg:grid-cols-3">
          <div className="pointer-events-none absolute left-[18%] right-[18%] top-20 hidden h-px bg-[linear-gradient(90deg,rgba(37,99,235,0.12),rgba(234,88,12,0.4),rgba(16,185,129,0.12))] lg:block" />
          {howItWorksSteps.map((step, index) => {
            const Icon = step.icon;
            const accentClass =
              index === 0
                ? "bg-[#fff2e6] text-[#ea580c]"
                : index === 1
                  ? "bg-[#eef4ff] text-primary"
                  : "bg-[#edf8f3] text-emerald-700";

            return (
              <Card
                key={step.title}
                className="relative border-[#e7ded1] bg-[rgba(255,255,255,0.9)] p-6 shadow-[0_28px_70px_-46px_rgba(15,23,42,0.25)]"
              >
                <div className="flex items-center justify-between">
                  <div className={cn("inline-flex rounded-2xl p-3", accentClass)}>
                    <Icon className="h-5 w-5" />
                  </div>
                  <span className="text-sm font-black uppercase tracking-[0.18em] text-slate-400">
                    0{index + 1}
                  </span>
                </div>
                <h3 className="mt-8 text-2xl font-black text-slate-950">{step.title}</h3>
                <p className="mt-4 text-sm leading-7 text-slate-600">{step.description}</p>
              </Card>
            );
          })}
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 pb-10 pt-8 sm:px-6 lg:px-8">
        <div className="grid gap-6 xl:grid-cols-[0.88fr_1.12fr]">
          <Card className="border-[#e7ded1] bg-[linear-gradient(180deg,#fef7ec_0%,#ffffff_100%)] p-8">
            <p className="text-sm font-semibold uppercase tracking-[0.28em] text-primary">
              Why Teams Switch
            </p>
            <h2 className="mt-4 text-3xl font-black leading-tight text-slate-950 sm:text-4xl">
              Fewer idle purchases. Faster project starts. Better visibility.
            </h2>
            <p className="mt-5 text-sm leading-8 text-slate-600">
              BorrowBox is for renters who want clarity before checkout and owners who want
              their listings to look trustworthy from first glance.
            </p>

            <div className="mt-8 grid gap-3 sm:grid-cols-2">
              {[
                { label: "Compare nearby tools", icon: Clock3 },
                { label: "See owner trust at a glance", icon: BadgeCheck },
                { label: "Understand delivery before paying", icon: Truck },
                { label: "Know deposits before booking", icon: Wallet }
              ].map((item) => {
                const Icon = item.icon;

                return (
                  <div
                    key={item.label}
                    className="flex items-center gap-3 rounded-[22px] border border-[#ece2d6] bg-white px-4 py-3"
                  >
                    <div className="inline-flex rounded-2xl bg-[#eef4ff] p-2 text-primary">
                      <Icon className="h-4 w-4" />
                    </div>
                    <p className="text-sm font-semibold text-slate-800">{item.label}</p>
                  </div>
                );
              })}
            </div>
          </Card>

          <div className="grid gap-5 md:grid-cols-3">
            {testimonials.map((item, index) => (
              <Card
                key={item.name}
                className={cn(
                  "border-[#e7ded1] p-6",
                  index === 1
                    ? "bg-[linear-gradient(180deg,#eef5ff_0%,#ffffff_100%)]"
                    : "bg-white/90"
                )}
              >
                <p className="text-2xl font-black leading-none text-[#c7d2e4]">"</p>
                <p className="mt-4 text-sm leading-8 text-slate-600">{item.quote}</p>
                <div className="mt-10">
                  <p className="text-2xl font-black text-slate-950">{item.name}</p>
                  <p className="mt-2 text-sm font-medium text-slate-500">{item.role}</p>
                </div>
              </Card>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
