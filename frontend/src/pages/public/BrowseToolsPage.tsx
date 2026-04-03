import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import {
  ChevronDown,
  Filter,
  Loader2,
  MapPinned,
  Search,
  SlidersHorizontal
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import toast from "react-hot-toast";
import { useSearchParams } from "react-router-dom";

import { PublicToolCard } from "../../components/public/PublicToolCard";
import { PublicToolMap } from "../../components/public/PublicToolMap";
import { Button } from "../../components/ui/Button";
import { Card } from "../../components/ui/Card";
import { EmptyState } from "../../components/ui/EmptyState";
import { Skeleton } from "../../components/ui/Skeleton";
import { usePageMeta } from "../../hooks/usePageMeta";
import {
  getPublicToolCategories,
  getPublicTools,
  type PublicToolSearchParams
} from "../../services/publicTool.service";
import { cn } from "../../utils/adminUi";
import { formatCompactCurrency } from "../../utils/publicSite";

const sortOptions = [
  { label: "Best Value", value: "price_asc" },
  { label: "Premium First", value: "price_desc" },
  { label: "Top Rated", value: "rating" },
  { label: "Nearest", value: "distance" }
] as const;

const MAX_PRICE_LIMIT = 5000;

function parseNumber(value: string | null) {
  if (!value) {
    return undefined;
  }

  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : undefined;
}

function parseBrowseFilters(searchParams: URLSearchParams): PublicToolSearchParams {
  return {
    q: searchParams.get("q")?.trim() || undefined,
    city: searchParams.get("city")?.trim() || undefined,
    categoryIds: searchParams.get("categoryIds")?.split(",").filter(Boolean) || undefined,
    minPrice: parseNumber(searchParams.get("minPrice")),
    maxPrice: parseNumber(searchParams.get("maxPrice")),
    minRating: parseNumber(searchParams.get("minRating")),
    lat: parseNumber(searchParams.get("lat")),
    lng: parseNumber(searchParams.get("lng")),
    radiusKm: parseNumber(searchParams.get("radiusKm")) ?? 15,
    availableNow: searchParams.get("availableNow") === "true",
    sort:
      (searchParams.get("sort") as PublicToolSearchParams["sort"]) ?? "price_asc"
  };
}

export function BrowseToolsPage() {
  usePageMeta({
    title: "Browse tools",
    description:
      "Search public BorrowBox listings by city, category, price, availability, and map distance."
  });

  const [searchParams, setSearchParams] = useSearchParams();
  const [draftQuery, setDraftQuery] = useState(searchParams.get("q") ?? "");
  const [draftCity, setDraftCity] = useState(searchParams.get("city") ?? "");
  const [showFilters, setShowFilters] = useState(false);
  const [showMap, setShowMap] = useState(false);
  const loadMoreRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setDraftQuery(searchParams.get("q") ?? "");
    setDraftCity(searchParams.get("city") ?? "");
  }, [searchParams]);

  const filters = useMemo(() => parseBrowseFilters(searchParams), [searchParams]);

  const categoriesQuery = useQuery({
    queryKey: ["public", "tool-categories", "browse"],
    queryFn: getPublicToolCategories
  });

  const browseQuery = useInfiniteQuery({
    queryKey: ["public", "tools", "browse", filters],
    initialPageParam: 1,
    queryFn: ({ pageParam }) =>
      getPublicTools({
        ...filters,
        page: pageParam,
        limit: 9
      }),
    getNextPageParam: (lastPage) =>
      lastPage.page < lastPage.totalPages ? lastPage.page + 1 : undefined
  });

  const tools = browseQuery.data?.pages.flatMap((page) => page.items) ?? [];
  const total = browseQuery.data?.pages[0]?.total ?? 0;
  const minPrice = filters.minPrice ?? 0;
  const maxPrice = filters.maxPrice ?? 2500;

  useEffect(() => {
    if (!browseQuery.hasNextPage || !loadMoreRef.current) {
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting && !browseQuery.isFetchingNextPage) {
          void browseQuery.fetchNextPage();
        }
      },
      { rootMargin: "220px" }
    );

    observer.observe(loadMoreRef.current);
    return () => observer.disconnect();
  }, [browseQuery]);

  const updateSearchParams = (updates: Record<string, string | undefined>) => {
    const next = new URLSearchParams(searchParams);

    Object.entries(updates).forEach(([name, value]) => {
      if (!value) {
        next.delete(name);
      } else {
        next.set(name, value);
      }
    });

    next.delete("page");
    setSearchParams(next);
  };

  const updateSearchParam = (name: string, value?: string) => {
    updateSearchParams({ [name]: value });
  };

  const updatePriceRange = (kind: "min" | "max", nextValue: number) => {
    if (kind === "min") {
      const normalized = Math.min(nextValue, maxPrice);
      updateSearchParams({
        minPrice: normalized > 0 ? String(normalized) : undefined
      });
      return;
    }

    const normalized = Math.max(nextValue, minPrice);
    updateSearchParams({
      maxPrice: normalized < MAX_PRICE_LIMIT ? String(normalized) : undefined
    });
  };

  const toggleCategory = (categoryId: string) => {
    const current = new Set(filters.categoryIds ?? []);
    if (current.has(categoryId)) {
      current.delete(categoryId);
    } else {
      current.add(categoryId);
    }

    updateSearchParam("categoryIds", Array.from(current).join(","));
  };

  const handleLocation = () => {
    if (!navigator.geolocation) {
      toast.error("Geolocation is not supported in this browser.");
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (position) => {
        updateSearchParams({
          lat: position.coords.latitude.toFixed(6),
          lng: position.coords.longitude.toFixed(6),
          radiusKm: String(filters.radiusKm ?? 15)
        });
        toast.success("Using your current location for nearby results.");
      },
      () => {
        toast.error("BorrowBox could not read your location.");
      }
    );
  };

  const clearLocation = () => {
    const next = new URLSearchParams(searchParams);
    next.delete("lat");
    next.delete("lng");
    next.delete("radiusKm");
    if (next.get("sort") === "distance") {
      next.set("sort", "price_asc");
    }
    setSearchParams(next);
  };

  const clearAllFilters = () => {
    setSearchParams(new URLSearchParams());
    setDraftQuery("");
    setDraftCity("");
  };

  const filterSectionClass =
    "border-t border-[rgba(15,42,71,0.08)] pt-5 first:border-t-0 first:pt-0";

  const filterPanel = (
    <Card className="overflow-hidden border border-[rgba(15,42,71,0.08)] bg-white">
      <div className="flex items-center justify-between gap-3 px-6 py-5">
        <div>
          <p className="section-kicker">Filters</p>
          <h2 className="mt-2 text-2xl font-extrabold text-ink">Refine the shortlist</h2>
        </div>
        <button
          type="button"
          onClick={() => setShowFilters((current) => !current)}
          className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-[rgba(15,42,71,0.08)] text-primary lg:hidden"
          aria-label="Toggle filters"
        >
          <ChevronDown className={cn("h-5 w-5 transition", showFilters ? "rotate-180" : "")} />
        </button>
      </div>

      <div className={cn("space-y-5 px-6 pb-6", showFilters ? "block" : "hidden lg:block")}>
        <div className={filterSectionClass}>
          <label className="mb-3 block text-sm font-semibold text-ink">Keyword</label>
          <div className="input-shell flex items-center gap-3 px-4">
            <Search className="h-4 w-4 text-muted" />
            <input
              value={draftQuery}
              onChange={(event) => setDraftQuery(event.target.value)}
              onBlur={() => updateSearchParam("q", draftQuery.trim())}
              placeholder="Search by tool or project need"
              className="w-full border-0 bg-transparent py-4 text-sm text-ink outline-none placeholder:text-muted"
            />
          </div>
        </div>

        <div className={filterSectionClass}>
          <label className="mb-3 block text-sm font-semibold text-ink">City</label>
          <div className="input-shell px-4">
            <input
              value={draftCity}
              onChange={(event) => setDraftCity(event.target.value)}
              onBlur={() => updateSearchParam("city", draftCity.trim())}
              placeholder="Pune"
              className="w-full border-0 bg-transparent py-4 text-sm text-ink outline-none placeholder:text-muted"
            />
          </div>
        </div>

        <div className={filterSectionClass}>
          <label className="mb-3 block text-sm font-semibold text-ink">Categories</label>
          <div className="flex flex-wrap gap-2">
            {(categoriesQuery.data ?? []).map((category) => (
              <button
                key={category.id}
                type="button"
                onClick={() => toggleCategory(category.id)}
                className={cn(
                  "rounded-full border px-3 py-2 text-xs font-semibold uppercase tracking-[0.08em] transition",
                  filters.categoryIds?.includes(category.id)
                    ? "border-accent bg-[rgba(0,200,151,0.12)] text-accent"
                    : "border-[rgba(15,42,71,0.08)] bg-white text-muted hover:border-accent hover:text-accent"
                )}
              >
                {category.name}
              </button>
            ))}
          </div>
        </div>

        <div className={filterSectionClass}>
          <div className="flex items-center justify-between gap-3">
            <label className="text-sm font-semibold text-ink">Daily price range</label>
            <span className="text-sm font-semibold text-primary">
              {formatCompactCurrency(minPrice)} - {formatCompactCurrency(maxPrice)}
            </span>
          </div>

          <div className="mt-5 space-y-5">
            <div>
              <div className="mb-2 flex items-center justify-between text-xs font-semibold uppercase tracking-[0.08em] text-muted">
                <span>Minimum</span>
                <span>{formatCompactCurrency(minPrice)}</span>
              </div>
              <input
                type="range"
                min={0}
                max={MAX_PRICE_LIMIT}
                step={50}
                value={minPrice}
                onChange={(event) => updatePriceRange("min", Number(event.target.value))}
                className="h-2 w-full cursor-pointer accent-[#00C897]"
              />
            </div>

            <div>
              <div className="mb-2 flex items-center justify-between text-xs font-semibold uppercase tracking-[0.08em] text-muted">
                <span>Maximum</span>
                <span>{formatCompactCurrency(maxPrice)}</span>
              </div>
              <input
                type="range"
                min={0}
                max={MAX_PRICE_LIMIT}
                step={50}
                value={maxPrice}
                onChange={(event) => updatePriceRange("max", Number(event.target.value))}
                className="h-2 w-full cursor-pointer accent-[#00C897]"
              />
            </div>
          </div>
        </div>

        <div className={filterSectionClass}>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-1">
            <div>
              <label className="mb-3 block text-sm font-semibold text-ink">Minimum rating</label>
              <div className="input-shell px-4">
                <select
                  value={filters.minRating ?? ""}
                  onChange={(event) =>
                    updateSearchParam("minRating", event.target.value || undefined)
                  }
                  className="w-full border-0 bg-transparent py-4 text-sm text-ink outline-none"
                >
                  <option value="">Any</option>
                  <option value="4">4.0+</option>
                  <option value="4.5">4.5+</option>
                </select>
              </div>
            </div>

            <label className="flex items-center justify-between rounded-[16px] border border-[rgba(15,42,71,0.08)] bg-[rgba(15,42,71,0.03)] px-4 py-4 text-sm font-semibold text-ink">
              Available now
              <input
                type="checkbox"
                checked={Boolean(filters.availableNow)}
                onChange={(event) =>
                  updateSearchParam("availableNow", event.target.checked ? "true" : undefined)
                }
                className="h-4 w-4 rounded border-slate-300 text-accent focus:ring-accent"
              />
            </label>
          </div>
        </div>

        <div className={filterSectionClass}>
          <div className="rounded-[18px] bg-[rgba(15,42,71,0.04)] p-4">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-sm font-semibold text-ink">Nearby results</p>
                <p className="mt-1 text-xs text-muted">
                  Add your location to unlock nearest and radius-based results.
                </p>
              </div>
              {filters.lat !== undefined && filters.lng !== undefined ? (
                <Button variant="ghost" size="sm" onClick={clearLocation}>
                  Clear
                </Button>
              ) : (
                <Button variant="secondary" size="sm" onClick={handleLocation}>
                  Use location
                </Button>
              )}
            </div>

            {filters.lat !== undefined && filters.lng !== undefined && (
              <div className="mt-4">
                <label className="mb-2 block text-sm font-semibold text-ink">Radius</label>
                <div className="input-shell px-4">
                  <select
                    value={filters.radiusKm ?? 15}
                    onChange={(event) => updateSearchParam("radiusKm", event.target.value)}
                    className="w-full border-0 bg-transparent py-4 text-sm text-ink outline-none"
                  >
                    <option value="5">Within 5 km</option>
                    <option value="10">Within 10 km</option>
                    <option value="15">Within 15 km</option>
                    <option value="25">Within 25 km</option>
                  </select>
                </div>
              </div>
            )}
          </div>
        </div>

        <div className={filterSectionClass}>
          <Button variant="outline" className="w-full" onClick={clearAllFilters}>
            Reset filters
          </Button>
        </div>
      </div>
    </Card>
  );

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="mb-8 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div className="max-w-3xl">
          <p className="section-kicker">Marketplace Search</p>
          <h1 className="mt-3 text-4xl font-extrabold text-ink">
            Browse tools with clearer filters, real price context, and faster trust signals.
          </h1>
          <p className="mt-3 text-base text-muted">
            Compare listings by city, pricing, rating, and distance from one marketplace view
            designed to make booking decisions feel less chaotic.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <Button
            variant="outline"
            leadingIcon={<Filter className="h-4 w-4" />}
            onClick={() => setShowFilters((current) => !current)}
            className="lg:hidden"
          >
            Filters
          </Button>
          <Button
            variant={showMap ? "primary" : "secondary"}
            leadingIcon={<MapPinned className="h-4 w-4" />}
            onClick={() => setShowMap((current) => !current)}
          >
            {showMap ? "Hide Map" : "View Map"}
          </Button>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[320px_minmax(0,1fr)] xl:grid-cols-[340px_minmax(0,1fr)]">
        <aside>{filterPanel}</aside>

        <div className="space-y-6">
          <div className="sticky top-24 z-20 flex flex-col gap-4 rounded-[20px] border border-[rgba(15,42,71,0.08)] bg-white/92 px-5 py-4 shadow-card backdrop-blur sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-sm font-semibold uppercase tracking-[0.14em] text-muted">
                Search Results
              </p>
              <h2 className="mt-1 text-2xl font-extrabold text-ink">
                {browseQuery.isPending ? "Loading listings..." : `${total} tools matched`}
              </h2>
            </div>

            <div className="flex flex-wrap gap-2">
              {sortOptions.map((option) => (
                <button
                  key={option.value}
                  type="button"
                  onClick={() => updateSearchParam("sort", option.value)}
                  className={cn(
                    "rounded-full border px-4 py-2 text-xs font-semibold uppercase tracking-[0.08em] transition",
                    filters.sort === option.value
                      ? "border-accent bg-[rgba(0,200,151,0.14)] text-accent"
                      : "border-[rgba(15,42,71,0.08)] bg-white text-muted hover:border-accent hover:text-accent"
                  )}
                >
                  {option.label}
                </button>
              ))}
            </div>
          </div>

          {showMap && <PublicToolMap tools={tools} />}

          {browseQuery.isPending ? (
            <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
              {Array.from({ length: 6 }, (_, index) => (
                <Card key={index} className="border border-[rgba(15,42,71,0.08)] p-5">
                  <Skeleton className="h-52 w-full rounded-[18px]" />
                  <div className="mt-5 space-y-3">
                    <Skeleton className="h-5 w-3/4" />
                    <Skeleton className="h-4 w-1/2" />
                    <Skeleton className="h-4 w-full" />
                    <Skeleton className="h-11 w-full rounded-xl" />
                  </div>
                </Card>
              ))}
            </div>
          ) : tools.length === 0 ? (
            <EmptyState
              icon={<SlidersHorizontal className="h-6 w-6" />}
              title="No tools found"
              description="Try widening your price range, clearing categories, or searching a different city."
              action={
                <Button variant="secondary" onClick={clearAllFilters}>
                  Clear filters
                </Button>
              }
            />
          ) : (
            <>
              <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
                {tools.map((tool) => (
                  <PublicToolCard key={tool.id} tool={tool} />
                ))}
              </div>

              <div ref={loadMoreRef} className="flex justify-center py-4">
                {browseQuery.hasNextPage ? (
                  <Button
                    variant="secondary"
                    onClick={() => void browseQuery.fetchNextPage()}
                    disabled={browseQuery.isFetchingNextPage}
                    leadingIcon={
                      browseQuery.isFetchingNextPage ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : undefined
                    }
                  >
                    {browseQuery.isFetchingNextPage ? "Loading more" : "Load more"}
                  </Button>
                ) : (
                  <p className="text-sm text-muted">
                    You have reached the end of the marketplace shortlist.
                  </p>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
