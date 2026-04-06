import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { ArrowRight, MapPin, Search, ShieldAlert, Star } from "lucide-react";

import {
  WorkspaceChip,
  WorkspaceEmptyState,
  WorkspaceHero,
  WorkspacePanel
} from "../../components/member/WorkspacePrimitives";
import { ToolImage } from "../../components/media/ToolImage";
import { Pagination } from "../../components/ui/Pagination";
import { getMyKyc, getPublicTool, getPublicTools, getToolCategories } from "../../services/member.service";
import { formatCurrency, formatDateTime, formatStatusLabel } from "../../utils/memberUi";

const sortOptions: Array<{ value: "price_asc" | "price_desc" | "rating"; label: string }> = [
  { value: "rating", label: "Top rated" },
  { value: "price_asc", label: "Price low" },
  { value: "price_desc", label: "Price high" }
];

export function RenterBrowsePage() {
  const [search, setSearch] = useState("");
  const [city, setCity] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [sort, setSort] = useState<"price_asc" | "price_desc" | "rating">("rating");
  const [page, setPage] = useState(1);
  const [selectedToolId, setSelectedToolId] = useState<string | null>(null);

  useEffect(() => {
    setPage(1);
  }, [search, city, categoryId, sort]);

  const browseQuery = useQuery({
    queryKey: ["member", "browse", { search, city, categoryId, sort, page }],
    queryFn: () =>
      getPublicTools({
        q: search.trim() || undefined,
        city: city.trim() || undefined,
        categoryId: categoryId || undefined,
        sort,
        page,
        limit: 12
      })
  });

  useEffect(() => {
    if (!browseQuery.data?.items.length) {
      setSelectedToolId(null);
      return;
    }

    if (!selectedToolId) {
      setSelectedToolId(browseQuery.data.items[0].id);
      return;
    }

    const stillExists = browseQuery.data.items.some((tool) => tool.id === selectedToolId);
    if (!stillExists) {
      setSelectedToolId(browseQuery.data.items[0].id);
    }
  }, [browseQuery.data, selectedToolId]);

  const selectedToolQuery = useQuery({
    queryKey: ["member", "browse", "tool", selectedToolId],
    queryFn: () => getPublicTool(selectedToolId!),
    enabled: Boolean(selectedToolId)
  });

  const categoriesQuery = useQuery({
    queryKey: ["member", "tool-categories", "browse"],
    queryFn: getToolCategories
  });

  const kycQuery = useQuery({
    queryKey: ["member", "kyc", "browse"],
    queryFn: getMyKyc
  });

  return (
    <div className="space-y-6">
      <WorkspaceHero
        kicker="Renter browse"
        title="Browse approved tools without leaving your workspace."
        description="Compare live pricing, trust signals, and owner detail in one calmer browse view, then jump into the booking wizard when a tool fits your schedule."
        actions={
          <div className="flex flex-wrap gap-3">
            <div className="flex min-w-[240px] items-center gap-3 rounded-[20px] border border-white/25 bg-white px-4 py-3 shadow-sm">
              <Search className="h-4 w-4 text-primary" />
              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search tools"
                className="w-full bg-transparent text-sm text-ink outline-none"
              />
            </div>
            <div className="flex min-w-[200px] items-center gap-3 rounded-[20px] border border-white/25 bg-white px-4 py-3 shadow-sm">
              <MapPin className="h-4 w-4 text-primary" />
              <input
                value={city}
                onChange={(event) => setCity(event.target.value)}
                placeholder="Filter by city"
                className="w-full bg-transparent text-sm text-ink outline-none"
              />
            </div>
          </div>
        }
        stats={[
          {
            label: "Results",
            value: String(browseQuery.data?.total ?? 0),
            detail: "Approved listings"
          },
          {
            label: "KYC",
            value: formatStatusLabel(kycQuery.data?.latestStatus ?? "NOT_SUBMITTED"),
            detail: kycQuery.data?.requiredForRenting ? "Required before checkout" : "Optional"
          }
        ]}
      />

      {kycQuery.data?.requiredForRenting && kycQuery.data.latestStatus !== "APPROVED" ? (
        <section className="product-card border border-amber-200 bg-amber-50 p-5">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex gap-3">
              <div className="rounded-2xl bg-white p-3 text-amber-700">
                <ShieldAlert className="h-5 w-5" />
              </div>
              <div>
                <p className="text-sm font-semibold text-amber-900">KYC approval is required before checkout</p>
                <p className="mt-1 text-sm leading-6 text-amber-800">
                  Your current status is {formatStatusLabel(kycQuery.data.latestStatus)}. Submit or review your documents before placing a new order.
                </p>
              </div>
            </div>

            <Link
              to="/app/kyc"
              className="inline-flex items-center justify-center rounded-xl bg-[#7b5000] px-5 py-3 text-sm font-semibold text-white transition-all hover:bg-[#6a4300]"
            >
              Manage KYC
            </Link>
          </div>
        </section>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-[minmax(340px,0.92fr)_minmax(0,1.08fr)]">
        <WorkspacePanel
          kicker="Results"
          title="Filtered listings"
          description="Pick a category, sort by price or rating, and choose which listing to inspect in detail."
        >
          <div className="space-y-4">
            <div className="grid gap-3">
              <select
                value={categoryId}
                onChange={(event) => setCategoryId(event.target.value)}
                className="input-shell bg-white text-sm text-ink outline-none"
              >
                <option value="">All categories</option>
                {categoriesQuery.data?.map((category) => (
                  <option key={category.id} value={category.id}>
                    {category.name}
                  </option>
                ))}
              </select>

              <div className="flex flex-wrap gap-2">
                {sortOptions.map((option) => (
                  <button
                    key={option.value}
                    type="button"
                    onClick={() => setSort(option.value)}
                    className={`rounded-full px-4 py-2 text-sm font-semibold transition-all ${
                      sort === option.value
                        ? "bg-accent text-white shadow-sm"
                        : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                    }`}
                  >
                    {option.label}
                  </button>
                ))}
              </div>
            </div>

            {browseQuery.isPending ? (
              <>
                <div className="h-36 animate-pulse rounded-card bg-slate-200/80" />
                <div className="h-36 animate-pulse rounded-card bg-slate-200/80" />
              </>
            ) : browseQuery.data?.items.length ? (
              <>
                {browseQuery.data.items.map((tool) => (
                  <button
                    key={tool.id}
                    type="button"
                    onClick={() => setSelectedToolId(tool.id)}
                    className={`w-full overflow-hidden rounded-card border text-left shadow-card transition-all ${
                      selectedToolId === tool.id
                        ? "border-accent bg-[#eef8f5] shadow-card-hover"
                        : "border-slate-200 bg-white hover:-translate-y-1 hover:shadow-card-hover"
                    }`}
                  >
                    <div className="flex gap-4 p-4">
                      <div className="h-24 w-28 shrink-0 overflow-hidden rounded-3xl bg-slate-100">
                        <ToolImage
                          src={tool.primaryImage}
                          alt={tool.name}
                          categoryName={tool.category.name}
                          containerClassName="h-full w-full"
                          iconClassName="h-5 w-5"
                        />
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <h3 className="text-lg font-extrabold tracking-tight text-ink">{tool.name}</h3>
                            <p className="mt-1 text-sm text-muted">{`${tool.city} \u00b7 ${tool.owner.name}`}</p>
                          </div>
                          <WorkspaceChip tone="navy">From {formatCurrency(tool.pricing.startingPrice)}</WorkspaceChip>
                        </div>

                        <div className="mt-3 flex flex-wrap gap-2">
                          <WorkspaceChip tone="accent">{tool.category.name}</WorkspaceChip>
                          <WorkspaceChip tone="gold">
                            <Star className="h-3.5 w-3.5 fill-current" />
                            {tool.rating.toFixed(1)}
                          </WorkspaceChip>
                        </div>

                        <p className="mt-3 line-clamp-2 text-sm leading-6 text-muted">
                          {tool.description || "This tool is ready to book."}
                        </p>
                      </div>
                    </div>
                  </button>
                ))}

                <Pagination
                  page={browseQuery.data.page}
                  totalPages={browseQuery.data.totalPages}
                  totalItems={browseQuery.data.total}
                  pageSize={browseQuery.data.limit}
                  onPageChange={setPage}
                  className="mt-2"
                />
              </>
            ) : (
              <WorkspaceEmptyState
                title="No tools matched your current search"
                description="Clear or widen your filters to see more approved listings."
              />
            )}
          </div>
        </WorkspacePanel>

        <WorkspacePanel
          kicker="Inspection"
          title="Selected listing"
          description="Review owner trust, blocked dates, and booking details before starting checkout."
        >
          {selectedToolQuery.isPending ? (
            <div className="space-y-4">
              <div className="h-12 animate-pulse rounded-2xl bg-slate-200/80" />
              <div className="h-80 animate-pulse rounded-card bg-slate-200/80" />
            </div>
          ) : selectedToolQuery.data ? (
            <>
              <div className="overflow-hidden rounded-card border border-slate-200 bg-white shadow-card">
                <div className="relative aspect-[16/8.5] overflow-hidden bg-slate-100">
                  <ToolImage
                    src={selectedToolQuery.data.images[0]?.url}
                    alt={selectedToolQuery.data.name}
                    categoryName={selectedToolQuery.data.category.name}
                    containerClassName="h-full w-full"
                  />
                  <div className="absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-[#0d1b2acc] to-transparent" />
                  <div className="absolute left-5 bottom-5 flex flex-wrap gap-2">
                    <WorkspaceChip tone="accent">{selectedToolQuery.data.category.name}</WorkspaceChip>
                    <WorkspaceChip tone="success">
                      <Star className="h-3.5 w-3.5 fill-current" />
                      {selectedToolQuery.data.avgRating.toFixed(1)} owner rating
                    </WorkspaceChip>
                  </div>
                  <div className="absolute right-5 top-5 rounded-full bg-white px-4 py-1.5 text-sm font-semibold text-primary shadow-sm">
                    From {formatCurrency(selectedToolQuery.data.pricing.startingPrice)}
                  </div>
                </div>

                <div className="p-6">
                  <h3 className="text-3xl font-extrabold tracking-tight text-ink">{selectedToolQuery.data.name}</h3>
                  <p className="mt-3 text-sm leading-7 text-muted">
                    {selectedToolQuery.data.description || "No description provided for this tool yet."}
                  </p>

                  <div className="mt-4 flex flex-wrap gap-3">
                    <WorkspaceChip tone="default">
                      <MapPin className="h-3.5 w-3.5" />
                      {selectedToolQuery.data.city}
                    </WorkspaceChip>
                    <WorkspaceChip tone="gold">
                      Deposit {formatCurrency(selectedToolQuery.data.securityDeposit)}
                    </WorkspaceChip>
                    <WorkspaceChip tone="navy">Owner {selectedToolQuery.data.owner.name}</WorkspaceChip>
                  </div>
                </div>
              </div>

              <div className="mt-6 grid gap-6 xl:grid-cols-2">
                <article className="rounded-card bg-slate-50 p-5">
                  <h4 className="text-lg font-extrabold tracking-tight text-ink">Tool detail</h4>
                  <dl className="mt-4 space-y-4 text-sm text-muted">
                    <div>
                      <dt className="font-semibold text-slate-500">Pickup address</dt>
                      <dd className="mt-2 text-ink">{selectedToolQuery.data.addressText}</dd>
                    </div>
                    <div>
                      <dt className="font-semibold text-slate-500">Availability blocks</dt>
                      <dd className="mt-2 space-y-2">
                        {selectedToolQuery.data.unavailableRanges.length > 0 ? (
                          selectedToolQuery.data.unavailableRanges.map((range) => (
                            <div key={`${range.startDate}-${range.endDate}`} className="rounded-2xl bg-white p-3">
                              <p className="text-ink">
                                {formatDateTime(range.startDate)} to {formatDateTime(range.endDate)}
                              </p>
                              <p className="mt-1 text-xs font-semibold uppercase tracking-[0.14em] text-muted">
                                {formatStatusLabel(range.reason)}
                              </p>
                            </div>
                          ))
                        ) : (
                          <span>No blocked dates in the upcoming schedule.</span>
                        )}
                      </dd>
                    </div>
                  </dl>
                </article>

                <article className="rounded-card bg-[linear-gradient(135deg,#0f2a47_0%,#163759_60%,#00c897_145%)] p-5 text-white">
                  <h4 className="text-lg font-extrabold tracking-tight">Start the booking wizard</h4>
                  <p className="mt-3 text-sm leading-7 text-white/80">
                    Move through schedule, delivery detail, and final review with the same server-side pricing rules used to create the order.
                  </p>

                  <div className="mt-5 space-y-3 rounded-3xl bg-white/10 p-4 text-sm text-white/85">
                    <p>
                      KYC status:{" "}
                      <span className="font-semibold text-white">
                        {formatStatusLabel(kycQuery.data?.latestStatus ?? "NOT_SUBMITTED")}
                      </span>
                    </p>
                    <p>
                      The wizard calculates pricing, delivery fees, and refundable deposit before you commit.
                    </p>
                  </div>

                  <div className="mt-5 flex flex-wrap gap-3">
                    <Link
                      to={`/book/${selectedToolQuery.data.id}`}
                      className="inline-flex items-center gap-2 rounded-xl bg-white px-5 py-3 text-sm font-semibold text-primary transition-all hover:bg-slate-100"
                    >
                      Open booking wizard
                      <ArrowRight className="h-4 w-4" />
                    </Link>
                    <Link
                      to={`/tools/${selectedToolQuery.data.id}`}
                      className="inline-flex items-center gap-2 rounded-xl border-2 border-white/20 px-5 py-3 text-sm font-semibold text-white transition-all hover:bg-white/10"
                    >
                      Public detail page
                    </Link>
                  </div>
                </article>
              </div>
            </>
          ) : (
            <WorkspaceEmptyState
              title="Select a listing to inspect it"
              description="Pick a result on the left to see detail, blocked dates, and the booking jump-off."
            />
          )}
        </WorkspacePanel>
      </div>
    </div>
  );
}
