import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Edit3, Eye, PauseCircle, PlayCircle, Plus, Trash2 } from "lucide-react";
import toast from "react-hot-toast";
import { useNavigate } from "react-router-dom";

import {
  WorkspaceChip,
  WorkspaceEmptyState,
  WorkspaceHero,
  WorkspaceMetricCard,
  WorkspacePanel
} from "../../components/member/WorkspacePrimitives";
import { ToolImage } from "../../components/media/ToolImage";
import { Pagination } from "../../components/ui/Pagination";
import { deleteOwnedTool, getOwnedTools, updateOwnedTool } from "../../services/member.service";
import { formatDateTime } from "../../utils/memberUi";
import {
  getOwnerListingStatusClasses,
  getOwnerListingVisualStatus,
  getPrimaryRateCopy
} from "../../utils/ownerWorkspace";

export function OwnerListingsPage() {
  const [search, setSearch] = useState("");
  const [approvalStatus, setApprovalStatus] = useState<"" | "PENDING" | "APPROVED" | "REJECTED">("");
  const [page, setPage] = useState(1);
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  useEffect(() => {
    setPage(1);
  }, [search, approvalStatus]);

  const listingsQuery = useQuery({
    queryKey: ["member", "owned-tools", "owner-listings", { search, approvalStatus, page }],
    queryFn: () =>
      getOwnedTools({
        q: search.trim() || undefined,
        approvalStatus: approvalStatus || undefined,
        page,
        limit: 12
      })
  });

  const deleteMutation = useMutation({
    mutationFn: deleteOwnedTool,
    onSuccess: async () => {
      toast.success("Listing deleted");
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["member", "owned-tools"] }),
        queryClient.invalidateQueries({ queryKey: ["member", "owner", "overview"] }),
        queryClient.invalidateQueries({ queryKey: ["member", "owner", "earnings"] })
      ]);
    },
    onError: (error: unknown) => {
      const axiosError = error as { response?: { data?: { message?: string } } };
      toast.error(axiosError.response?.data?.message || "Could not delete listing");
    }
  });

  const toggleAvailabilityMutation = useMutation({
    mutationFn: async (tool: { id: string; nextAvailability: boolean }) =>
      updateOwnedTool(tool.id, { isAvailable: tool.nextAvailability }),
    onSuccess: async (_, variables) => {
      toast.success(variables.nextAvailability ? "Listing resumed" : "Listing paused");
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["member", "owned-tools"] }),
        queryClient.invalidateQueries({ queryKey: ["member", "owner", "overview"] })
      ]);
    },
    onError: (error: unknown) => {
      const axiosError = error as { response?: { data?: { message?: string } } };
      toast.error(axiosError.response?.data?.message || "Could not update availability");
    }
  });

  const statusSummary = useMemo(() => {
    const items = listingsQuery.data?.items ?? [];

    return {
      active: items.filter((item) => getOwnerListingVisualStatus(item) === "ACTIVE").length,
      paused: items.filter((item) => getOwnerListingVisualStatus(item) === "PAUSED").length
    };
  }, [listingsQuery.data?.items]);

  const handleDelete = async (toolId: string) => {
    if (
      !window.confirm(
        "Delete this listing? BorrowBox blocks deletion while there are active orders on the tool."
      )
    ) {
      return;
    }

    await deleteMutation.mutateAsync(toolId);
  };

  return (
    <div className="space-y-6">
      <WorkspaceHero
        kicker="Owner listings"
        title="Manage every live listing from one control room."
        description="Review listing status, search your inventory, pause availability, reopen rejected tools, and jump back into editing without losing context."
        statsLayout="row"
        actions={
          <button
            type="button"
            onClick={() => navigate("/owner/add-tool")}
            className="inline-flex items-center gap-2 rounded-xl bg-accent px-5 py-3 text-sm font-semibold text-white transition-all hover:bg-accent-700"
          >
            <Plus className="h-4 w-4" />
            Add tool
          </button>
        }
        stats={[
          { label: "Total", value: String(listingsQuery.data?.summary.total ?? 0), detail: "Portfolio size" },
          { label: "Pending", value: String(listingsQuery.data?.summary.pending ?? 0), detail: "Under review" },
          { label: "Active", value: String(statusSummary.active), detail: "Live and rentable" },
          { label: "Paused", value: String(statusSummary.paused), detail: "Temporarily hidden" }
        ]}
      />

      <div className="grid gap-5 md:grid-cols-4">
        <WorkspaceMetricCard
          title="Total listings"
          value={String(listingsQuery.data?.summary.total ?? 0)}
          description="Everything currently in your owner inventory."
          accent="navy"
        />
        <WorkspaceMetricCard
          title="Pending approval"
          value={String(listingsQuery.data?.summary.pending ?? 0)}
          description="Listings waiting for admin review."
          accent="gold"
        />
        <WorkspaceMetricCard
          title="Active now"
          value={String(statusSummary.active)}
          description="Approved listings that are currently available."
          accent="success"
        />
        <WorkspaceMetricCard
          title="Paused"
          value={String(statusSummary.paused)}
          description="Approved listings that are temporarily hidden."
          accent="accent"
        />
      </div>

      <WorkspacePanel
        kicker="Filters"
        title="Inventory list"
        description="Search by name, city, or description and focus on one review state at a time."
      >
        <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_220px]">
          <div className="input-shell">
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search listing name, city, or description"
              className="w-full bg-transparent text-sm text-ink outline-none"
            />
          </div>
          <select
            value={approvalStatus}
            onChange={(event) =>
              setApprovalStatus(event.target.value as "" | "PENDING" | "APPROVED" | "REJECTED")
            }
            className="input-shell bg-white text-sm text-ink outline-none"
          >
            <option value="">All review states</option>
            <option value="PENDING">Pending</option>
            <option value="APPROVED">Approved</option>
            <option value="REJECTED">Rejected</option>
          </select>
        </div>

        <div className="mt-5 rounded-card border border-[#cde6ff] bg-[#eef6ff] px-5 py-4 text-sm leading-6 text-primary">
          Every listing you submit is saved immediately. Pending means the admin team still needs to review it before renters can see or book it.
        </div>

        {listingsQuery.isPending ? (
          <div className="mt-6 space-y-4">
            <div className="h-44 animate-pulse rounded-card bg-slate-200/80" />
            <div className="h-44 animate-pulse rounded-card bg-slate-200/80" />
          </div>
        ) : (
          <div className="mt-6 space-y-4">
            {listingsQuery.data?.items.map((tool) => {
              const visualStatus = getOwnerListingVisualStatus(tool);

              return (
                <article
                  key={tool.id}
                  className="product-card--interactive overflow-hidden rounded-card border border-slate-200 bg-white shadow-card"
                >
                  <div className="flex flex-col gap-4 xl:flex-row">
                    <div className="relative aspect-[16/10] w-full shrink-0 overflow-hidden bg-slate-100 xl:w-72">
                      <ToolImage
                        src={tool.primaryImage}
                        alt={tool.name}
                        categoryName={tool.category.name}
                        containerClassName="h-full w-full"
                        iconClassName="h-8 w-8"
                      />
                      <div className="absolute left-4 top-4">
                        <span
                          className={`rounded-full px-3 py-1 text-xs font-semibold ring-1 ring-inset ${getOwnerListingStatusClasses(
                            visualStatus
                          )}`}
                        >
                          {visualStatus}
                        </span>
                      </div>
                      <div className="absolute right-4 top-4">
                        <WorkspaceChip tone="navy">{tool.category.name}</WorkspaceChip>
                      </div>
                    </div>

                    <div className="flex-1 p-5">
                      <div className="flex flex-col gap-4 xl:flex-row xl:items-start xl:justify-between">
                        <div className="flex-1">
                          <h3 className="text-2xl font-extrabold tracking-tight text-ink">{tool.name}</h3>
                          <p className="mt-2 text-sm text-muted">{`${tool.city} \u00b7 ${getPrimaryRateCopy(tool)}`}</p>
                          <p className="mt-3 text-sm leading-7 text-muted">
                            {tool.description || "No description has been added yet."}
                          </p>

                          {tool.rejectionReason ? (
                            <div className="mt-4 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
                              <p className="font-semibold">Admin feedback</p>
                              <p className="mt-1">{tool.rejectionReason}</p>
                            </div>
                          ) : null}

                          <div className="mt-4 flex flex-wrap gap-3 text-sm text-muted">
                            <WorkspaceChip>{tool.activeOrdersCount} active requests</WorkspaceChip>
                            <WorkspaceChip tone="success">{tool.completedOrdersCount} completed bookings</WorkspaceChip>
                            <WorkspaceChip tone="default">Updated {formatDateTime(tool.updatedAt)}</WorkspaceChip>
                          </div>
                        </div>

                        <div className="flex flex-wrap gap-3 xl:max-w-[280px] xl:justify-end">
                          <button
                            type="button"
                            onClick={() => navigate(`/tools/${tool.id}`)}
                            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-4 py-3 text-sm font-semibold text-primary transition-all hover:border-primary"
                          >
                            <Eye className="h-4 w-4" />
                            Preview
                          </button>
                          <button
                            type="button"
                            onClick={() => navigate(`/owner/add-tool?edit=${tool.id}`)}
                            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-4 py-3 text-sm font-semibold text-primary transition-all hover:border-primary"
                          >
                            <Edit3 className="h-4 w-4" />
                            Edit
                          </button>
                          {tool.approvalStatus === "APPROVED" ? (
                            <button
                              type="button"
                              onClick={() =>
                                toggleAvailabilityMutation.mutate({
                                  id: tool.id,
                                  nextAvailability: !tool.isAvailable
                                })
                              }
                              className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-4 py-3 text-sm font-semibold text-primary transition-all hover:border-primary"
                            >
                              {tool.isAvailable ? (
                                <>
                                  <PauseCircle className="h-4 w-4" />
                                  Pause
                                </>
                              ) : (
                                <>
                                  <PlayCircle className="h-4 w-4" />
                                  Resume
                                </>
                              )}
                            </button>
                          ) : null}
                          <button
                            type="button"
                            onClick={() => void handleDelete(tool.id)}
                            className="inline-flex items-center gap-2 rounded-xl border border-red-200 px-4 py-3 text-sm font-semibold text-red-600 transition-all hover:bg-red-50"
                          >
                            <Trash2 className="h-4 w-4" />
                            Delete
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}

            {!listingsQuery.data?.items.length ? (
              <WorkspaceEmptyState
                title="No owner listings match these filters"
                description="Create the first listing or clear the search to review everything already submitted."
              />
            ) : (
              <Pagination
                page={listingsQuery.data?.page ?? page}
                totalPages={listingsQuery.data?.totalPages ?? 1}
                totalItems={listingsQuery.data?.total}
                pageSize={listingsQuery.data?.limit ?? 12}
                onPageChange={setPage}
              />
            )}
          </div>
        )}
      </WorkspacePanel>
    </div>
  );
}
