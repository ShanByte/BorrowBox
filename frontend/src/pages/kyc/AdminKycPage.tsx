import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { format } from "date-fns";
import {
  AlertTriangle,
  BadgeCheck,
  Check,
  ChevronRight,
  Eye,
  Loader2,
  Search,
  ShieldCheck,
  X
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import toast from "react-hot-toast";

import {
  approveKyc,
  getAdminKycQueue,
  rejectKyc,
  type AdminKycQueueItem
} from "../../services/user.service";
import { cn, kycStatusClasses } from "../../utils/adminUi";

const KYC_TABS = [
  { key: "PENDING", label: "Pending KYC" },
  { key: "APPROVED", label: "Approved" },
  { key: "REJECTED", label: "Rejected" }
] as const;

const KYC_REJECTION_OPTIONS = [
  {
    value: "BLURRY_IMAGE",
    label: "Blurry image",
    message: "Blurry image. Please upload a sharper, clearly readable document image."
  },
  {
    value: "INCORRECT_DOCUMENT",
    label: "Incorrect document",
    message: "Incorrect document. Please submit a valid government-issued identity document."
  },
  {
    value: "MISMATCH",
    label: "Mismatch",
    message: "Mismatch between the account details and the uploaded document."
  },
  {
    value: "OTHER",
    label: "Other",
    message: ""
  }
] as const;

type KycTabKey = (typeof KYC_TABS)[number]["key"];
type RejectReasonValue = (typeof KYC_REJECTION_OPTIONS)[number]["value"];

function buildKycRejectReason(reason: RejectReasonValue, details: string) {
  const selected = KYC_REJECTION_OPTIONS.find((option) => option.value === reason);
  if (!selected) {
    return "";
  }

  if (reason === "OTHER") {
    return details.trim();
  }

  return selected.message;
}

function KycLightbox({
  imageUrl,
  label,
  onClose
}: {
  imageUrl: string | null;
  label: string;
  onClose: () => void;
}) {
  if (!imageUrl) {
    return null;
  }

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-[#0d1b2a]/90 p-6">
      <button
        type="button"
        onClick={onClose}
        className="absolute right-6 top-6 rounded-full bg-white/12 p-3 text-white transition hover:bg-white/20"
        aria-label="Close full-screen document preview"
      >
        <X className="h-5 w-5" />
      </button>
      <div className="max-h-full max-w-6xl overflow-hidden rounded-[28px] border border-white/12 bg-white p-3 shadow-2xl">
        <img src={imageUrl} alt={label} className="max-h-[82vh] max-w-full rounded-[22px] object-contain" />
      </div>
    </div>
  );
}

function KycRejectModal({
  entry,
  onClose,
  onSubmit,
  isSubmitting
}: {
  entry: AdminKycQueueItem | null;
  onClose: () => void;
  onSubmit: (reason: string) => void;
  isSubmitting: boolean;
}) {
  const [reason, setReason] = useState<RejectReasonValue>("BLURRY_IMAGE");
  const [otherReason, setOtherReason] = useState("");

  useEffect(() => {
    setReason("BLURRY_IMAGE");
    setOtherReason("");
  }, [entry]);

  if (!entry) {
    return null;
  }

  const finalReason = buildKycRejectReason(reason, otherReason);
  const canSubmit = finalReason.trim().length >= 10 && !isSubmitting;

  return (
    <div className="fixed inset-0 z-[65] flex items-center justify-center bg-[#0d1b2a]/60 px-4 py-6">
      <div className="w-full max-w-xl rounded-[28px] border border-white/50 bg-white p-6 shadow-[0_30px_80px_-32px_rgba(15,42,71,0.5)]">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.26em] text-[#e53e3e]">
              Reject KYC
            </p>
            <h2 className="mt-2 text-2xl font-extrabold tracking-tight text-[#0d1b2a]">
              {entry.user.name}
            </h2>
            <p className="mt-2 text-sm leading-6 text-[#6b7a90]">
              Select the rejection reason that will be sent to the user in their in-app notification.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full p-2 text-[#6b7a90] transition hover:bg-slate-100 hover:text-[#0d1b2a]"
            aria-label="Close KYC rejection modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-6 space-y-4">
          <label className="block">
            <span className="text-sm font-semibold text-[#0d1b2a]">Reason</span>
            <select
              value={reason}
              onChange={(event) => setReason(event.target.value as RejectReasonValue)}
              className="mt-2 w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm text-[#0d1b2a] outline-none transition focus:border-[#00c897] focus:ring-4 focus:ring-[#00c897]/15"
            >
              {KYC_REJECTION_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>

          {reason === "OTHER" ? (
            <label className="block">
              <span className="text-sm font-semibold text-[#0d1b2a]">Custom reason</span>
              <textarea
                value={otherReason}
                onChange={(event) => setOtherReason(event.target.value)}
                rows={4}
                placeholder="Explain why this KYC was rejected."
                className="mt-2 w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm text-[#0d1b2a] outline-none transition focus:border-[#00c897] focus:ring-4 focus:ring-[#00c897]/15"
              />
            </label>
          ) : (
            <div className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
              {finalReason}
            </div>
          )}
        </div>

        <div className="mt-6 flex flex-wrap justify-end gap-3">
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
            Reject KYC
          </button>
        </div>
      </div>
    </div>
  );
}

function KycCard({
  entry,
  activeTab,
  isAnimating,
  animationType,
  onPreview,
  onApprove,
  onReject,
  isActionPending
}: {
  entry: AdminKycQueueItem;
  activeTab: KycTabKey;
  isAnimating: boolean;
  animationType: "approve" | "reject" | null;
  onPreview: (url: string, label: string) => void;
  onApprove: () => void;
  onReject: () => void;
  isActionPending: boolean;
}) {
  const secondaryImages = useMemo(
    () =>
      [
        entry.backUrl ? { label: "Back document", url: entry.backUrl } : null,
        entry.selfieUrl ? { label: "Selfie", url: entry.selfieUrl } : null
      ].filter((item): item is { label: string; url: string } => Boolean(item)),
    [entry.backUrl, entry.selfieUrl]
  );

  return (
    <article
      className={cn(
        "rounded-[28px] border border-slate-200 bg-white p-6 shadow-[0_4px_24px_rgba(0,0,0,0.08),0_1px_4px_rgba(0,0,0,0.04)] transition-all duration-300 ease-out",
        activeTab === "PENDING" ? "border-l-4 border-l-[#00c897]" : "",
        isAnimating && animationType === "approve" ? "translate-x-4 scale-[0.97] opacity-0" : "",
        isAnimating && animationType === "reject" ? "border-red-300 bg-red-50 opacity-0 scale-[0.96]" : ""
      )}
    >
      <div className="grid gap-6 xl:grid-cols-[1.1fr_minmax(0,1fr)]">
        <div className="space-y-4">
          <button
            type="button"
            onClick={() => onPreview(entry.frontUrl, `${entry.user.name} KYC document`)}
            className="group relative block w-full overflow-hidden rounded-[24px] border border-slate-200 bg-slate-100"
          >
            <img
              src={entry.frontUrl}
              alt={`${entry.user.name} document preview`}
              className="h-[280px] w-full object-cover transition duration-300 group-hover:scale-[1.02]"
            />
            <div className="absolute inset-x-0 bottom-0 flex items-center justify-between bg-gradient-to-t from-[#0d1b2a]/80 via-[#0d1b2a]/25 to-transparent px-4 py-4 text-left text-white">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-white/70">
                  Primary preview
                </p>
                <p className="mt-1 text-sm font-semibold">Front document image</p>
              </div>
              <span className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold">
                <Eye className="h-3.5 w-3.5" />
                Open full screen
              </span>
            </div>
          </button>

          {secondaryImages.length > 0 ? (
            <div className="grid gap-3 sm:grid-cols-2">
              {secondaryImages.map((image) => (
                <button
                  key={image.label}
                  type="button"
                  onClick={() => onPreview(image.url, `${entry.user.name} ${image.label}`)}
                  className="overflow-hidden rounded-[22px] border border-slate-200 bg-slate-50 text-left transition hover:-translate-y-0.5 hover:shadow-md"
                >
                  <img src={image.url} alt={image.label} className="h-32 w-full object-cover" />
                  <div className="px-4 py-3">
                    <p className="text-sm font-semibold text-[#0d1b2a]">{image.label}</p>
                  </div>
                </button>
              ))}
            </div>
          ) : null}
        </div>

        <div className="space-y-5">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.24em] text-[#00c897]">
                KYC Queue
              </p>
              <h2 className="mt-3 text-2xl font-extrabold tracking-tight text-[#0d1b2a]">
                {entry.user.name}
              </h2>
              <p className="mt-2 text-sm text-[#6b7a90]">{entry.user.email}</p>
            </div>
            <span
              className={cn(
                "rounded-full px-3 py-1 text-xs font-semibold uppercase tracking-[0.16em]",
                kycStatusClasses[entry.status]
              )}
            >
              {entry.status}
            </span>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            {[
              ["Phone", entry.user.phone],
              ["Roles", entry.user.roles.join(", ")],
              ["Document", entry.docType.replaceAll("_", " ")],
              ["Submitted", format(new Date(entry.createdAt), "dd MMM yyyy, hh:mm a")],
              ["Registered", format(new Date(entry.user.registeredAt), "dd MMM yyyy")],
              ["Document No.", entry.docNumberMasked ?? "Hidden"]
            ].map(([label, value]) => (
              <div key={label} className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3">
                <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#6b7a90]">
                  {label}
                </p>
                <p className="mt-2 text-sm font-semibold text-[#0d1b2a]">{value}</p>
              </div>
            ))}
          </div>

          {entry.rejectionReason ? (
            <div className="rounded-2xl border border-red-200 bg-red-50 px-4 py-4 text-sm text-red-900">
              <p className="font-semibold">Rejection reason</p>
              <p className="mt-2 leading-6">{entry.rejectionReason}</p>
            </div>
          ) : null}

          {entry.reviewedBy ? (
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-4 text-sm text-emerald-900">
              <p className="font-semibold">Last reviewed</p>
              <p className="mt-2 leading-6">
                {entry.reviewedBy.name} on {entry.reviewedAt ? format(new Date(entry.reviewedAt), "dd MMM yyyy, hh:mm a") : "recently"}
              </p>
            </div>
          ) : null}

          {activeTab === "PENDING" ? (
            <div className="flex flex-wrap gap-3 pt-2">
              <button
                type="button"
                onClick={onApprove}
                disabled={isActionPending}
                className="inline-flex items-center gap-2 rounded-2xl bg-[#38a169] px-5 py-3 text-sm font-semibold text-white transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isActionPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
                Approve
              </button>
              <button
                type="button"
                onClick={onReject}
                disabled={isActionPending}
                className="inline-flex items-center gap-2 rounded-2xl bg-[#e53e3e] px-5 py-3 text-sm font-semibold text-white transition hover:bg-red-600 disabled:cursor-not-allowed disabled:opacity-60"
              >
                <X className="h-4 w-4" />
                Reject
              </button>
            </div>
          ) : (
            <div className="inline-flex items-center gap-2 rounded-full bg-[#f7f9fc] px-4 py-2 text-xs font-semibold uppercase tracking-[0.16em] text-[#6b7a90]">
              <ChevronRight className="h-4 w-4" />
              {activeTab === "APPROVED" ? "Archived in approved queue" : "Archived in rejected queue"}
            </div>
          )}
        </div>
      </div>
    </article>
  );
}

export function AdminKycPage() {
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState<KycTabKey>("PENDING");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [lightbox, setLightbox] = useState<{ url: string; label: string } | null>(null);
  const [rejectingEntry, setRejectingEntry] = useState<AdminKycQueueItem | null>(null);
  const [exitingEntries, setExitingEntries] = useState<Record<string, "approve" | "reject">>({});

  useEffect(() => {
    setPage(1);
  }, [activeTab, search]);

  const queueQuery = useQuery({
    queryKey: ["admin", "kyc", { activeTab, search, page }],
    queryFn: () =>
      getAdminKycQueue({
        status: activeTab,
        q: search.trim() || undefined,
        page,
        limit: 9
      })
  });

  const finishModerationCycle = (entryId: string, variant: "approve" | "reject") => {
    setExitingEntries((current) => ({ ...current, [entryId]: variant }));
    window.setTimeout(() => {
      void Promise.all([
        queryClient.invalidateQueries({ queryKey: ["admin", "kyc"] }),
        queryClient.invalidateQueries({ queryKey: ["admin", "users"] })
      ]);
      setExitingEntries((current) => {
        const next = { ...current };
        delete next[entryId];
        return next;
      });
    }, 320);
  };

  const approveMutation = useMutation({
    mutationFn: (entry: AdminKycQueueItem) => approveKyc(entry.id),
    onSuccess: (result, entry) => {
      toast.success(`KYC approved for ${result.userName ?? entry.user.name}`);
      finishModerationCycle(entry.id, "approve");
    },
    onError: (error: unknown) => {
      const message =
        error instanceof Error ? error.message : "Could not approve this KYC submission.";
      toast.error(message);
    }
  });

  const rejectMutation = useMutation({
    mutationFn: ({ entry, reason }: { entry: AdminKycQueueItem; reason: string }) =>
      rejectKyc(entry.id, reason),
    onSuccess: (result, variables) => {
      toast.error(`KYC rejected for ${result.userName ?? variables.entry.user.name}`);
      setRejectingEntry(null);
      finishModerationCycle(variables.entry.id, "reject");
    },
    onError: (error: unknown) => {
      const message =
        error instanceof Error ? error.message : "Could not reject this KYC submission.";
      toast.error(message);
    }
  });

  const summary = queueQuery.data?.summary ?? { pending: 0, approved: 0, rejected: 0 };
  const items = queueQuery.data?.items ?? [];

  return (
    <section className="space-y-6 py-6">
      <div className="rounded-[32px] bg-[linear-gradient(135deg,#0f2a47_0%,#173a5d_55%,#1d5670_100%)] px-6 py-7 text-white shadow-[0_20px_60px_-24px_rgba(15,42,71,0.55)] sm:px-8">
        <p className="text-xs font-semibold uppercase tracking-[0.28em] text-white/70">Trust operations</p>
        <div className="mt-4 flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-3xl">
            <h1 className="text-4xl font-extrabold tracking-tight text-white sm:text-5xl">
              Review KYC submissions before they unlock the marketplace.
            </h1>
            <p className="mt-4 max-w-2xl text-sm leading-7 text-white/75 sm:text-base">
              Approve or reject identity submissions with full document previews, clear reason flows,
              and live queue counts for the whole admin team.
            </p>
          </div>

          <div className="grid w-full gap-3 md:min-w-[560px] md:grid-cols-3">
            {[
              { label: "Pending", value: summary.pending, detail: "Need action" },
              { label: "Approved", value: summary.approved, detail: "Cleared members" },
              { label: "Rejected", value: summary.rejected, detail: "Need resubmission" }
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
        <div className="flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
          <div className="flex flex-wrap gap-3">
            {KYC_TABS.map((tab) => {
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

          <label className="relative block w-full max-w-md">
            <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6b7a90]" />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search name, email, or phone"
              className="w-full rounded-2xl border border-slate-200 bg-[#f7f9fc] py-3 pl-11 pr-4 text-sm text-[#0d1b2a] outline-none transition focus:border-[#00c897] focus:ring-4 focus:ring-[#00c897]/15"
            />
          </label>
        </div>
      </div>

      {queueQuery.isPending ? (
        <div className="grid gap-5 xl:grid-cols-2">
          {Array.from({ length: 4 }, (_, index) => (
            <div key={index} className="h-[420px] animate-pulse rounded-[28px] bg-slate-200/80" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-[28px] border border-dashed border-slate-300 bg-white px-6 py-12 text-center shadow-[0_4px_20px_rgba(0,0,0,0.04)]">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-[#f3fbf8] text-[#00c897]">
            {activeTab === "APPROVED" ? <BadgeCheck className="h-7 w-7" /> : <ShieldCheck className="h-7 w-7" />}
          </div>
          <h2 className="mt-5 text-2xl font-extrabold tracking-tight text-[#0d1b2a]">
            {activeTab === "PENDING"
              ? "No pending KYC submissions right now."
              : activeTab === "APPROVED"
                ? "No approved KYC profiles match this filter."
                : "No rejected KYC profiles match this filter."}
          </h2>
          <p className="mt-3 text-sm leading-6 text-[#6b7a90]">
            BorrowBox will surface the latest document for each user here once it reaches this review state.
          </p>
        </div>
      ) : (
        <div className="grid gap-5 xl:grid-cols-2">
          {items.map((entry) => (
            <KycCard
              key={entry.id}
              entry={entry}
              activeTab={activeTab}
              isAnimating={Boolean(exitingEntries[entry.id])}
              animationType={exitingEntries[entry.id] ?? null}
              onPreview={(url, label) => setLightbox({ url, label })}
              onApprove={() => approveMutation.mutate(entry)}
              onReject={() => setRejectingEntry(entry)}
              isActionPending={
                approveMutation.isPending || rejectMutation.isPending
              }
            />
          ))}
        </div>
      )}

      <div className="flex items-center justify-between">
        <p className="text-sm text-[#6b7a90]">
          Page {queueQuery.data?.page ?? 1} of {queueQuery.data?.totalPages ?? 1}
        </p>
        <div className="flex gap-3">
          <button
            type="button"
            onClick={() => setPage((current) => Math.max(current - 1, 1))}
            disabled={page === 1 || queueQuery.isPending}
            className="rounded-2xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-[#0f2a47] transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
          >
            Previous
          </button>
          <button
            type="button"
            onClick={() => setPage((current) => Math.min(current + 1, queueQuery.data?.totalPages ?? current))}
            disabled={page >= (queueQuery.data?.totalPages ?? 1) || queueQuery.isPending}
            className="rounded-2xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-[#0f2a47] transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
          >
            Next
          </button>
        </div>
      </div>

      <KycRejectModal
        entry={rejectingEntry}
        onClose={() => setRejectingEntry(null)}
        isSubmitting={rejectMutation.isPending}
        onSubmit={(reason) => {
          if (!rejectingEntry) {
            return;
          }

          rejectMutation.mutate({ entry: rejectingEntry, reason });
        }}
      />
      <KycLightbox imageUrl={lightbox?.url ?? null} label={lightbox?.label ?? "KYC document"} onClose={() => setLightbox(null)} />
    </section>
  );
}
