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

  const isLoading = categoriesQuery.isPending || kycQuery.isPending || toolQuery.isPending;

  if (isLoading) {
    return (
      <div className="space-y-4">
        <div className="h-28 animate-pulse rounded-[32px] bg-white shadow-sm" />
        <div className="h-[720px] animate-pulse rounded-[32px] bg-white shadow-sm" />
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
      </section>

      <OwnerToolWizard
        mode={editToolId ? "edit" : "create"}
        draft={draft}
        onChange={setDraft}
        onSubmit={(payload) => saveMutation.mutate(payload)}
        categories={categoriesQuery.data ?? []}
        submitting={saveMutation.isPending}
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
