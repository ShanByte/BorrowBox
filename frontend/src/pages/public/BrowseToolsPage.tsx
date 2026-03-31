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
  { label: "Price: Low to High", value: "price_asc" },
  { label: "Price: High to Low", value: "price_desc" },
  { label: "Best Rated", value: "rating" },
  { label: "Nearest", value: "distance" }
] as const;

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
  const [showMap, setShowMap] = useState(true);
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
      { rootMargin: "240px" }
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

    if (!("page" in updates)) {
      next.delete("page");
    }

    setSearchParams(next);
  };

  const updateSearchParam = (name: string, value?: string) => {
    updateSearchParams({ [name]: value });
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

  const filterPanel = (
    <Card className="p-5">
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="text-sm font-semibold uppercase tracking-[0.2em] text-primary">Filters</p>
          <h2 className="mt-2 text-xl font-bold text-slate-950">Refine the shortlist</h2>
        </div>
        <button
          type="button"
          onClick={() => setShowFilters((current) => !current)}
          className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-slate-200 text-slate-600 lg:hidden"
          aria-label="Toggle filters"
        >
          <ChevronDown className={cn("h-5 w-5 transition", showFilters ? "rotate-180" : "")} />
        </button>
      </div>

      <div className={cn("space-y-6 pt-6", showFilters ? "block" : "hidden lg:block")}>
        <div className="space-y-3">
          <label className="block text-sm font-semibold text-slate-700">Keyword</label>
          <div className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3">
            <Search className="h-4 w-4 text-slate-400" />
            <input
              value={draftQuery}
              onChange={(event) => setDraftQuery(event.target.value)}
              onBlur={() => updateSearchParam("q", draftQuery.trim())}
              placeholder="Search tool names or needs"
              className="w-full bg-transparent text-sm text-slate-950 outline-none placeholder:text-slate-400"
            />
          </div>
        </div>

        <div className="space-y-3">
          <label className="block text-sm font-semibold text-slate-700">City</label>
          <input
            value={draftCity}
            onChange={(event) => setDraftCity(event.target.value)}
            onBlur={() => updateSearchParam("city", draftCity.trim())}
            placeholder="Pune"
            className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-950 outline-none placeholder:text-slate-400 focus:border-primary"
          />
        </div>

        <div className="space-y-3">
          <label className="block text-sm font-semibold text-slate-700">Categories</label>
          <div className="flex flex-wrap gap-2">
            {(categoriesQuery.data ?? []).map((category) => (
              <button
                key={category.id}
                type="button"
                onClick={() => toggleCategory(category.id)}
                className={cn(
                  "rounded-full border px-3 py-2 text-sm font-medium transition",
                  filters.categoryIds?.includes(category.id)
                    ? "border-primary bg-blue-100 text-primary"
                    : "border-slate-200 bg-white text-slate-600 hover:border-primary hover:text-primary"
                )}
              >
                {category.name}
              </button>
            ))}
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-1">
          <div>
            <label className="block text-sm font-semibold text-slate-700">Min price / day</label>
            <input
              type="number"
              min="0"
              defaultValue={filters.minPrice}
              onBlur={(event) => updateSearchParam("minPrice", event.target.value || undefined)}
              className="mt-2 w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm outline-none focus:border-primary"
            />
          </div>
          <div>
            <label className="block text-sm font-semibold text-slate-700">Max price / day</label>
            <input
              type="number"
              min="0"
              defaultValue={filters.maxPrice}
              onBlur={(event) => updateSearchParam("maxPrice", event.target.value || undefined)}
              className="mt-2 w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm outline-none focus:border-primary"
            />
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-1">
          <div>
            <label className="block text-sm font-semibold text-slate-700">Minimum rating</label>
            <select
              value={filters.minRating ?? ""}
              onChange={(event) => updateSearchParam("minRating", event.target.value || undefined)}
              className="mt-2 w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm outline-none focus:border-primary"
            >
              <option value="">Any</option>
              <option value="4">4.0+</option>
              <option value="4.5">4.5+</option>
            </select>
          </div>
          <div>
            <label className="block text-sm font-semibold text-slate-700">Sort by</label>
            <select
              value={filters.sort}
              onChange={(event) => updateSearchParam("sort", event.target.value)}
              className="mt-2 w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm outline-none focus:border-primary"
            >
              {sortOptions.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <label className="flex items-center justify-between rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm font-semibold text-slate-700">
          Only available now
          <input
            type="checkbox"
            checked={Boolean(filters.availableNow)}
            onChange={(event) =>
              updateSearchParam("availableNow", event.target.checked ? "true" : undefined)
            }
            className="h-4 w-4 rounded border-slate-300 text-primary focus:ring-primary"
          />
        </label>

        <div className="rounded-[24px] border border-slate-200 bg-slate-50 p-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-sm font-semibold text-slate-900">Nearby results</p>
              <p className="mt-1 text-xs text-slate-500">
                Add your location to unlock distance sorting and radius filters.
              </p>
            </div>
            {filters.lat !== undefined && filters.lng !== undefined ? (
              <Button variant="ghost" size="sm" onClick={clearLocation}>
                Clear
              </Button>
            ) : (
              <Button variant="outline" size="sm" onClick={handleLocation}>
                Use my location
              </Button>
            )}
          </div>

          {filters.lat !== undefined && filters.lng !== undefined && (
            <div className="mt-4">
              <label className="block text-sm font-semibold text-slate-700">Radius</label>
              <select
                value={filters.radiusKm ?? 15}
                onChange={(event) => updateSearchParam("radiusKm", event.target.value)}
                className="mt-2 w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none focus:border-primary"
              >
                <option value="5">Within 5 km</option>
                <option value="10">Within 10 km</option>
                <option value="15">Within 15 km</option>
                <option value="25">Within 25 km</option>
              </select>
            </div>
          )}
        </div>

        <Button
          variant="ghost"
          className="w-full"
          onClick={() => {
            setSearchParams(new URLSearchParams());
            setDraftQuery("");
            setDraftCity("");
          }}
        >
          Reset filters
        </Button>
      </div>
    </Card>
  );

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="mb-8 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="text-sm font-semibold uppercase tracking-[0.24em] text-primary">
            Public Marketplace
          </p>
          <h1 className="mt-3 text-4xl font-black text-slate-950">
            Compare live tool listings before you commit.
          </h1>
          <p className="mt-3 max-w-3xl text-base leading-7 text-slate-600">
            Browse verified owners, filter by city and pricing, and open the map when you want
            a quicker sense of what is closest to you.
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
            variant={showMap ? "secondary" : "outline"}
            leadingIcon={<MapPinned className="h-4 w-4" />}
            onClick={() => setShowMap((current) => !current)}
          >
            {showMap ? "Hide map" : "Show map"}
          </Button>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[320px_minmax(0,1fr)]">
        <aside>{filterPanel}</aside>

        <div className="space-y-6">
          <Card className="p-5">
            <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
              <div>
                <p className="text-sm font-semibold uppercase tracking-[0.18em] text-slate-500">
                  Search Results
                </p>
                <h2 className="mt-2 text-2xl font-black text-slate-950">
                  {browseQuery.isPending ? "Loading listings..." : `${total} tools matched`}
                </h2>
              </div>
              <div className="flex flex-wrap gap-2">
                {filters.q && (
                  <span className="rounded-full bg-blue-100 px-3 py-2 text-sm font-medium text-primary">
                    Search: {filters.q}
                  </span>
                )}
                {filters.city && (
                  <span className="rounded-full bg-emerald-100 px-3 py-2 text-sm font-medium text-accent">
                    {filters.city}
                  </span>
                )}
                {filters.minPrice !== undefined && (
                  <span className="rounded-full bg-slate-100 px-3 py-2 text-sm font-medium text-slate-700">
                    From {formatCompactCurrency(filters.minPrice)}
                  </span>
                )}
                {filters.availableNow && (
                  <span className="rounded-full bg-amber-100 px-3 py-2 text-sm font-medium text-amber-800">
                    Available now
                  </span>
                )}
              </div>
            </div>
          </Card>

          {showMap && <PublicToolMap tools={tools} />}

          {browseQuery.isPending ? (
            <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
              {Array.from({ length: 6 }, (_, index) => (
                <Card key={index} className="p-5">
                  <Skeleton className="h-52 w-full rounded-[24px]" />
                  <div className="mt-5 space-y-3">
                    <Skeleton className="h-5 w-3/4" />
                    <Skeleton className="h-4 w-1/2" />
                    <Skeleton className="h-4 w-full" />
                    <Skeleton className="h-4 w-2/3" />
                  </div>
                </Card>
              ))}
            </div>
          ) : tools.length === 0 ? (
            <EmptyState
              icon={<SlidersHorizontal className="h-6 w-6" />}
              title="No tools matched yet"
              description="Try widening your price range, clearing a category, or searching a different city."
              action={
                <Button
                  variant="outline"
                  onClick={() => {
                    setSearchParams(new URLSearchParams());
                    setDraftQuery("");
                    setDraftCity("");
                  }}
                >
                  Reset filters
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
                    variant="outline"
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
                  <p className="text-sm text-slate-500">You have reached the end of the shortlist.</p>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
