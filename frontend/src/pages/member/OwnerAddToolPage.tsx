import { useDeferredValue, useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";
import toast from "react-hot-toast";
import { useNavigate, useSearchParams } from "react-router-dom";

import { WorkspaceHero, WorkspacePanel } from "../../components/member/WorkspacePrimitives";
import {
  createOwnedTool,
  getToolImageSuggestion,
  getMyKyc,
  getOwnedTool,
  getToolCategories,
  uploadToolImage,
  uploadToolVideo,
  updateOwnedTool,
  type ToolImageSuggestion,
  type ToolMutationPayload
} from "../../services/member.service";
import { OwnerToolWizard } from "../../components/member/OwnerToolWizard";
import {
  buildEmptyOwnerToolDraft,
  buildOwnerToolDraftFromDetail,
  type OwnerToolDraft
} from "../../utils/ownerToolDraft";
import { getApiErrorMessage } from "../../utils/apiError";

function parseImageList(value: string) {
  return value
    .split(/\r?\n/)
    .map((item) => item.trim())
    .filter(Boolean);
}

const MAX_TOOL_VIDEO_BYTES = 50 * 1024 * 1024;
const MAX_TOOL_VIDEO_DURATION_SECONDS = 60;

function validateToolVideoFile(file: File) {
  if (!["video/mp4", "video/quicktime"].includes(file.type)) {
    throw new Error("Only MP4 or MOV videos are allowed.");
  }

  if (file.size > MAX_TOOL_VIDEO_BYTES) {
    throw new Error("Video upload must be 50 MB or smaller.");
  }
}

function getVideoDuration(file: File) {
  return new Promise<number | null>((resolve) => {
    const objectUrl = URL.createObjectURL(file);
    const video = document.createElement("video");

    video.preload = "metadata";
    video.muted = true;
    video.playsInline = true;
    video.onloadedmetadata = () => {
      const duration = Number.isFinite(video.duration) ? video.duration : 0;
      URL.revokeObjectURL(objectUrl);
      resolve(duration);
    };
    video.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(null);
    };
    video.src = objectUrl;
    video.load();
  });
}

export function OwnerAddToolPage() {
  const [searchParams] = useSearchParams();
  const editToolId = searchParams.get("edit");
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [draft, setDraft] = useState<OwnerToolDraft>(buildEmptyOwnerToolDraft());
  const [suggestedImage, setSuggestedImage] = useState<ToolImageSuggestion | null>(null);
  const uploadedImageUrls = useMemo(() => parseImageList(draft.images), [draft.images]);
  const deferredToolName = useDeferredValue(draft.name.trim());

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

  const selectedCategoryName = useMemo(
    () => categoriesQuery.data?.find((item) => item.id === draft.categoryId)?.name ?? undefined,
    [categoriesQuery.data, draft.categoryId]
  );

  const suggestionMutation = useMutation({
    mutationFn: () => getToolImageSuggestion(deferredToolName, selectedCategoryName),
    onSuccess: (result) => {
      if (!result.suggestion) {
        setSuggestedImage(null);
        toast.error("BorrowBox could not find a matching image right now. Upload your own photo instead.");
        return;
      }

      setSuggestedImage(result.suggestion);
      toast.success("Suggested image ready. Keep it only if it matches your listing.");
    },
    onError: (error: unknown) => {
      setSuggestedImage(null);
      toast.error(getApiErrorMessage(error, "Could not generate a suggested image right now"));
    }
  });

  useEffect(() => {
    if (toolQuery.data) {
      setDraft(buildOwnerToolDraftFromDetail(toolQuery.data));
      setSuggestedImage(null);
      suggestionMutation.reset();
      return;
    }

    if (!editToolId) {
      setDraft(buildEmptyOwnerToolDraft());
      setSuggestedImage(null);
      suggestionMutation.reset();
    }
  }, [editToolId, toolQuery.data]);

  useEffect(() => {
    if (uploadedImageUrls.length > 0) {
      setSuggestedImage(null);
    }
  }, [uploadedImageUrls.length]);

  const saveMutation = useMutation({
    mutationFn: async (payload: ToolMutationPayload) => {
      if (editToolId) {
        return updateOwnedTool(editToolId, payload);
      }

      return createOwnedTool(payload);
    },
    onSuccess: async () => {
      toast.success(editToolId ? "Listing updated and resubmitted for review" : "Listing submitted for review");
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["member", "owned-tools"] }),
        queryClient.invalidateQueries({ queryKey: ["member", "owner", "overview"] }),
        queryClient.invalidateQueries({ queryKey: ["member", "owner", "earnings"] }),
        queryClient.invalidateQueries({ queryKey: ["member", "orders"] })
      ]);
      navigate("/owner/listings", { replace: true });
    },
    onError: (error: unknown) => {
      toast.error(getApiErrorMessage(error, "Could not save the owner listing"));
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
      setSuggestedImage(null);
      toast.success(uploadedUrls.length === 1 ? "Listing image uploaded" : "Listing images uploaded");
    },
    onError: (error: unknown) => {
      toast.error(getApiErrorMessage(error, "Could not upload the selected listing image"));
    }
  });

  const videoUploadMutation = useMutation({
    mutationFn: async (file: File) => {
      validateToolVideoFile(file);
      const duration = await getVideoDuration(file);

      if (duration !== null && duration > MAX_TOOL_VIDEO_DURATION_SECONDS) {
        throw new Error("Demo video must be 60 seconds or shorter.");
      }

      return uploadToolVideo(file);
    },
    onSuccess: (uploadedVideo) => {
      setDraft((currentDraft) => ({
        ...currentDraft,
        videoUrl: uploadedVideo.url
      }));
      toast.success("Demo video uploaded");
    },
    onError: (error: unknown) => {
      if (error instanceof Error) {
        toast.error(error.message);
        return;
      }

      toast.error(getApiErrorMessage(error, "Could not upload the demo video"));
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
        <WorkspaceHero
          kicker="Owner listing workflow"
          title="Loading the listing studio."
          description="BorrowBox is pulling categories, KYC readiness, and the current listing draft so the owner wizard opens with the right data."
        />
        <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_340px]">
          <div className="h-[720px] animate-pulse rounded-card bg-slate-200/80" />
          <div className="h-[420px] animate-pulse rounded-card bg-slate-200/80" />
        </div>
      </div>
    );
  }

  if (hasBlockingError) {
    return (
      <div className="space-y-6">
        <WorkspaceHero
          kicker="Owner listing workflow"
          title="We could not load the listing studio."
          description="BorrowBox could not load the categories, KYC status, or listing data needed for this page. Retry once, and if it still fails, reopen the owner workspace."
        />
        <WorkspacePanel title="Retry loading" description="The wizard depends on categories, KYC state, and an editable draft.">
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={handleRetry}
              className="inline-flex items-center gap-2 rounded-xl bg-accent px-5 py-3 text-sm font-semibold text-white transition-all hover:bg-accent-700"
            >
              Retry loading
            </button>
            <button
              type="button"
              onClick={() => navigate("/owner/listings")}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-5 py-3 text-sm font-semibold text-primary transition-all hover:border-primary"
            >
              Back to listings
            </button>
          </div>
        </WorkspacePanel>
      </div>
    );
  }

  if ((categoriesQuery.data ?? []).length === 0) {
    return (
      <div className="space-y-6">
        <WorkspaceHero
          kicker="Owner listing workflow"
          title="Tool categories are not available yet."
          description="BorrowBox cannot create a new listing until tool categories are available. Retry the page once, then contact support if categories still do not appear."
        />
        <WorkspacePanel title="Category setup pending" description="The listing studio needs categories before any owner tool can be created.">
          <button
            type="button"
            onClick={handleRetry}
            className="inline-flex items-center gap-2 rounded-xl bg-accent px-5 py-3 text-sm font-semibold text-white transition-all hover:bg-accent-700"
          >
            Retry loading
          </button>
        </WorkspacePanel>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <WorkspaceHero
        kicker="Owner listing workflow"
        title={editToolId ? "Refine your listing with the full studio." : "Create a new listing with the full owner studio."}
        description="This guided flow mirrors the BorrowBox owner product: keep KYC approved, build a review-ready listing, add real pickup detail, and publish a tool that feels trustworthy from the start."
        stats={[
          {
            label: "Mode",
            value: editToolId ? "Editing" : "Creating",
            detail: editToolId ? "Existing listing draft" : "New listing draft"
          },
          {
            label: "KYC",
            value: kycQuery.data?.latestStatus ?? "NOT_SUBMITTED",
            detail: "Owner verification state"
          }
        ]}
      />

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
        onUploadVideo={(file) => {
          if (!file) {
            return;
          }

          videoUploadMutation.mutate(file);
        }}
        onRemoveImage={(index) => {
          const nextImages = parseImageList(draft.images).filter((_, itemIndex) => itemIndex !== index);
          setDraft((currentDraft) => ({
            ...currentDraft,
            images: nextImages.join("\n")
          }));
        }}
        onRemoveVideo={() => {
          setDraft((currentDraft) => ({
            ...currentDraft,
            videoUrl: ""
          }));
        }}
        onGenerateSuggestedImage={() => {
          if (uploadedImageUrls.length > 0) {
            return;
          }

          if (deferredToolName.length < 3) {
            toast.error("Add a clearer tool name before generating an image suggestion.");
            return;
          }

          suggestionMutation.mutate();
        }}
        onUseSuggestedImage={() => {
          if (!suggestedImage) {
            return;
          }

          setDraft((currentDraft) => ({
            ...currentDraft,
            images: Array.from(new Set([...parseImageList(currentDraft.images), suggestedImage.imageUrl])).join("\n")
          }));
          setSuggestedImage(null);
          toast.success("Suggested image added to the listing.");
        }}
        onDismissSuggestedImage={() => {
          setSuggestedImage(null);
        }}
        suggestedImage={suggestedImage}
        suggestionLoading={suggestionMutation.isPending}
        categories={categoriesQuery.data ?? []}
        submitting={saveMutation.isPending}
        uploadingImages={imageUploadMutation.isPending}
        uploadingVideo={videoUploadMutation.isPending}
        kycStatus={{
          approved: kycQuery.data?.latestStatus === "APPROVED",
          latestStatus: kycQuery.data?.latestStatus ?? "NOT_SUBMITTED",
          rejectionReason: kycQuery.data?.latestDocument?.rejectionReason ?? null
        }}
        approvalStatus={toolQuery.data?.approvalStatus}
        rejectionReason={toolQuery.data?.rejectionReason}
      />

      {saveMutation.isPending ? (
        <div className="inline-flex items-center gap-2 rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm text-muted shadow-card">
          <Loader2 className="h-4 w-4 animate-spin" />
          Saving listing changes...
        </div>
      ) : null}
    </div>
  );
}
