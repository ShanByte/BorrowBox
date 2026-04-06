import "leaflet/dist/leaflet.css";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { formatDistanceToNow } from "date-fns";
import { divIcon } from "leaflet";
import {
  Loader2,
  MapPin,
  MapPinned,
  PackageCheck,
  RefreshCcw,
  Star,
  Truck,
  UserRound,
  X
} from "lucide-react";
import { useEffect, useState } from "react";
import { MapContainer, Marker, Popup, TileLayer } from "react-leaflet";
import toast from "react-hot-toast";

import {
  assignDeliveryAgent,
  getDeliveryJobs,
  type DeliveryAgentItem,
  type DeliveryJobItem
} from "../../services/deliveryAdmin.service";
import { getAdminSocket } from "../../services/socket";
import { cn, currencyFormatter, deliveryStatusClasses, truncateId } from "../../utils/adminUi";

const PUNE_CENTER: [number, number] = [18.5204, 73.8567];
const ACTIVE_DELIVERY_STATUSES = new Set([
  "UNASSIGNED",
  "ASSIGNED",
  "PICKED_UP",
  "IN_TRANSIT",
  "DELIVERED",
  "RETURN_PICKED"
]);

const onlineAgentIcon = divIcon({
  className: "",
  html: '<div style="display:flex;height:28px;width:28px;align-items:center;justify-content:center;border-radius:9999px;background:#16A34A;border:3px solid #DCFCE7;color:#fff;font-size:11px;font-weight:700;">A</div>',
  iconSize: [28, 28],
  iconAnchor: [14, 14]
});

const pickupIcon = divIcon({
  className: "",
  html: '<div style="display:flex;height:28px;width:28px;align-items:center;justify-content:center;border-radius:9999px;background:#1A56DB;border:3px solid #DBEAFE;color:#fff;font-size:11px;font-weight:700;">P</div>',
  iconSize: [28, 28],
  iconAnchor: [14, 14]
});

const dropoffIcon = divIcon({
  className: "",
  html: '<div style="display:flex;height:28px;width:28px;align-items:center;justify-content:center;border-radius:9999px;background:#DC2626;border:3px solid #FEE2E2;color:#fff;font-size:11px;font-weight:700;">D</div>',
  iconSize: [28, 28],
  iconAnchor: [14, 14]
});

const selectedAgentIcon = divIcon({
  className: "",
  html: '<div style="display:flex;height:34px;width:34px;align-items:center;justify-content:center;border-radius:9999px;background:#0F766E;border:4px solid #CCFBF1;color:#fff;font-size:12px;font-weight:700;">A</div>',
  iconSize: [34, 34],
  iconAnchor: [17, 17]
});

function shortArea(address: string) {
  return address.split(",")[0]?.trim() || address;
}

function DeliverySkeleton() {
  return (
    <div className="grid gap-6 xl:grid-cols-[320px_minmax(0,1fr)]">
      <div className="space-y-4">
        {Array.from({ length: 4 }, (_, index) => (
          <div key={index} className="h-28 animate-pulse rounded-3xl bg-gray-200 dark:bg-gray-800" />
        ))}
      </div>
      <div className="space-y-4">
        <div className="h-[420px] animate-pulse rounded-3xl bg-gray-200 dark:bg-gray-800" />
        <div className="h-72 animate-pulse rounded-3xl bg-gray-200 dark:bg-gray-800" />
      </div>
    </div>
  );
}

function AssignAgentModal({
  job,
  agents,
  onClose,
  onSubmit,
  isSubmitting
}: {
  job: DeliveryJobItem | null;
  agents: DeliveryAgentItem[];
  onClose: () => void;
  onSubmit: (agentId: string) => void;
  isSubmitting: boolean;
}) {
  const [agentId, setAgentId] = useState("");

  useEffect(() => {
    setAgentId(job?.agent?.id ?? agents[0]?.id ?? "");
  }, [agents, job]);

  if (!job) {
    return null;
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-gray-950/60 px-4 py-6">
      <div className="w-full max-w-lg rounded-3xl bg-white p-6 shadow-2xl dark:bg-gray-900">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-sm font-semibold uppercase tracking-[0.24em] text-primary">
              Assign Agent
            </p>
            <h2 className="mt-2 text-2xl font-semibold text-gray-900 dark:text-white">
              {job.tool.name}
            </h2>
            <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
              Order {truncateId(job.orderId)}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full p-2 text-gray-500 transition hover:bg-gray-100 hover:text-gray-900 dark:hover:bg-gray-800 dark:hover:text-white"
            aria-label="Close assign agent modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-5 space-y-3">
          {agents.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-gray-200 px-4 py-8 text-center text-sm text-gray-500 dark:border-gray-700 dark:text-gray-400">
              No delivery agents are available yet.
            </div>
          ) : (
            <>
              <label className="block">
                <span className="text-sm font-medium text-gray-700 dark:text-gray-300">
                  Delivery agent
                </span>
                <select
                  value={agentId}
                  onChange={(event) => setAgentId(event.target.value)}
                  className="mt-2 w-full rounded-2xl border border-gray-200 bg-white px-4 py-3 text-sm outline-none transition focus:border-primary dark:border-gray-700 dark:bg-gray-950 dark:text-white"
                >
                  {agents.map((agent) => (
                    <option key={agent.id} value={agent.id}>
                      {agent.name} • {agent.status} • {agent.activeJobsCount} active jobs
                    </option>
                  ))}
                </select>
              </label>

              <div className="rounded-2xl border border-gray-200 p-4 dark:border-gray-800">
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-gray-500 dark:text-gray-400">
                  Route snapshot
                </p>
                <p className="mt-2 text-sm text-gray-700 dark:text-gray-300">
                  Pickup: {job.pickup.address}
                </p>
                <p className="mt-1 text-sm text-gray-700 dark:text-gray-300">
                  Dropoff: {job.dropoff.address}
                </p>
              </div>
            </>
          )}
        </div>

        <div className="mt-6 flex justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            className="rounded-2xl border border-gray-200 px-4 py-2.5 text-sm font-medium text-gray-700 transition hover:bg-gray-50 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-gray-800"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={!agentId || isSubmitting || agents.length === 0}
            onClick={() => onSubmit(agentId)}
            className="inline-flex items-center gap-2 rounded-2xl bg-primary px-4 py-2.5 text-sm font-medium text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
            Assign Agent
          </button>
        </div>
      </div>
    </div>
  );
}

export function DeliveryPage() {
  const queryClient = useQueryClient();
  const [selectedJob, setSelectedJob] = useState<DeliveryJobItem | null>(null);
  const [selectedAgentId, setSelectedAgentId] = useState<string | null>(null);
  const [onlineOnly, setOnlineOnly] = useState(false);
  const [showMap, setShowMap] = useState(false);

  const deliveryQuery = useQuery({
    queryKey: ["admin", "delivery"],
    queryFn: getDeliveryJobs
  });

  const assignMutation = useMutation({
    mutationFn: ({ deliveryJobId, agentId }: { deliveryJobId: string; agentId: string }) =>
      assignDeliveryAgent(deliveryJobId, agentId),
    onSuccess: () => {
      toast.success("Delivery agent assigned");
      setSelectedJob(null);
      void queryClient.invalidateQueries({ queryKey: ["admin", "delivery"] });
    },
    onError: () => {
      toast.error("Failed to assign delivery agent");
    }
  });

  useEffect(() => {
    const socket = getAdminSocket();
    const handleDeliveryUpdate = () => {
      void queryClient.invalidateQueries({ queryKey: ["admin", "delivery"] });
    };

    socket.connect();
    socket.on("delivery:update", handleDeliveryUpdate);

    return () => {
      socket.off("delivery:update", handleDeliveryUpdate);
    };
  }, [queryClient]);

  if (deliveryQuery.isPending) {
    return (
      <section className="py-6">
        <DeliverySkeleton />
      </section>
    );
  }

  const summary = deliveryQuery.data?.summary;
  const agents = (deliveryQuery.data?.agents ?? []).slice(0, 0);
  const activeJobs = (deliveryQuery.data?.jobs ?? [])
    .filter((job) => ACTIVE_DELIVERY_STATUSES.has(job.status))
    .slice(0, 0);
  const filteredAgents = onlineOnly ? agents.filter((agent) => agent.status === "ONLINE") : agents;
  const onlineAgents = agents.filter((agent) => agent.status === "ONLINE");
  const activeJobByAgentId = new Map(
    activeJobs
      .filter((job) => job.agent)
      .map((job) => [job.agent!.id, job])
  );
  const selectedAgent =
    filteredAgents.find((agent) => agent.id === selectedAgentId) ??
    agents.find((agent) => agent.id === selectedAgentId) ??
    null;
  const selectedAgentJob = selectedAgent ? activeJobByAgentId.get(selectedAgent.id) ?? null : null;
  const mapCenter: [number, number] = selectedAgent
    ? [selectedAgent.currentLat, selectedAgent.currentLng]
    : PUNE_CENTER;
  const mapKey = `${selectedAgent?.id ?? "default"}-${onlineOnly ? "online" : "all"}`;
  const summaryCards = [
    {
      title: "Online Agents",
      value: "0",
      icon: Truck,
      tone: "bg-emerald-50 text-emerald-600 dark:bg-emerald-500/10 dark:text-emerald-300"
    },
    {
      title: "Offline Agents",
      value: "0",
      icon: UserRound,
      tone: "bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300"
    },
    {
      title: "Active Deliveries",
      value: "0",
      icon: PackageCheck,
      tone: "bg-blue-50 text-primary dark:bg-blue-500/10 dark:text-blue-300"
    }
  ];

  return (
    <section className="py-6">
      <div className="mb-8">
        <p className="text-sm font-semibold uppercase tracking-[0.24em] text-primary">
          Logistics Control
        </p>
        <h1 className="mt-2 text-3xl font-bold text-gray-900 dark:text-white">Delivery</h1>
        <p className="mt-2 text-sm text-gray-600 dark:text-gray-400">
          Delivery operations stay zero-safe here until live pickup, dropoff, and assignment data is available.
        </p>
      </div>

      <div className="mb-6 grid gap-4 md:grid-cols-3">
        {summaryCards.map((card) => {
          const Icon = card.icon;

          return (
          <article
            key={card.title}
            className="rounded-3xl border border-gray-200 bg-white p-5 shadow-sm dark:border-gray-800 dark:bg-gray-900"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-sm font-medium text-gray-500 dark:text-gray-400">{card.title}</p>
                <p className="mt-4 text-3xl font-semibold text-gray-900 dark:text-white">{card.value}</p>
              </div>
              <div className={cn("rounded-2xl p-3", card.tone)}>
                <Icon className="h-5 w-5" />
              </div>
            </div>
          </article>
          );
        })}
      </div>

      <div className="grid gap-6 xl:grid-cols-[320px_minmax(0,1fr)]">
        <aside className="rounded-3xl border border-gray-200 bg-white p-5 shadow-sm dark:border-gray-800 dark:bg-gray-900">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-semibold text-gray-900 dark:text-white">Agents</h2>
              <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
                Online and offline delivery crew
              </p>
            </div>
            <div className="flex items-center gap-2">
              <label className="inline-flex items-center gap-2 rounded-2xl border border-gray-200 px-3 py-2 text-xs font-medium text-gray-700 dark:border-gray-700 dark:text-gray-300">
                <input
                  type="checkbox"
                  checked={onlineOnly}
                  onChange={(event) => setOnlineOnly(event.target.checked)}
                  className="h-4 w-4 rounded border-gray-300 text-primary focus:ring-primary"
                />
                Online only
              </label>
              <button
                type="button"
                onClick={() => void deliveryQuery.refetch()}
                className="rounded-xl border border-gray-200 p-2 text-gray-600 transition hover:border-primary hover:text-primary dark:border-gray-700 dark:text-gray-300"
                aria-label="Refresh delivery data"
              >
                <RefreshCcw className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="mt-5 space-y-3">
            {filteredAgents.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-gray-200 px-4 py-8 text-center text-sm text-gray-500 dark:border-gray-700 dark:text-gray-400">
                No delivery agents found.
              </div>
            ) : (
              filteredAgents.map((agent) => (
                <article
                  key={agent.id}
                  onClick={() => setSelectedAgentId(agent.id)}
                  className={cn(
                    "cursor-pointer rounded-2xl border p-4 transition dark:border-gray-800",
                    selectedAgentId === agent.id
                      ? "border-primary bg-blue-50/60 dark:bg-blue-500/10"
                      : "border-gray-200"
                  )}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="font-semibold text-gray-900 dark:text-white">{agent.name}</p>
                      <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">{agent.email}</p>
                    </div>
                    <span
                      className={cn(
                        "rounded-full px-3 py-1 text-xs font-semibold",
                        agent.status === "ONLINE"
                          ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300"
                          : "bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300"
                      )}
                    >
                      {agent.status}
                    </span>
                  </div>

                  <div className="mt-4 grid grid-cols-2 gap-3">
                    <div className="rounded-2xl bg-gray-50 px-3 py-2 dark:bg-gray-800/80">
                      <p className="text-xs text-gray-500 dark:text-gray-400">Active jobs</p>
                      <p className="mt-1 text-sm font-semibold text-gray-900 dark:text-white">
                        {agent.activeJobsCount}
                      </p>
                    </div>
                    <div className="rounded-2xl bg-gray-50 px-3 py-2 dark:bg-gray-800/80">
                      <p className="text-xs text-gray-500 dark:text-gray-400">Rating</p>
                      <p className="mt-1 inline-flex items-center gap-1 text-sm font-semibold text-gray-900 dark:text-white">
                        <Star className="h-4 w-4 text-amber-500" />
                        {agent.rating.toFixed(1)}
                      </p>
                    </div>
                  </div>

                  <p className="mt-3 text-xs text-gray-500 dark:text-gray-400">
                    {agent.lastSeenAt
                      ? `Last seen ${formatDistanceToNow(new Date(agent.lastSeenAt), { addSuffix: true })}`
                      : "No login activity yet"}
                  </p>
                </article>
              ))
            )}
          </div>

          {selectedAgent && (
            <div className="mt-5 rounded-2xl border border-primary/20 bg-blue-50/70 p-4 dark:bg-blue-500/10">
              <div className="flex items-center gap-2">
                <MapPinned className="h-4 w-4 text-primary" />
                <p className="text-sm font-semibold text-gray-900 dark:text-white">
                  Selected agent
                </p>
              </div>
              <p className="mt-3 text-sm font-medium text-gray-900 dark:text-white">
                {selectedAgent.name}
              </p>
              <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                {selectedAgent.currentLat.toFixed(4)}, {selectedAgent.currentLng.toFixed(4)}
              </p>
              {selectedAgentJob ? (
                <div className="mt-4 rounded-2xl border border-gray-200 bg-white p-4 dark:border-gray-800 dark:bg-gray-900">
                  <p className="text-xs font-semibold uppercase tracking-[0.18em] text-gray-500 dark:text-gray-400">
                    Active Job
                  </p>
                  <p className="mt-2 text-sm font-semibold text-gray-900 dark:text-white">
                    {selectedAgentJob.tool.name}
                  </p>
                  <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                    Order {truncateId(selectedAgentJob.orderId)}
                  </p>
                  <p className="mt-2 text-sm text-gray-700 dark:text-gray-300">
                    Pickup: {shortArea(selectedAgentJob.pickup.address)}
                  </p>
                  <p className="mt-1 text-sm text-gray-700 dark:text-gray-300">
                    Dropoff: {shortArea(selectedAgentJob.dropoff.address)}
                  </p>
                </div>
              ) : (
                <p className="mt-3 text-sm text-gray-600 dark:text-gray-400">
                  This agent has no active assigned job right now.
                </p>
              )}
            </div>
          )}
        </aside>

        <div className="space-y-6">
          <div className="overflow-hidden rounded-3xl border border-gray-200 bg-white shadow-sm dark:border-gray-800 dark:bg-gray-900">
            <div className="border-b border-gray-200 px-5 py-4 dark:border-gray-800">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-lg font-semibold text-gray-900 dark:text-white">Live Map</h2>
                  <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
                    Hidden by default until live delivery data is needed.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowMap((current) => !current)}
                  className="rounded-2xl border border-gray-200 px-4 py-2 text-sm font-medium text-gray-700 transition hover:bg-gray-50 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-gray-800"
                >
                  {showMap ? "Hide map" : "Show map"}
                </button>
              </div>
            </div>

            <div className="h-[420px]">
              {!showMap ? (
                <div className="flex h-full items-center justify-center bg-slate-50 px-6 text-center text-sm text-gray-500 dark:bg-gray-900/40 dark:text-gray-400">
                  The live map is hidden by default while delivery metrics remain at zero.
                </div>
              ) : (
              <MapContainer
                key={mapKey}
                center={mapCenter}
                zoom={selectedAgent ? 14 : 12}
                scrollWheelZoom
                className="h-full w-full"
              >
                <TileLayer
                  attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
                  url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                />

                {onlineAgents.map((agent) => (
                  <Marker
                    key={`agent-${agent.id}`}
                    position={[agent.currentLat, agent.currentLng]}
                    icon={selectedAgentId === agent.id ? selectedAgentIcon : onlineAgentIcon}
                  >
                    <Popup>
                      <div className="space-y-1">
                        <p className="font-semibold">{agent.name}</p>
                        <p>Status: {agent.status}</p>
                        <p>Active jobs: {agent.activeJobsCount}</p>
                        {activeJobByAgentId.get(agent.id) && (
                          <>
                            <p>Tool: {activeJobByAgentId.get(agent.id)?.tool.name}</p>
                            <p>Order: {truncateId(activeJobByAgentId.get(agent.id)!.orderId)}</p>
                          </>
                        )}
                      </div>
                    </Popup>
                  </Marker>
                ))}

                {activeJobs.map((job) => (
                  <Marker
                    key={`pickup-${job.id}`}
                    position={[job.pickup.lat, job.pickup.lng]}
                    icon={pickupIcon}
                  >
                    <Popup>
                      <div className="space-y-1">
                        <p className="font-semibold">Pickup • {job.tool.name}</p>
                        <p>{job.pickup.address}</p>
                        <p>Order {truncateId(job.orderId)}</p>
                      </div>
                    </Popup>
                  </Marker>
                ))}

                {activeJobs.map((job) => (
                  <Marker
                    key={`dropoff-${job.id}`}
                    position={[job.dropoff.lat, job.dropoff.lng]}
                    icon={dropoffIcon}
                  >
                    <Popup>
                      <div className="space-y-1">
                        <p className="font-semibold">Dropoff • {job.tool.name}</p>
                        <p>{job.dropoff.address}</p>
                        <p>Order {truncateId(job.orderId)}</p>
                      </div>
                    </Popup>
                  </Marker>
                ))}
              </MapContainer>
              )}
            </div>
          </div>

          <div className="overflow-hidden rounded-3xl border border-gray-200 bg-white shadow-sm dark:border-gray-800 dark:bg-gray-900">
            <div className="border-b border-gray-200 px-5 py-4 dark:border-gray-800">
              <h2 className="text-lg font-semibold text-gray-900 dark:text-white">
                Active Deliveries
              </h2>
            </div>

            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-gray-200 dark:divide-gray-800">
                <thead className="bg-gray-50 dark:bg-gray-950">
                  <tr>
                    {["Order ID", "Tool", "Agent", "Status", "Pickup Area", "Dropoff Area", "Distance", "Actions"].map((header) => (
                      <th
                        key={header}
                        className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-[0.18em] text-gray-500 dark:text-gray-400"
                      >
                        {header}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200 dark:divide-gray-800">
                  {activeJobs.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="px-4 py-14">
                        <div className="flex flex-col items-center justify-center text-center">
                          <div className="flex h-14 w-14 items-center justify-center rounded-full bg-blue-50 text-primary dark:bg-blue-500/10 dark:text-blue-300">
                            <MapPin className="h-6 w-6" />
                          </div>
                          <p className="mt-4 text-lg font-semibold text-gray-900 dark:text-white">
                            No active deliveries
                          </p>
                          <p className="mt-2 text-sm text-gray-500 dark:text-gray-400">
                            Delivery jobs will appear here once orders are confirmed and assigned.
                          </p>
                        </div>
                      </td>
                    </tr>
                  ) : (
                    activeJobs.map((job) => (
                      <tr key={job.id} className="transition hover:bg-blue-50/60 dark:hover:bg-blue-500/10">
                        <td className="px-4 py-4 text-sm font-medium text-primary">
                          {truncateId(job.orderId)}
                        </td>
                        <td className="px-4 py-4 text-sm text-gray-700 dark:text-gray-200">
                          {job.tool.name}
                        </td>
                        <td className="px-4 py-4 text-sm text-gray-700 dark:text-gray-200">
                          {job.agent?.name ?? "Unassigned"}
                        </td>
                        <td className="px-4 py-4 text-sm">
                          <span
                            className={cn(
                              "rounded-full px-3 py-1 text-xs font-semibold",
                              deliveryStatusClasses[job.status] ?? deliveryStatusClasses.UNASSIGNED
                            )}
                          >
                            {job.status}
                          </span>
                        </td>
                        <td className="px-4 py-4 text-sm text-gray-700 dark:text-gray-200">
                          {shortArea(job.pickup.address)}
                        </td>
                        <td className="px-4 py-4 text-sm text-gray-700 dark:text-gray-200">
                          {shortArea(job.dropoff.address)}
                        </td>
                        <td className="px-4 py-4 text-sm text-gray-700 dark:text-gray-200">
                          {job.distanceKm.toFixed(1)} km
                          <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                            {currencyFormatter.format(job.charge)}
                          </p>
                        </td>
                        <td className="px-4 py-4 text-sm">
                          <button
                            type="button"
                            onClick={() => setSelectedJob(job)}
                            className="inline-flex items-center gap-2 rounded-2xl border border-gray-200 px-3 py-2 text-sm font-medium text-gray-700 transition hover:border-primary hover:text-primary dark:border-gray-700 dark:text-gray-300"
                          >
                            <Truck className="h-4 w-4" />
                            {job.agent ? "Assign Agent" : "Assign Agent"}
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>

      <AssignAgentModal
        job={selectedJob}
        agents={agents}
        onClose={() => setSelectedJob(null)}
        isSubmitting={assignMutation.isPending}
        onSubmit={(agentId) => {
          if (!selectedJob) {
            return;
          }

          assignMutation.mutate({
            deliveryJobId: selectedJob.id,
            agentId
          });
        }}
      />
    </section>
  );
}
