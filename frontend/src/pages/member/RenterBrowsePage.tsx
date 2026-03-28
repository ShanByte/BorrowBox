import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate } from "react-router-dom";
import { Loader2, MapPin, ShieldAlert, Star } from "lucide-react";
import toast from "react-hot-toast";

import {
  createRentalOrder,
  getMyKyc,
  getPublicTool,
  getPublicTools,
  getToolCategories
} from "../../services/member.service";
import {
  formatCurrency,
  formatDateTime,
  formatStatusLabel,
  toDateTimeLocalValue,
  toIsoFromLocalDateTime
} from "../../utils/memberUi";

function buildDefaultStart(): string {
  const value = new Date();
  value.setDate(value.getDate() + 1);
  value.setHours(9, 0, 0, 0);
  return toDateTimeLocalValue(value);
}

function buildDefaultEnd(): string {
  const value = new Date();
  value.setDate(value.getDate() + 2);
  value.setHours(18, 0, 0, 0);
  return toDateTimeLocalValue(value);
}

export function RenterBrowsePage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [city, setCity] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [sort, setSort] = useState<"price_asc" | "price_desc" | "rating">("rating");
  const [selectedToolId, setSelectedToolId] = useState<string | null>(null);
  const [startDatetime, setStartDatetime] = useState(buildDefaultStart());
  const [endDatetime, setEndDatetime] = useState(buildDefaultEnd());
  const [quantity, setQuantity] = useState("1");
  const [deliveryAddress, setDeliveryAddress] = useState("");
  const [deliveryLat, setDeliveryLat] = useState("");
  const [deliveryLng, setDeliveryLng] = useState("");

  const browseQuery = useQuery({
    queryKey: ["member", "browse", { search, city, categoryId, sort }],
    queryFn: () =>
      getPublicTools({
        q: search.trim() || undefined,
        city: city.trim() || undefined,
        categoryId: categoryId || undefined,
        sort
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

  const createOrderMutation = useMutation({
    mutationFn: () =>
      createRentalOrder({
        toolId: selectedToolId!,
        startDatetime: toIsoFromLocalDateTime(startDatetime),
        endDatetime: toIsoFromLocalDateTime(endDatetime),
        quantity: Number(quantity),
        deliveryAddress: deliveryAddress.trim(),
        deliveryLat: Number(deliveryLat),
        deliveryLng: Number(deliveryLng)
      }),
    onSuccess: async () => {
      toast.success("Order created. You can follow it from the orders page.");
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["member", "orders"] }),
        queryClient.invalidateQueries({ queryKey: ["member", "browse"] })
      ]);
      navigate("/app/orders");
    },
    onError: (error: unknown) => {
      const axiosError = error as { response?: { status?: number; data?: { message?: string } } };
      const message = axiosError.response?.data?.message || "Could not create order";
      toast.error(message);

      if (axiosError.response?.status === 403 && message.includes("KYC")) {
        navigate("/app/kyc");
      }
    }
  });

  return (
    <div className="space-y-6">
      <section className="rounded-[28px] border border-slate-200 bg-white p-6 shadow-sm">
        <p className="text-sm font-semibold uppercase tracking-[0.24em] text-primary">
          Renter Workspace
        </p>
        <h2 className="mt-2 text-3xl font-bold text-slate-900">Browse available tools</h2>
        <p className="mt-3 max-w-3xl text-sm leading-6 text-slate-600">
          Discover approved listings, review pricing and owner ratings, and place bookings directly
          from your renter workspace.
        </p>

        {kycQuery.data?.requiredForRenting && kycQuery.data.latestStatus !== "APPROVED" && (
          <div className="mt-6 flex flex-col gap-4 rounded-[28px] border border-amber-200 bg-amber-50 p-5 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex gap-3">
              <div className="rounded-2xl bg-white p-3 text-amber-700">
                <ShieldAlert className="h-5 w-5" />
              </div>
              <div>
                <p className="text-sm font-semibold text-amber-900">
                  KYC approval is required before checkout
                </p>
                <p className="mt-1 text-sm text-amber-800">
                  Your current status is {formatStatusLabel(kycQuery.data.latestStatus)}. Submit or
                  review your documents before placing a new order.
                </p>
              </div>
            </div>

            <Link
              to="/app/kyc"
              className="inline-flex items-center justify-center rounded-2xl bg-amber-900 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-amber-950"
            >
              Manage KYC
            </Link>
          </div>
        )}

        <div className="mt-6 grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search tools"
            className="rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-primary"
          />
          <input
            value={city}
            onChange={(event) => setCity(event.target.value)}
            placeholder="Filter by city"
            className="rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-primary"
          />
          <select
            value={categoryId}
            onChange={(event) => setCategoryId(event.target.value)}
            className="rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-primary"
          >
            <option value="">All categories</option>
            {categoriesQuery.data?.map((category) => (
              <option key={category.id} value={category.id}>
                {category.name}
              </option>
            ))}
          </select>
          <select
            value={sort}
            onChange={(event) => setSort(event.target.value as "price_asc" | "price_desc" | "rating")}
            className="rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-primary"
          >
            <option value="rating">Top rated</option>
            <option value="price_asc">Price low to high</option>
            <option value="price_desc">Price high to low</option>
          </select>
        </div>
      </section>

      <div className="grid gap-6 xl:grid-cols-[420px_minmax(0,1fr)]">
        <section className="rounded-[28px] border border-slate-200 bg-white p-5 shadow-sm">
          <div className="space-y-4">
            {browseQuery.isPending ? (
              <>
                <div className="h-32 animate-pulse rounded-3xl bg-slate-100" />
                <div className="h-32 animate-pulse rounded-3xl bg-slate-100" />
              </>
            ) : (
              browseQuery.data?.items.map((tool) => (
                <button
                  key={tool.id}
                  type="button"
                  onClick={() => setSelectedToolId(tool.id)}
                  className={`w-full rounded-[28px] border p-4 text-left transition ${
                    selectedToolId === tool.id
                      ? "border-primary bg-blue-50"
                      : "border-slate-200 bg-slate-50 hover:border-slate-300"
                  }`}
                >
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <h3 className="text-lg font-semibold text-slate-900">{tool.name}</h3>
                      <p className="mt-1 text-sm text-slate-500">{tool.city}</p>
                    </div>
                    <span className="rounded-full bg-white px-3 py-1 text-xs font-semibold text-primary ring-1 ring-inset ring-blue-100">
                      {formatCurrency(tool.priceDaily)} / day
                    </span>
                  </div>

                  <div className="mt-4 flex flex-wrap gap-4 text-sm text-slate-600">
                    <span className="inline-flex items-center gap-1">
                      <Star className="h-4 w-4 fill-current text-amber-400" />
                      {tool.rating.toFixed(1)}
                    </span>
                    <span>{tool.category.name}</span>
                    <span>{tool.owner.name}</span>
                  </div>

                  <p className="mt-3 line-clamp-2 text-sm leading-6 text-slate-600">
                    {tool.description || "This tool is ready to book."}
                  </p>
                </button>
              ))
            )}

            {!browseQuery.isPending && !browseQuery.data?.items.length && (
              <div className="rounded-[28px] border border-dashed border-slate-300 bg-slate-50 p-6 text-sm text-slate-500">
                No tools matched your current search.
              </div>
            )}
          </div>
        </section>

        <section className="rounded-[28px] border border-slate-200 bg-white p-6 shadow-sm">
          {selectedToolQuery.isPending ? (
            <div className="space-y-4">
              <div className="h-10 animate-pulse rounded-2xl bg-slate-100" />
              <div className="h-72 animate-pulse rounded-3xl bg-slate-100" />
            </div>
          ) : selectedToolQuery.data ? (
            <>
              <div className="flex flex-col gap-3">
                <div className="flex flex-wrap items-center gap-3">
                  <h3 className="text-2xl font-bold text-slate-900">{selectedToolQuery.data.name}</h3>
                  <span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-primary">
                    {selectedToolQuery.data.category.name}
                  </span>
                </div>
                <p className="text-sm leading-6 text-slate-600">
                  {selectedToolQuery.data.description || "No description provided for this tool yet."}
                </p>
                <div className="flex flex-wrap gap-4 text-sm text-slate-600">
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="h-4 w-4" />
                    {selectedToolQuery.data.city}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Star className="h-4 w-4 fill-current text-amber-400" />
                    {selectedToolQuery.data.avgRating.toFixed(1)} owner rating
                  </span>
                  <span>{formatCurrency(selectedToolQuery.data.priceDaily)} / day</span>
                </div>
              </div>

              <div className="mt-6 grid gap-6 xl:grid-cols-2">
                <article className="rounded-3xl border border-slate-200 bg-slate-50 p-5">
                  <h4 className="text-lg font-semibold text-slate-900">Tool detail</h4>
                  <dl className="mt-4 space-y-3 text-sm text-slate-600">
                    <div>
                      <dt className="font-medium text-slate-500">Owner</dt>
                      <dd className="mt-1">{selectedToolQuery.data.owner.name}</dd>
                    </div>
                    <div>
                      <dt className="font-medium text-slate-500">Security deposit</dt>
                      <dd className="mt-1">{formatCurrency(selectedToolQuery.data.securityDeposit)}</dd>
                    </div>
                    <div>
                      <dt className="font-medium text-slate-500">Pickup address</dt>
                      <dd className="mt-1">{selectedToolQuery.data.addressText}</dd>
                    </div>
                    <div>
                      <dt className="font-medium text-slate-500">Availability blocks</dt>
                      <dd className="mt-2 space-y-2">
                        {selectedToolQuery.data.unavailableRanges.length > 0 ? (
                          selectedToolQuery.data.unavailableRanges.map((range) => (
                            <div key={`${range.startDate}-${range.endDate}`} className="rounded-2xl bg-white p-3">
                              <p>{formatDateTime(range.startDate)} to {formatDateTime(range.endDate)}</p>
                              <p className="mt-1 text-xs uppercase tracking-[0.18em] text-slate-400">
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

                <article className="rounded-3xl border border-slate-200 bg-slate-50 p-5">
                  <h4 className="text-lg font-semibold text-slate-900">Book this tool</h4>
                  <div className="mt-4 grid gap-4">
                    <label className="block">
                      <span className="text-sm font-medium text-slate-700">Start</span>
                      <input
                        type="datetime-local"
                        value={startDatetime}
                        onChange={(event) => setStartDatetime(event.target.value)}
                        className="mt-2 w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-primary"
                      />
                    </label>
                    <label className="block">
                      <span className="text-sm font-medium text-slate-700">End</span>
                      <input
                        type="datetime-local"
                        value={endDatetime}
                        onChange={(event) => setEndDatetime(event.target.value)}
                        className="mt-2 w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-primary"
                      />
                    </label>
                    <label className="block">
                      <span className="text-sm font-medium text-slate-700">Quantity</span>
                      <input
                        type="number"
                        min="1"
                        max="20"
                        value={quantity}
                        onChange={(event) => setQuantity(event.target.value)}
                        className="mt-2 w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-primary"
                      />
                    </label>
                    <label className="block">
                      <span className="text-sm font-medium text-slate-700">Delivery address</span>
                      <textarea
                        rows={3}
                        value={deliveryAddress}
                        onChange={(event) => setDeliveryAddress(event.target.value)}
                        className="mt-2 w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-primary"
                      />
                    </label>
                    <div className="grid gap-4 md:grid-cols-2">
                      <label className="block">
                        <span className="text-sm font-medium text-slate-700">Delivery latitude</span>
                        <input
                          type="number"
                          step="0.000001"
                          value={deliveryLat}
                          onChange={(event) => setDeliveryLat(event.target.value)}
                          className="mt-2 w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-primary"
                        />
                      </label>
                      <label className="block">
                        <span className="text-sm font-medium text-slate-700">Delivery longitude</span>
                        <input
                          type="number"
                          step="0.000001"
                          value={deliveryLng}
                          onChange={(event) => setDeliveryLng(event.target.value)}
                          className="mt-2 w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-primary"
                        />
                      </label>
                    </div>
                    <button
                      type="button"
                      disabled={
                        createOrderMutation.isPending ||
                        !selectedToolId ||
                        !deliveryAddress.trim() ||
                        !deliveryLat ||
                        !deliveryLng ||
                        !startDatetime ||
                        !endDatetime
                      }
                      onClick={() => createOrderMutation.mutate()}
                      className="inline-flex items-center justify-center gap-2 rounded-2xl bg-primary px-4 py-3 text-sm font-medium text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      {createOrderMutation.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
                      Create order
                    </button>
                  </div>
                </article>
              </div>
            </>
          ) : (
            <div className="rounded-[28px] border border-dashed border-slate-300 bg-slate-50 p-8 text-sm text-slate-500">
              Select a listing to see its booking form and details.
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
