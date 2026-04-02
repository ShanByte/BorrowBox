import { useQuery } from "@tanstack/react-query";
import {
  ArrowRight,
  Search,
  ShieldCheck,
  Sparkles,
  Truck,
  Wallet
} from "lucide-react";
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";

import { PublicToolCard } from "../../components/public/PublicToolCard";
import { Button } from "../../components/ui/Button";
import { Card } from "../../components/ui/Card";
import { usePageMeta } from "../../hooks/usePageMeta";
import { getPublicToolCategories, getPublicTools } from "../../services/publicTool.service";
import {
  getCategoryIcon,
  howItWorksSteps,
  testimonials
} from "../../utils/publicSite";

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

  const categories = categoriesQuery.data ?? [];
  const featuredTools = featuredToolsQuery.data?.items ?? [];

  return (
    <div>
      <section className="relative overflow-hidden">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_left,_rgba(37,99,235,0.18),_transparent_38%),radial-gradient(circle_at_top_right,_rgba(16,185,129,0.2),_transparent_32%),linear-gradient(180deg,#f8fbff_0%,#eef7ff_52%,#f8fafc_100%)]" />
        <div className="relative mx-auto grid max-w-7xl gap-12 px-4 py-20 sm:px-6 lg:grid-cols-[1.1fr_0.9fr] lg:px-8 lg:py-24">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full border border-blue-100 bg-white/90 px-4 py-2 text-sm font-semibold text-primary shadow-sm">
              <Sparkles className="h-4 w-4" />
              Rent the right tool without buying it forever
            </div>
            <h1 className="mt-6 max-w-3xl text-5xl font-black leading-[1.05] text-slate-950 sm:text-6xl">
              BorrowBox makes citywide tool rentals feel fast, verified, and calm.
            </h1>
            <p className="mt-6 max-w-2xl text-lg leading-8 text-slate-600">
              Compare verified owners, clear deposits, and predictable delivery fees before
              your workday even starts. Browse available tools, inspect real ratings, and
              book with confidence.
            </p>

            <div className="mt-10 grid gap-4 rounded-[32px] border border-white/80 bg-white/90 p-5 shadow-card sm:grid-cols-[1.25fr_1fr_auto]">
              <label className="block">
                <span className="mb-2 block text-sm font-semibold text-slate-700">
                  What do you need?
                </span>
                <div className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3">
                  <Search className="h-4 w-4 text-slate-400" />
                  <input
                    value={query}
                    onChange={(event) => setQuery(event.target.value)}
                    placeholder="Drill machine, ladders, camera rig..."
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
                  className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-900 outline-none placeholder:text-slate-400 focus:border-primary"
                />
              </label>

              <div className="flex items-end">
                <Button
                  size="lg"
                  className="w-full sm:w-auto"
                  trailingIcon={<ArrowRight className="h-4 w-4" />}
                  onClick={handleHeroSubmit}
                >
                  Browse Now
                </Button>
              </div>
            </div>

            <div className="mt-8 flex flex-wrap gap-3 text-sm text-slate-600">
              <span className="rounded-full bg-white/85 px-4 py-2 shadow-sm">
                Verified owners and renters
              </span>
              <span className="rounded-full bg-white/85 px-4 py-2 shadow-sm">
                Delivery fee starts at Rs.50
              </span>
              <span className="rounded-full bg-white/85 px-4 py-2 shadow-sm">
                Transparent deposit and pricing
              </span>
            </div>

            <div className="mt-8 flex flex-wrap gap-3">
              <Link to="/login">
                <Button variant="outline">Log In</Button>
              </Link>
              <Link to="/register">
                <Button>Sign Up</Button>
              </Link>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-1">
            <Card className="overflow-hidden bg-[linear-gradient(135deg,#0f172a_0%,#1e3a8a_55%,#10b981_100%)] p-8 text-white">
              <div className="inline-flex rounded-full bg-white/15 px-3 py-1 text-xs font-semibold uppercase tracking-[0.18em]">
                Marketplace Snapshot
              </div>
              <div className="mt-6 grid gap-5 sm:grid-cols-3 lg:grid-cols-3">
                <div>
                  <p className="text-3xl font-black">{featuredToolsQuery.data?.total ?? featuredTools.length}</p>
                  <p className="mt-1 text-sm text-white/75">Visible listings</p>
                </div>
                <div>
                  <p className="text-3xl font-black">{categories.length || 8}</p>
                  <p className="mt-1 text-sm text-white/75">Active categories</p>
                </div>
                <div>
                  <p className="text-3xl font-black">24/7</p>
                  <p className="mt-1 text-sm text-white/75">Browse access</p>
                </div>
              </div>
            </Card>

            <div className="grid gap-4 sm:grid-cols-3 lg:grid-cols-3">
              {[
                {
                  title: "Verified trust",
                  description: "Admin-reviewed listings and KYC-aware accounts.",
                  icon: ShieldCheck,
                  tone: "bg-blue-100 text-primary"
                },
                {
                  title: "Predictable fees",
                  description: "Deposits, rentals, and delivery are visible before booking.",
                  icon: Wallet,
                  tone: "bg-emerald-100 text-accent"
                },
                {
                  title: "Delivery support",
                  description: "Coordinate pickup, drop-off, and return flow with less hassle.",
                  icon: Truck,
                  tone: "bg-amber-100 text-amber-700"
                }
              ].map((item) => {
                const Icon = item.icon;

                return (
                  <Card key={item.title} className="p-5">
                    <div className={`inline-flex rounded-2xl p-3 ${item.tone}`}>
                      <Icon className="h-5 w-5" />
                    </div>
                    <h2 className="mt-4 text-lg font-bold text-slate-950">{item.title}</h2>
                    <p className="mt-2 text-sm leading-6 text-slate-600">{item.description}</p>
                  </Card>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      <section id="why-borrowbox" className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-sm font-semibold uppercase tracking-[0.24em] text-primary">
              Categories
            </p>
            <h2 className="mt-3 text-3xl font-black text-slate-950">
              Start with the gear your project needs this week.
            </h2>
          </div>
          <Button variant="ghost" onClick={() => navigate("/tools")}>
            View every listing
          </Button>
        </div>

        <div className="mt-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {categories.length === 0
            ? Array.from({ length: 4 }, (_, index) => (
                <Card key={index} className="h-44 animate-pulse bg-slate-100" />
              ))
            : categories.slice(0, 8).map((category) => {
                const Icon = getCategoryIcon(category);
                return (
                  <Card key={category.id} className="p-6">
                    <div className="inline-flex rounded-2xl bg-blue-100 p-3 text-primary">
                      <Icon className="h-5 w-5" />
                    </div>
                    <h3 className="mt-5 text-xl font-bold text-slate-950">{category.name}</h3>
                    <p className="mt-2 text-sm leading-6 text-slate-600">
                      {category.description ?? "Compare verified listings and rental-ready pricing in this category."}
                    </p>
                    <button
                      type="button"
                      onClick={() => navigate(`/tools?categoryIds=${category.id}`)}
                      className="mt-5 text-sm font-semibold text-primary"
                    >
                      Explore category
                    </button>
                  </Card>
                );
              })}
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-sm font-semibold uppercase tracking-[0.24em] text-primary">
              Featured Tools
            </p>
            <h2 className="mt-3 text-3xl font-black text-slate-950">
              Popular listings renters are already checking.
            </h2>
          </div>
          <Button variant="outline" onClick={() => navigate("/tools?sort=rating")}>
            See top-rated tools
          </Button>
        </div>

        <div className="mt-8 grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {featuredToolsQuery.isPending
            ? Array.from({ length: 6 }, (_, index) => (
                <Card key={index} className="h-[360px] animate-pulse bg-slate-100" />
              ))
            : featuredTools.map((tool) => <PublicToolCard key={tool.id} tool={tool} featured />)}
        </div>
      </section>

      <section id="how-it-works" className="bg-white/70 py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <p className="text-sm font-semibold uppercase tracking-[0.24em] text-primary">
            How It Works
          </p>
          <h2 className="mt-3 max-w-3xl text-3xl font-black text-slate-950">
            A cleaner rental flow for first-time renters and repeat project teams.
          </h2>

          <div className="mt-10 grid gap-5 lg:grid-cols-3">
            {howItWorksSteps.map((step, index) => {
              const Icon = step.icon;

              return (
                <Card key={step.title} className="p-6">
                  <div className="flex items-center justify-between">
                    <div className="inline-flex rounded-2xl bg-emerald-100 p-3 text-accent">
                      <Icon className="h-5 w-5" />
                    </div>
                    <span className="text-sm font-bold text-slate-400">0{index + 1}</span>
                  </div>
                  <h3 className="mt-6 text-xl font-bold text-slate-950">{step.title}</h3>
                  <p className="mt-3 text-sm leading-7 text-slate-600">{step.description}</p>
                </Card>
              );
            })}
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="grid gap-6 lg:grid-cols-[0.8fr_1.2fr]">
          <Card className="bg-[linear-gradient(180deg,#eff6ff_0%,#ffffff_100%)] p-8">
            <p className="text-sm font-semibold uppercase tracking-[0.24em] text-primary">
              Why teams switch
            </p>
            <h2 className="mt-4 text-3xl font-black text-slate-950">
              Fewer idle purchases. Faster project starts. Better visibility.
            </h2>
            <p className="mt-4 text-sm leading-7 text-slate-600">
              BorrowBox is designed for modern rental coordination, not just listing tools. It
              gives renters clarity before checkout and helps owners present trustworthy, verified
              inventory.
            </p>
          </Card>

          <div className="grid gap-5 md:grid-cols-3">
            {testimonials.map((item) => (
              <Card key={item.name} className="p-6">
                <p className="text-sm leading-7 text-slate-600">"{item.quote}"</p>
                <div className="mt-6">
                  <p className="font-bold text-slate-950">{item.name}</p>
                  <p className="mt-1 text-sm text-slate-500">{item.role}</p>
                </div>
              </Card>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
