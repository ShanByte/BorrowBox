import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Edit3, Eye, PauseCircle, PlayCircle, Plus, Trash2 } from "lucide-react";
import toast from "react-hot-toast";
import { useNavigate } from "react-router-dom";

import { deleteOwnedTool, getOwnedTools, updateOwnedTool } from "../../services/member.service";
import { formatDateTime, formatStatusLabel } from "../../utils/memberUi";
import {
  getOwnerListingStatusClasses,
  getOwnerListingVisualStatus,
  getPrimaryRateCopy
} from "../../utils/ownerWorkspace";

export function OwnerListingsPage() {
  const [search, setSearch] = useState("");
  const [approvalStatus, setApprovalStatus] = useState<"" | "PENDING" | "APPROVED" | "REJECTED">(
    ""
  );
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  const listingsQuery = useQuery({
    queryKey: ["member", "owned-tools", "owner-listings", { search, approvalStatus }],
    queryFn: () =>
      getOwnedTools({
        q: search.trim() || undefined,
        approvalStatus: approvalStatus || undefined,
        limit: 24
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
      <section className="rounded-[32px] border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <p className="text-sm font-semibold uppercase tracking-[0.24em] text-primary">
              Owner listings
            </p>
            <h1 className="mt-2 text-3xl font-bold text-slate-900">Manage every live listing</h1>
            <p className="mt-3 max-w-3xl text-sm leading-6 text-slate-600">
              This is the owner control room for listing status, edits, quick pauses, admin
              feedback, and relisting after approval.
            </p>
          </div>

          <button
            type="button"
            onClick={() => navigate("/owner/add-tool")}
            className="inline-flex items-center gap-2 rounded-2xl bg-primary px-4 py-3 text-sm font-medium text-white transition hover:bg-blue-700"
          >
            <Plus className="h-4 w-4" />
            Add tool
          </button>
        </div>

        <div className="mt-6 grid gap-4 md:grid-cols-[minmax(0,1fr)_220px]">
          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search listing name, city, or description"
            className="w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-primary"
          />
          <select
            value={approvalStatus}
            onChange={(event) =>
              setApprovalStatus(event.target.value as "" | "PENDING" | "APPROVED" | "REJECTED")
            }
            className="rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-primary"
          >
            <option value="">All review states</option>
            <option value="PENDING">Pending</option>
            <option value="APPROVED">Approved</option>
            <option value="REJECTED">Rejected</option>
          </select>
        </div>

        <div className="mt-5 rounded-[28px] border border-blue-100 bg-blue-50 px-5 py-4 text-sm leading-6 text-blue-900">
          Every listing you submit is saved in the BorrowBox backend immediately. If the review
          state is <span className="font-semibold">Pending</span>, it means an admin still needs to
          approve it from the admin console under <span className="font-semibold">Tools</span>{" "}
          before renters can see or book it.
        </div>
      </section>

      <div className="grid gap-5 md:grid-cols-4">
        <article className="rounded-[28px] border border-slate-200 bg-white p-6 shadow-sm">
          <p className="text-sm font-medium text-slate-500">Total listings</p>
          <p className="mt-3 text-3xl font-bold text-slate-900">
            {listingsQuery.data?.summary.total ?? 0}
          </p>
        </article>
        <article className="rounded-[28px] border border-slate-200 bg-white p-6 shadow-sm">
          <p className="text-sm font-medium text-slate-500">Pending approval</p>
          <p className="mt-3 text-3xl font-bold text-slate-900">
            {listingsQuery.data?.summary.pending ?? 0}
          </p>
        </article>
        <article className="rounded-[28px] border border-slate-200 bg-white p-6 shadow-sm">
          <p className="text-sm font-medium text-slate-500">Active now</p>
          <p className="mt-3 text-3xl font-bold text-slate-900">{statusSummary.active}</p>
        </article>
        <article className="rounded-[28px] border border-slate-200 bg-white p-6 shadow-sm">
          <p className="text-sm font-medium text-slate-500">Paused</p>
          <p className="mt-3 text-3xl font-bold text-slate-900">{statusSummary.paused}</p>
        </article>
      </div>

      <section className="rounded-[32px] border border-slate-200 bg-white p-6 shadow-sm">
        {listingsQuery.isPending ? (
          <div className="space-y-4">
            <div className="h-40 animate-pulse rounded-[28px] bg-slate-100" />
            <div className="h-40 animate-pulse rounded-[28px] bg-slate-100" />
          </div>
        ) : (
          <div className="space-y-4">
            {listingsQuery.data?.items.map((tool) => {
              const visualStatus = getOwnerListingVisualStatus(tool);

              return (
                <article
                  key={tool.id}
                  className="rounded-[28px] border border-slate-200 bg-slate-50 p-5"
                >
                  <div className="flex flex-col gap-4 xl:flex-row xl:items-start xl:justify-between">
                    <div className="flex-1">
                      <div className="flex flex-wrap items-center gap-3">
                        <h3 className="text-xl font-semibold text-slate-900">{tool.name}</h3>
                        <span
                          className={`rounded-full px-3 py-1 text-xs font-semibold ring-1 ring-inset ${getOwnerListingStatusClasses(
                            visualStatus
                          )}`}
                        >
                          {formatStatusLabel(visualStatus)}
                        </span>
                        <span className="rounded-full bg-white px-3 py-1 text-xs font-semibold text-primary ring-1 ring-inset ring-blue-100">
                          {tool.category.name}
                        </span>
                      </div>

                      <p className="mt-2 text-sm text-slate-500">
                        {tool.city} / {getPrimaryRateCopy(tool)}
                      </p>
                      <p className="mt-3 text-sm leading-6 text-slate-600">
                        {tool.description || "No description has been added yet."}
                      </p>

                      {tool.rejectionReason && (
                        <div className="mt-4 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
                          <p className="font-semibold">Admin feedback</p>
                          <p className="mt-1">{tool.rejectionReason}</p>
                        </div>
                      )}

                      <div className="mt-4 flex flex-wrap gap-4 text-sm text-slate-600">
                        <span>{tool.activeOrdersCount} active requests</span>
                        <span>{tool.completedOrdersCount} completed bookings</span>
                        <span>Updated {formatDateTime(tool.updatedAt)}</span>
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-3">
                      <button
                        type="button"
                        onClick={() => navigate(`/tools/${tool.id}`)}
                        className="inline-flex items-center gap-2 rounded-2xl border border-slate-200 px-4 py-2.5 text-sm font-medium text-slate-700 transition hover:border-primary hover:text-primary"
                      >
                        <Eye className="h-4 w-4" />
                        Preview
                      </button>
                      <button
                        type="button"
                        onClick={() => navigate(`/owner/add-tool?edit=${tool.id}`)}
                        className="inline-flex items-center gap-2 rounded-2xl border border-slate-200 px-4 py-2.5 text-sm font-medium text-slate-700 transition hover:border-primary hover:text-primary"
                      >
                        <Edit3 className="h-4 w-4" />
                        Edit
                      </button>
                      {tool.approvalStatus === "APPROVED" && (
                        <button
                          type="button"
                          onClick={() =>
                            toggleAvailabilityMutation.mutate({
                              id: tool.id,
                              nextAvailability: !tool.isAvailable
                            })
                          }
                          className="inline-flex items-center gap-2 rounded-2xl border border-slate-200 px-4 py-2.5 text-sm font-medium text-slate-700 transition hover:border-primary hover:text-primary"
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
                      )}
                      <button
                        type="button"
                        onClick={() => void handleDelete(tool.id)}
                        className="inline-flex items-center gap-2 rounded-2xl border border-red-200 px-4 py-2.5 text-sm font-medium text-red-600 transition hover:bg-red-50"
                      >
                        <Trash2 className="h-4 w-4" />
                        Delete
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}

            {!listingsQuery.data?.items.length && (
              <div className="rounded-[28px] border border-dashed border-slate-300 bg-slate-50 p-8 text-center text-sm text-slate-500">
                No owner listings match these filters yet. Create the first listing or clear the
                search to review everything already submitted.
              </div>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
