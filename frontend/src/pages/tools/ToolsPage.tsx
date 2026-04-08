import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { format } from "date-fns";
import {
  AlertTriangle,
  Check,
  Eye,
  Loader2,
  Pencil,
  Search,
  ShieldCheck,
  Video,
  X
} from "lucide-react";
import { useEffect, useState } from "react";
import toast from "react-hot-toast";

import { ToolImage } from "../../components/media/ToolImage";
import {
  approveTool,
  getAdminToolById,
  getAdminTools,
  getToolCategories,
  rejectTool,
  type AdminToolDetail,
  type AdminToolListItem
} from "../../services/toolAdmin.service";
import { approvalStatusClasses, cn, currencyFormatter } from "../../utils/adminUi";
import { resolveMediaUrl } from "../../utils/mediaUrl";
import { EditToolModal } from "./EditToolModal";

const TOOL_TABS = [
  { key: "PENDING", label: "Pending" },
  { key: "APPROVED", label: "Approved" },
  { key: "REJECTED", label: "Rejected" }
] as const;

const TOOL_REJECTION_OPTIONS = [
  {
    value: "WRONG_CATEGORY",
    label: "Wrong category",
    message: "Wrong category selected. Please move this listing to the correct tool category."
  },
  {
    value: "PROHIBITED_ITEM",
    label: "Prohibited item",
    message: "This item is not allowed on BorrowBox under the current marketplace rules."
  },
  {
    value: "POOR_QUALITY_IMAGES",
    label: "Poor quality images",
    message: "Poor quality images. Please upload clearer images that show the tool properly."
  },
  {
    value: "MISSING_INFO",
    label: "Missing info",
    message: "Missing information. Please complete the listing details before resubmitting."
  },
  { value: "OTHER", label: "Other", message: "" }
] as const;

type ToolTabKey = (typeof TOOL_TABS)[number]["key"];
type ToolRejectReasonValue = (typeof TOOL_REJECTION_OPTIONS)[number]["value"];

function buildToolRejectReason(reason: ToolRejectReasonValue, otherReason: string) {
  const selected = TOOL_REJECTION_OPTIONS.find((option) => option.value === reason);
  if (!selected) {
    return "";
  }

  if (reason === "OTHER") {
    return otherReason.trim();
  }

  return selected.message;
}

function ToolDetailModal({
  toolId,
  onClose
}: {
  toolId: string | null;
  onClose: () => void;
}) {
  const [imageIndex, setImageIndex] = useState(0);
  const toolQuery = useQuery({
    queryKey: ["admin", "tools", "detail", toolId],
    queryFn: () => getAdminToolById(toolId!),
    enabled: Boolean(toolId)
  });

  useEffect(() => {
    setImageIndex(0);
  }, [toolId]);

  if (!toolId) {
    return null;
  }

  const tool = toolQuery.data;
  const activeImage = tool?.images[imageIndex] ?? null;

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-[#0d1b2a]/70 px-4 py-6">
      <div className="relative max-h-[90vh] w-full max-w-5xl overflow-y-auto rounded-[30px] bg-white p-6 shadow-[0_28px_80px_-28px_rgba(15,42,71,0.55)]">
        <button
          type="button"
          onClick={onClose}
          className="absolute right-4 top-4 rounded-full p-2 text-[#6b7a90] transition hover:bg-slate-100 hover:text-[#0d1b2a]"
          aria-label="Close tool detail modal"
        >
          <X className="h-5 w-5" />
        </button>

        {toolQuery.isPending ? (
          <div className="space-y-4">
            <div className="h-8 w-64 animate-pulse rounded bg-slate-200" />
            <div className="h-80 animate-pulse rounded-[26px] bg-slate-100" />
          </div>
        ) : tool ? (
          <ToolDetailContent tool={tool} activeImage={activeImage} imageIndex={imageIndex} onSelectImage={setImageIndex} />
        ) : null}
      </div>
    </div>
  );
}

function ToolDetailContent({
  tool,
  activeImage,
  imageIndex,
  onSelectImage
}: {
  tool: AdminToolDetail;
  activeImage: AdminToolDetail["images"][number] | null;
  imageIndex: number;
  onSelectImage: (value: number) => void;
}) {
  const videoUrl = resolveMediaUrl(tool.videoUrl);

  return (
    <>
      <div className="mb-6">
        <p className="text-xs font-semibold uppercase tracking-[0.26em] text-[#00c897]">Tool inspection</p>
        <h2 className="mt-2 text-3xl font-extrabold tracking-tight text-[#0d1b2a]">{tool.name}</h2>
      </div>

      <div className="grid gap-6 xl:grid-cols-[1.15fr_minmax(0,1fr)]">
        <div>
          {videoUrl ? (
            <div className="mb-4 overflow-hidden rounded-[24px] border border-slate-200 bg-slate-950">
              <video src={videoUrl} controls preload="metadata" className="aspect-video w-full object-cover" />
            </div>
          ) : null}

          <div className="overflow-hidden rounded-[24px] bg-slate-100">
            <ToolImage
              src={activeImage?.url}
              alt={tool.name}
              categoryName={tool.category.name}
              containerClassName="h-80 w-full"
            />
          </div>

          {tool.images.length > 1 ? (
            <div className="mt-3 flex gap-3 overflow-x-auto">
              {tool.images.map((image, index) => (
                <button
                  key={image.id}
                  type="button"
                  onClick={() => onSelectImage(index)}
                  className={cn(
                    "overflow-hidden rounded-2xl border-2 transition",
                    index === imageIndex ? "border-[#00c897]" : "border-transparent hover:border-slate-300"
                  )}
                >
                  <ToolImage
                    src={image.url}
                    alt={`${tool.name} ${index + 1}`}
                    categoryName={tool.category.name}
                    containerClassName="h-16 w-20"
                    iconClassName="h-4 w-4"
                  />
                </button>
              ))}
            </div>
          ) : null}
        </div>

        <div className="space-y-4">
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-1">
            {[
              ["Owner", tool.owner.name],
              ["Category", tool.category.name],
              ["City", tool.city],
              ["Starting Price", currencyFormatter.format(tool.pricing.startingPrice)],
              ["Deposit", currencyFormatter.format(tool.securityDeposit)],
              ["Status", tool.approvalStatus]
            ].map(([label, value]) => (
              <div key={label} className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-4">
                <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#6b7a90]">{label}</p>
                <p className="mt-2 text-sm font-semibold text-[#0d1b2a]">{value}</p>
              </div>
            ))}
          </div>

          {tool.rejectionReason ? (
            <div className="rounded-2xl border border-red-200 bg-red-50 px-4 py-4 text-sm text-red-900">
              <p className="font-semibold">Latest rejection reason</p>
              <p className="mt-2 leading-6">{tool.rejectionReason}</p>
            </div>
          ) : null}

          <div className="rounded-2xl border border-slate-200 px-4 py-4">
            <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#6b7a90]">Description</p>
            <p className="mt-2 text-sm leading-6 text-[#0d1b2a]">
              {tool.description ?? "No description available."}
            </p>
          </div>
        </div>
      </div>

      <div className="mt-6 rounded-2xl border border-slate-200 px-4 py-4">
        <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#6b7a90]">Recent booking history</p>
        <div className="mt-4 space-y-3">
          {tool.bookingHistory.length === 0 ? (
            <p className="text-sm text-[#6b7a90]">No bookings recorded yet.</p>
          ) : (
            tool.bookingHistory.map((booking) => (
              <div key={booking.id} className="rounded-2xl bg-[#f7f9fc] px-4 py-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-semibold text-[#0d1b2a]">{booking.renter.name}</p>
                    <p className="mt-1 text-xs text-[#6b7a90]">
                      {format(new Date(booking.startDatetime), "dd MMM")} to{" "}
                      {format(new Date(booking.endDatetime), "dd MMM yyyy")}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-semibold text-[#0d1b2a]">
                      {currencyFormatter.format(booking.totalAmount)}
                    </p>
                    <p className="mt-1 text-xs text-[#6b7a90]">{booking.status}</p>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </>
  );
}

function ApproveModal({
  tool,
  onClose,
  onApprove,
  isSubmitting
}: {
  tool: AdminToolListItem | null;
  onClose: () => void;
  onApprove: () => void;
  isSubmitting: boolean;
}) {
  if (!tool) {
    return null;
  }

  return (
    <div className="fixed inset-0 z-[65] flex items-center justify-center bg-[#0d1b2a]/60 px-4 py-6">
      <div className="w-full max-w-lg rounded-[28px] bg-white p-6 shadow-[0_30px_80px_-32px_rgba(15,42,71,0.5)]">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.26em] text-[#38a169]">Approve listing</p>
            <h2 className="mt-2 text-2xl font-extrabold tracking-tight text-[#0d1b2a]">
              Approve {tool.name} by {tool.owner.name}?
            </h2>
          </div>
          <button type="button" onClick={onClose} className="rounded-full p-2 text-[#6b7a90] transition hover:bg-slate-100">
            <X className="h-5 w-5" />
          </button>
        </div>

        <p className="mt-4 text-sm leading-6 text-[#6b7a90]">
          This will move the listing out of the pending queue and publish it live on the marketplace.
        </p>

        <div className="mt-6 flex justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            className="rounded-2xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-[#0f2a47] transition hover:bg-slate-50"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onApprove}
            disabled={isSubmitting}
            className="inline-flex items-center gap-2 rounded-2xl bg-[#38a169] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isSubmitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
            Confirm approval
          </button>
        </div>
      </div>
    </div>
  );
}

function RejectModal({
  tool,
  onClose,
  onSubmit,
  isSubmitting
}: {
  tool: AdminToolListItem | null;
  onClose: () => void;
  onSubmit: (reason: string) => void;
  isSubmitting: boolean;
}) {
  const [reason, setReason] = useState<ToolRejectReasonValue>("WRONG_CATEGORY");
  const [otherReason, setOtherReason] = useState("");

  useEffect(() => {
    setReason("WRONG_CATEGORY");
    setOtherReason("");
  }, [tool]);

  if (!tool) {
    return null;
  }

  const finalReason = buildToolRejectReason(reason, otherReason);
  const canSubmit = finalReason.trim().length >= 10 && !isSubmitting;

  return (
    <div className="fixed inset-0 z-[65] flex items-center justify-center bg-[#0d1b2a]/60 px-4 py-6">
      <div className="w-full max-w-xl rounded-[28px] bg-white p-6 shadow-[0_30px_80px_-32px_rgba(15,42,71,0.5)]">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.26em] text-[#e53e3e]">Reject listing</p>
            <h2 className="mt-2 text-2xl font-extrabold tracking-tight text-[#0d1b2a]">{tool.name}</h2>
          </div>
          <button type="button" onClick={onClose} className="rounded-full p-2 text-[#6b7a90] transition hover:bg-slate-100">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-6 space-y-4">
          <label className="block">
            <span className="text-sm font-semibold text-[#0d1b2a]">Reason</span>
            <select
              value={reason}
              onChange={(event) => setReason(event.target.value as ToolRejectReasonValue)}
              className="mt-2 w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm text-[#0d1b2a] outline-none transition focus:border-[#00c897] focus:ring-4 focus:ring-[#00c897]/15"
            >
              {TOOL_REJECTION_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>

          {reason === "OTHER" ? (
            <textarea
              value={otherReason}
              onChange={(event) => setOtherReason(event.target.value)}
              rows={4}
              placeholder="Explain why this listing is being rejected."
              className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm text-[#0d1b2a] outline-none transition focus:border-[#00c897] focus:ring-4 focus:ring-[#00c897]/15"
            />
          ) : (
            <div className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-900">
              {finalReason}
            </div>
          )}
        </div>

        <div className="mt-6 flex justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            className="rounded-2xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-[#0f2a47] transition hover:bg-slate-50"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={!canSubmit}
            onClick={() => onSubmit(finalReason)}
            className="inline-flex items-center gap-2 rounded-2xl bg-[#e53e3e] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-red-600 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isSubmitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <AlertTriangle className="h-4 w-4" />}
            Reject tool
          </button>
        </div>
      </div>
    </div>
  );
}

function ToolCard({
  tool,
  activeTab,
  isAnimating,
  animationType,
  onInspect,
  onEdit,
  onApprove,
  onReject,
  isBusy
}: {
  tool: AdminToolListItem;
  activeTab: ToolTabKey;
  isAnimating: boolean;
  animationType: "approve" | "reject" | null;
  onInspect: () => void;
  onEdit: () => void;
  onApprove: () => void;
  onReject: () => void;
  isBusy: boolean;
}) {
  return (
    <article
      className={cn(
        "overflow-hidden rounded-[28px] border border-slate-200 bg-white shadow-[0_4px_24px_rgba(0,0,0,0.08),0_1px_4px_rgba(0,0,0,0.04)] transition-all duration-300 ease-out",
        activeTab === "PENDING" ? "border-l-4 border-l-[#00c897]" : "",
        isAnimating && animationType === "approve" ? "scale-[0.97] opacity-0" : "",
        isAnimating && animationType === "reject" ? "border-red-300 bg-red-50 opacity-0 scale-[0.96]" : ""
      )}
    >
      <div className="relative">
        <ToolImage
          src={tool.primaryImage}
          alt={tool.name}
          categoryName={tool.category.name}
          containerClassName="aspect-[16/9] w-full"
        />
        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#0d1b2a]/75 via-[#0d1b2a]/35 to-transparent px-5 py-4">
          <div className="flex items-center justify-between gap-3">
            <span className="rounded-full bg-white px-3 py-1 text-xs font-bold uppercase tracking-[0.14em] text-[#0f2a47]">
              From {currencyFormatter.format(tool.pricing.startingPrice)}
            </span>
            <span
              className={cn(
                "rounded-full px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.18em]",
                approvalStatusClasses[tool.approvalStatus]
              )}
            >
              {tool.approvalStatus}
            </span>
          </div>
          <div className="mt-3 flex items-center gap-2">
            <span className="rounded-full bg-[#00c897] px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.16em] text-white">
              {tool.category.name}
            </span>
            {tool.videoUrl ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-white/15 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.16em] text-white">
                <Video className="h-3.5 w-3.5" />
                Video
              </span>
            ) : null}
          </div>
        </div>
      </div>

      <div className="p-6">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="text-xl font-extrabold tracking-tight text-[#0d1b2a]">{tool.name}</h2>
            <p className="mt-2 text-sm text-[#6b7a90]">
              {tool.owner.name} · {tool.city}
            </p>
          </div>
          <span className="rounded-full bg-[#f7f9fc] px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.16em] text-[#6b7a90]">
            {format(new Date(tool.createdAt), "dd MMM")}
          </span>
        </div>

        {tool.rejectionReason ? (
          <div className="mt-4 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-900">
            <p className="font-semibold">Latest rejection reason</p>
            <p className="mt-2 leading-6">{tool.rejectionReason}</p>
          </div>
        ) : null}

        <div className="mt-5 flex flex-wrap gap-3">
          <button
            type="button"
            onClick={onInspect}
            className="inline-flex items-center gap-2 rounded-2xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-[#0f2a47] transition hover:bg-slate-50"
          >
            <Eye className="h-4 w-4" />
            Inspect
          </button>
          <button
            type="button"
            onClick={onEdit}
            className="inline-flex items-center gap-2 rounded-2xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-[#0f2a47] transition hover:bg-slate-50"
          >
            <Pencil className="h-4 w-4" />
            Edit
          </button>

          {activeTab === "PENDING" ? (
            <>
              <button
                type="button"
                onClick={onApprove}
                disabled={isBusy}
                className="inline-flex items-center gap-2 rounded-2xl bg-[#38a169] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-60"
              >
                <Check className="h-4 w-4" />
                Approve
              </button>
              <button
                type="button"
                onClick={onReject}
                disabled={isBusy}
                className="inline-flex items-center gap-2 rounded-2xl bg-[#e53e3e] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-red-600 disabled:cursor-not-allowed disabled:opacity-60"
              >
                <X className="h-4 w-4" />
                Reject
              </button>
            </>
          ) : null}
        </div>
      </div>
    </article>
  );
}

export function ToolsPage() {
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState<ToolTabKey>("PENDING");
  const [search, setSearch] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [city, setCity] = useState("");
  const [availability, setAvailability] = useState("");
  const [page, setPage] = useState(1);
  const [detailToolId, setDetailToolId] = useState<string | null>(null);
  const [editingToolId, setEditingToolId] = useState<string | null>(null);
  const [approvingTool, setApprovingTool] = useState<AdminToolListItem | null>(null);
  const [rejectingTool, setRejectingTool] = useState<AdminToolListItem | null>(null);
  const [exitingTools, setExitingTools] = useState<Record<string, "approve" | "reject">>({});

  useEffect(() => {
    setPage(1);
  }, [activeTab, search, categoryId, city, availability]);

  const toolsQuery = useQuery({
    queryKey: ["admin", "tools", { activeTab, search, categoryId, city, availability, page }],
    queryFn: () =>
      getAdminTools({
        q: search.trim() || undefined,
        approvalStatus: activeTab,
        categoryId: categoryId || undefined,
        city: city.trim() || undefined,
        isAvailable:
          availability === ""
            ? undefined
            : availability === "available"
              ? true
              : false,
        page,
        limit: 9
      })
  });

  const categoriesQuery = useQuery({
    queryKey: ["tool-categories"],
    queryFn: getToolCategories
  });

  const finishModerationCycle = (toolId: string, variant: "approve" | "reject") => {
    setExitingTools((current) => ({ ...current, [toolId]: variant }));
    window.setTimeout(() => {
      void queryClient.invalidateQueries({ queryKey: ["admin", "tools"] });
      setExitingTools((current) => {
        const next = { ...current };
        delete next[toolId];
        return next;
      });
    }, 320);
  };

  const approveMutation = useMutation({
    mutationFn: (tool: AdminToolListItem) => approveTool(tool.id),
    onSuccess: (result, tool) => {
      toast.success(`✓ ${result.name ?? tool.name} is now live on the marketplace`);
      setApprovingTool(null);
      finishModerationCycle(tool.id, "approve");
    },
    onError: (error: unknown) => {
      const message = error instanceof Error ? error.message : "Failed to approve tool";
      toast.error(message);
    }
  });

  const rejectMutation = useMutation({
    mutationFn: ({ tool, reason }: { tool: AdminToolListItem; reason: string }) => rejectTool(tool.id, reason),
    onSuccess: (_result, variables) => {
      toast.error("Tool rejected. Owner has been notified.");
      setRejectingTool(null);
      finishModerationCycle(variables.tool.id, "reject");
    },
    onError: (error: unknown) => {
      const message = error instanceof Error ? error.message : "Failed to reject tool";
      toast.error(message);
    }
  });

  const tools = toolsQuery.data?.items ?? [];
  const summary = toolsQuery.data?.summary ?? { pending: 0, approved: 0, rejected: 0 };

  return (
    <section className="space-y-6 py-6">
      <div className="rounded-[32px] bg-[linear-gradient(135deg,#0f2a47_0%,#173a5d_55%,#1d5670_100%)] px-6 py-7 text-white shadow-[0_20px_60px_-24px_rgba(15,42,71,0.55)] sm:px-8">
        <p className="text-xs font-semibold uppercase tracking-[0.28em] text-white/70">Marketplace moderation</p>
        <div className="mt-4 flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-3xl">
            <h1 className="text-4xl font-extrabold tracking-tight text-white sm:text-5xl">
              Moderate tool listings before renters ever see them.
            </h1>
            <p className="mt-4 max-w-2xl text-sm leading-7 text-white/75 sm:text-base">
              Review only pending tools by default, confirm approvals deliberately, and send structured feedback when a listing needs revision.
            </p>
          </div>

          <div className="grid w-full gap-3 md:min-w-[560px] md:grid-cols-3">
            {[
              { label: "Pending", value: summary.pending, detail: "Awaiting decision" },
              { label: "Approved", value: summary.approved, detail: "Live on marketplace" },
              { label: "Rejected", value: summary.rejected, detail: "Need owner changes" }
            ].map((stat) => (
              <div
                key={stat.label}
                className="flex min-h-[116px] min-w-0 flex-col justify-center rounded-[24px] border border-white/10 bg-white/10 px-5 py-4 backdrop-blur"
              >
                <p className="text-xs font-semibold uppercase tracking-[0.2em] text-white/55">{stat.label}</p>
                <p className="mt-3 text-3xl font-extrabold text-white">{stat.value}</p>
                <p className="mt-2 text-sm text-white/70">{stat.detail}</p>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="rounded-[28px] border border-slate-200 bg-white p-5 shadow-[0_4px_24px_rgba(0,0,0,0.06)]">
        <div className="flex flex-col gap-4">
          <div className="flex flex-wrap gap-3">
            {TOOL_TABS.map((tab) => {
              const count = summary[tab.key.toLowerCase() as "pending" | "approved" | "rejected"];
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setActiveTab(tab.key)}
                  className={cn(
                    "inline-flex items-center gap-2 rounded-full border px-4 py-2.5 text-sm font-semibold transition-all",
                    activeTab === tab.key
                      ? "border-[#00c897] bg-[#00c897] text-white shadow-lg"
                      : "border-slate-200 bg-white text-[#0f2a47] hover:border-[#00c897]/40 hover:text-[#00c897]"
                  )}
                >
                  {tab.label}
                  <span
                    className={cn(
                      "rounded-full px-2 py-0.5 text-xs font-bold",
                      activeTab === tab.key ? "bg-white/18 text-white" : "bg-[#f7f9fc] text-[#6b7a90]"
                    )}
                  >
                    {count}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="grid gap-3 xl:grid-cols-[minmax(0,1.5fr)_repeat(3,minmax(0,1fr))]">
            <label className="relative block">
              <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6b7a90]" />
              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search tool name or description"
                className="w-full rounded-2xl border border-slate-200 bg-[#f7f9fc] py-3 pl-11 pr-4 text-sm text-[#0d1b2a] outline-none transition focus:border-[#00c897] focus:ring-4 focus:ring-[#00c897]/15"
              />
            </label>

            <select
              value={categoryId}
              onChange={(event) => setCategoryId(event.target.value)}
              className="rounded-2xl border border-slate-200 bg-[#f7f9fc] px-4 py-3 text-sm text-[#0d1b2a] outline-none transition focus:border-[#00c897] focus:ring-4 focus:ring-[#00c897]/15"
            >
              <option value="">All categories</option>
              {(categoriesQuery.data ?? []).map((category) => (
                <option key={category.id} value={category.id}>
                  {category.name}
                </option>
              ))}
            </select>

            <input
              value={city}
              onChange={(event) => setCity(event.target.value)}
              placeholder="City"
              className="rounded-2xl border border-slate-200 bg-[#f7f9fc] px-4 py-3 text-sm text-[#0d1b2a] outline-none transition focus:border-[#00c897] focus:ring-4 focus:ring-[#00c897]/15"
            />

            <select
              value={availability}
              onChange={(event) => setAvailability(event.target.value)}
              className="rounded-2xl border border-slate-200 bg-[#f7f9fc] px-4 py-3 text-sm text-[#0d1b2a] outline-none transition focus:border-[#00c897] focus:ring-4 focus:ring-[#00c897]/15"
            >
              <option value="">All availability</option>
              <option value="available">Available</option>
              <option value="unavailable">Unavailable</option>
            </select>
          </div>
        </div>
      </div>

      {toolsQuery.isPending ? (
        <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 6 }, (_, index) => (
            <div key={index} className="h-[360px] animate-pulse rounded-[28px] bg-slate-200/80" />
          ))}
        </div>
      ) : tools.length === 0 ? (
        <div className="rounded-[28px] border border-dashed border-slate-300 bg-white px-6 py-12 text-center shadow-[0_4px_20px_rgba(0,0,0,0.04)]">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-[#f3fbf8] text-[#00c897]">
            <ShieldCheck className="h-7 w-7" />
          </div>
          <h2 className="mt-5 text-2xl font-extrabold tracking-tight text-[#0d1b2a]">
            {activeTab === "PENDING"
              ? "No pending tools are waiting right now."
              : activeTab === "APPROVED"
                ? "No approved tools match this filter."
                : "No rejected tools match this filter."}
          </h2>
          <p className="mt-3 text-sm leading-6 text-[#6b7a90]">
            BorrowBox keeps this queue focused on real listing states, so approved and rejected tools never appear in the pending tab.
          </p>
        </div>
      ) : (
        <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {tools.map((tool) => (
            <ToolCard
              key={tool.id}
              tool={tool}
              activeTab={activeTab}
              isAnimating={Boolean(exitingTools[tool.id])}
              animationType={exitingTools[tool.id] ?? null}
              onInspect={() => setDetailToolId(tool.id)}
              onEdit={() => setEditingToolId(tool.id)}
              onApprove={() => setApprovingTool(tool)}
              onReject={() => setRejectingTool(tool)}
              isBusy={approveMutation.isPending || rejectMutation.isPending}
            />
          ))}
        </div>
      )}

      <div className="flex items-center justify-between">
        <p className="text-sm text-[#6b7a90]">
          Page {toolsQuery.data?.page ?? 1} of {toolsQuery.data?.totalPages ?? 1}
        </p>
        <div className="flex gap-3">
          <button
            type="button"
            onClick={() => setPage((current) => Math.max(current - 1, 1))}
            disabled={page === 1 || toolsQuery.isPending}
            className="rounded-2xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-[#0f2a47] transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
          >
            Previous
          </button>
          <button
            type="button"
            onClick={() => setPage((current) => Math.min(current + 1, toolsQuery.data?.totalPages ?? current))}
            disabled={page >= (toolsQuery.data?.totalPages ?? 1) || toolsQuery.isPending}
            className="rounded-2xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-[#0f2a47] transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
          >
            Next
          </button>
        </div>
      </div>

      <ToolDetailModal toolId={detailToolId} onClose={() => setDetailToolId(null)} />
      <EditToolModal toolId={editingToolId} onClose={() => setEditingToolId(null)} />
      <ApproveModal
        tool={approvingTool}
        onClose={() => setApprovingTool(null)}
        isSubmitting={approveMutation.isPending}
        onApprove={() => {
          if (!approvingTool) {
            return;
          }

          approveMutation.mutate(approvingTool);
        }}
      />
      <RejectModal
        tool={rejectingTool}
        onClose={() => setRejectingTool(null)}
        isSubmitting={rejectMutation.isPending}
        onSubmit={(reason) => {
          if (!rejectingTool) {
            return;
          }

          rejectMutation.mutate({ tool: rejectingTool, reason });
        }}
      />
    </section>
  );
}
