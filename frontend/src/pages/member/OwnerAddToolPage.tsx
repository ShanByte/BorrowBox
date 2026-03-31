import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";
import toast from "react-hot-toast";
import { useNavigate, useSearchParams } from "react-router-dom";

import {
  createOwnedTool,
  getMyKyc,
  getOwnedTool,
  getToolCategories,
  uploadToolImage,
  updateOwnedTool,
  type ToolMutationPayload
} from "../../services/member.service";
import {
  OwnerToolWizard
} from "../../components/member/OwnerToolWizard";
import {
  buildEmptyOwnerToolDraft,
  buildOwnerToolDraftFromDetail,
  type OwnerToolDraft
} from "../../utils/ownerToolDraft";

function parseImageList(value: string) {
  return value
    .split(/\r?\n/)
    .map((item) => item.trim())
    .filter(Boolean);
}

export function OwnerAddToolPage() {
  const [searchParams] = useSearchParams();
  const editToolId = searchParams.get("edit");
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [draft, setDraft] = useState<OwnerToolDraft>(buildEmptyOwnerToolDraft());

  const categoriesQuery = useQuery({
    queryKey: ["member", "tool-categories", "owner-wizard"],
    queryFn: getToolCategories
  });

  const kycQuery = useQuery({
    queryKey: ["member", "kyc", "owner-wizard"],
    queryFn: getMyKyc
  });

  const toolQuery = useQuery({
    queryKey: ["member", "owned-tools", "wizard", editToolId],
    queryFn: () => getOwnedTool(editToolId!),
    enabled: Boolean(editToolId)
  });

  useEffect(() => {
    if (toolQuery.data) {
      setDraft(buildOwnerToolDraftFromDetail(toolQuery.data));
      return;
    }

    if (!editToolId) {
      setDraft(buildEmptyOwnerToolDraft());
    }
  }, [editToolId, toolQuery.data]);

  const saveMutation = useMutation({
    mutationFn: async (payload: ToolMutationPayload) => {
      if (editToolId) {
        return updateOwnedTool(editToolId, payload);
      }

      return createOwnedTool(payload);
    },
    onSuccess: async () => {
      toast.success(
        editToolId ? "Listing updated successfully" : "Listing submitted for admin approval"
      );
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["member", "owned-tools"] }),
        queryClient.invalidateQueries({ queryKey: ["member", "owner", "overview"] }),
        queryClient.invalidateQueries({ queryKey: ["member", "owner", "earnings"] }),
        queryClient.invalidateQueries({ queryKey: ["member", "orders"] })
      ]);
      navigate("/owner/listings", { replace: true });
    },
    onError: (error: unknown) => {
      const axiosError = error as { response?: { data?: { message?: string } } };
      toast.error(axiosError.response?.data?.message || "Could not save the owner listing");
    }
  });

  const imageUploadMutation = useMutation({
    mutationFn: async (files: File[]) => {
      const uploads = await Promise.all(files.map((file) => uploadToolImage(file)));
      return uploads.map((item) => item.url);
    },
    onSuccess: (uploadedUrls) => {
      setDraft((currentDraft) => ({
        ...currentDraft,
        images: Array.from(new Set([...parseImageList(currentDraft.images), ...uploadedUrls])).join("\n")
      }));
      toast.success(
        uploadedUrls.length === 1 ? "Listing image uploaded" : "Listing images uploaded"
      );
    },
    onError: (error: unknown) => {
      const axiosError = error as { response?: { data?: { message?: string } } };
      toast.error(
        axiosError.response?.data?.message || "Could not upload the selected listing image"
      );
    }
  });

  const isEditing = Boolean(editToolId);
  const isLoading =
    categoriesQuery.isPending || kycQuery.isPending || (isEditing && toolQuery.isPending);
  const hasBlockingError =
    categoriesQuery.isError || kycQuery.isError || (isEditing && toolQuery.isError);

  const handleRetry = () => {
    void categoriesQuery.refetch();
    void kycQuery.refetch();
    if (editToolId) {
      void toolQuery.refetch();
    }
  };

  if (isLoading) {
    return (
      <div className="space-y-6">
        <section className="rounded-[32px] border border-slate-200 bg-white p-6 shadow-sm">
          <div className="inline-flex items-center gap-3 rounded-2xl bg-slate-50 px-4 py-3 text-sm text-slate-600">
            <Loader2 className="h-4 w-4 animate-spin" />
            Loading the owner listing wizard, categories, and KYC readiness...
          </div>
        </section>
        <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_340px]">
          <div className="h-[720px] animate-pulse rounded-[32px] bg-slate-100 shadow-sm" />
          <div className="h-[420px] animate-pulse rounded-[32px] bg-slate-100 shadow-sm" />
        </div>
      </div>
    );
  }

  if (hasBlockingError) {
    return (
      <div className="space-y-6">
        <section className="rounded-[32px] border border-slate-200 bg-white p-6 shadow-sm">
          <p className="text-sm font-semibold uppercase tracking-[0.24em] text-primary">
            Owner listing workflow
          </p>
          <h1 className="mt-2 text-3xl font-bold text-slate-900">
            We could not load the listing wizard
          </h1>
          <p className="mt-3 max-w-3xl text-sm leading-6 text-slate-600">
            BorrowBox could not load the categories, KYC status, or listing data needed for this
            page. Retry once, and if it still fails, sign in again and reopen the owner workspace.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={handleRetry}
              className="inline-flex items-center gap-2 rounded-2xl bg-primary px-4 py-3 text-sm font-medium text-white transition hover:bg-blue-700"
            >
              Retry loading
            </button>
            <button
              type="button"
              onClick={() => navigate("/owner/listings")}
              className="inline-flex items-center gap-2 rounded-2xl border border-slate-200 px-4 py-3 text-sm font-medium text-slate-700 transition hover:border-primary hover:text-primary"
            >
              Back to listings
            </button>
          </div>
        </section>
      </div>
    );
  }

  if ((categoriesQuery.data ?? []).length === 0) {
    return (
      <div className="space-y-6">
        <section className="rounded-[32px] border border-slate-200 bg-white p-6 shadow-sm">
          <p className="text-sm font-semibold uppercase tracking-[0.24em] text-primary">
            Owner listing workflow
          </p>
          <h1 className="mt-2 text-3xl font-bold text-slate-900">
            Tool categories are not available yet
          </h1>
          <p className="mt-3 max-w-3xl text-sm leading-6 text-slate-600">
            BorrowBox cannot create a new listing until tool categories are available. Retry the
            page once, then contact support if categories still do not appear.
          </p>
          <div className="mt-6">
            <button
              type="button"
              onClick={handleRetry}
              className="inline-flex items-center gap-2 rounded-2xl bg-primary px-4 py-3 text-sm font-medium text-white transition hover:bg-blue-700"
            >
              Retry loading
            </button>
          </div>
        </section>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <section className="rounded-[32px] border border-slate-200 bg-white p-6 shadow-sm">
        <p className="text-sm font-semibold uppercase tracking-[0.24em] text-primary">
          Owner listing workflow
        </p>
        <h1 className="mt-2 text-3xl font-bold text-slate-900">
          {editToolId ? "Edit owner listing" : "Create a new owner listing"}
        </h1>
        <p className="mt-3 max-w-3xl text-sm leading-6 text-slate-600">
          This guided flow mirrors the BorrowBox owner product: first get KYC approved, then
          create a review-ready listing with pricing, pickup details, and at least two images.
        </p>
        <div className="mt-5 rounded-[28px] border border-blue-100 bg-blue-50 px-5 py-4 text-sm leading-6 text-blue-900">
          When you submit this form, BorrowBox stores the tool in the backend right away with a
          pending review status. An admin later approves or rejects it from the admin console
          before the listing goes live for renters.
        </div>
      </section>

      <OwnerToolWizard
        mode={editToolId ? "edit" : "create"}
        draft={draft}
        onChange={setDraft}
        onSubmit={(payload) => saveMutation.mutate(payload)}
        onUploadImages={(files) => {
          const nextFiles = files ? Array.from(files) : [];
          if (nextFiles.length === 0) {
            return;
          }

          imageUploadMutation.mutate(nextFiles);
        }}
        onRemoveImage={(index) => {
          const nextImages = parseImageList(draft.images).filter((_, itemIndex) => itemIndex !== index);
          setDraft((currentDraft) => ({
            ...currentDraft,
            images: nextImages.join("\n")
          }));
        }}
        categories={categoriesQuery.data ?? []}
        submitting={saveMutation.isPending}
        uploadingImages={imageUploadMutation.isPending}
        kycStatus={{
          approved: kycQuery.data?.latestStatus === "APPROVED",
          latestStatus: kycQuery.data?.latestStatus ?? "NOT_SUBMITTED",
          rejectionReason: kycQuery.data?.latestDocument?.rejectionReason ?? null
        }}
        approvalStatus={toolQuery.data?.approvalStatus}
        rejectionReason={toolQuery.data?.rejectionReason}
      />

      {saveMutation.isPending && (
        <div className="inline-flex items-center gap-2 rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-600 shadow-sm">
          <Loader2 className="h-4 w-4 animate-spin" />
          Saving listing changes...
        </div>
      )}
    </div>
  );
}
