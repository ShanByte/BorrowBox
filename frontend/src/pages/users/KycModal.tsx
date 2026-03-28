import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { format } from "date-fns";
import { Loader2, X, ZoomIn } from "lucide-react";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import toast from "react-hot-toast";
import { z } from "zod";

import { approveKyc, getUserById, rejectKyc } from "../../services/user.service";
import { maskDocument } from "../../utils/adminUi";

interface KycModalProps {
  userId: string | null;
  onClose: () => void;
}

const rejectSchema = z.object({
  reason: z.string().trim().min(10, "Reason must be at least 10 characters.")
});

type RejectValues = z.infer<typeof rejectSchema>;

export function KycModal({ userId, onClose }: KycModalProps) {
  const queryClient = useQueryClient();
  const [zoomUrl, setZoomUrl] = useState<string | null>(null);
  const [showRejectForm, setShowRejectForm] = useState(false);
  const form = useForm<RejectValues>({
    resolver: zodResolver(rejectSchema),
    defaultValues: {
      reason: ""
    }
  });

  const userQuery = useQuery({
    queryKey: ["admin", "users", userId, "kyc"],
    queryFn: () => getUserById(userId!),
    enabled: Boolean(userId)
  });

  const kycDocument = userQuery.data?.kycDocuments[0] ?? null;

  useEffect(() => {
    if (!userId) {
      setZoomUrl(null);
      setShowRejectForm(false);
      form.reset();
    }
  }, [form, userId]);

  const approveMutation = useMutation({
    mutationFn: async () => {
      if (!kycDocument) {
        throw new Error("No KYC document found.");
      }

      return approveKyc(kycDocument.id);
    },
    onSuccess: () => {
      toast.success("KYC approved");
      void queryClient.invalidateQueries({ queryKey: ["admin", "users"] });
      onClose();
    },
    onError: () => {
      toast.error("Failed to approve KYC");
    }
  });

  const rejectMutation = useMutation({
    mutationFn: async (values: RejectValues) => {
      if (!kycDocument) {
        throw new Error("No KYC document found.");
      }

      return rejectKyc(kycDocument.id, values.reason);
    },
    onSuccess: () => {
      toast.success("KYC rejected");
      void queryClient.invalidateQueries({ queryKey: ["admin", "users"] });
      onClose();
    },
    onError: () => {
      toast.error("Failed to reject KYC");
    }
  });

  if (!userId) {
    return null;
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-gray-950/60 px-4 py-6">
      <div className="relative max-h-[90vh] w-full max-w-4xl overflow-y-auto rounded-3xl bg-white p-6 shadow-2xl dark:bg-gray-900">
        <button
          type="button"
          onClick={onClose}
          className="absolute right-4 top-4 rounded-full p-2 text-gray-500 transition hover:bg-gray-100 hover:text-gray-900 dark:hover:bg-gray-800 dark:hover:text-white"
          aria-label="Close KYC modal"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="mb-6">
          <p className="text-sm font-semibold uppercase tracking-[0.24em] text-primary">
            KYC Review
          </p>
          <h2 className="mt-2 text-2xl font-semibold text-gray-900 dark:text-white">
            {userQuery.data?.name ?? "Loading user"}
          </h2>
        </div>

        {userQuery.isPending ? (
          <div className="space-y-4">
            <div className="h-6 w-40 animate-pulse rounded bg-gray-200 dark:bg-gray-800" />
            <div className="grid gap-4 md:grid-cols-3">
              {Array.from({ length: 3 }, (_, index) => (
                <div
                  key={index}
                  className="h-56 animate-pulse rounded-2xl bg-gray-200 dark:bg-gray-800"
                />
              ))}
            </div>
          </div>
        ) : !kycDocument ? (
          <div className="rounded-2xl border border-dashed border-gray-300 p-8 text-center text-sm text-gray-500 dark:border-gray-700 dark:text-gray-400">
            No KYC document submitted for this user.
          </div>
        ) : (
          <>
            <div className="grid gap-4 rounded-2xl border border-gray-200 p-4 dark:border-gray-800 md:grid-cols-3">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-gray-500 dark:text-gray-400">
                  Document Type
                </p>
                <p className="mt-2 text-sm font-medium text-gray-900 dark:text-white">
                  {kycDocument.docType.replaceAll("_", " ")}
                </p>
              </div>
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-gray-500 dark:text-gray-400">
                  Document Number
                </p>
                <p className="mt-2 text-sm font-medium text-gray-900 dark:text-white">
                  {maskDocument(kycDocument.docNumberMasked)}
                </p>
              </div>
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-gray-500 dark:text-gray-400">
                  Submitted
                </p>
                <p className="mt-2 text-sm font-medium text-gray-900 dark:text-white">
                  {format(new Date(kycDocument.createdAt), "dd MMM yyyy, hh:mm a")}
                </p>
              </div>
            </div>

            <div className="mt-6 grid gap-4 md:grid-cols-3">
              {[
                { label: "Front Image", url: kycDocument.frontUrl },
                { label: "Back Image", url: kycDocument.backUrl },
                { label: "Selfie Image", url: kycDocument.selfieUrl }
              ].map((item) => (
                <div
                  key={item.label}
                  className="rounded-2xl border border-gray-200 p-3 dark:border-gray-800"
                >
                  <div className="mb-3 flex items-center justify-between">
                    <p className="text-sm font-semibold text-gray-900 dark:text-white">
                      {item.label}
                    </p>
                    {item.url && (
                      <button
                        type="button"
                        onClick={() => setZoomUrl(item.url)}
                        className="inline-flex items-center gap-1 rounded-full px-2 py-1 text-xs font-medium text-primary transition hover:bg-blue-50 dark:hover:bg-blue-500/10"
                      >
                        <ZoomIn className="h-3.5 w-3.5" />
                        Zoom
                      </button>
                    )}
                  </div>
                  {item.url ? (
                    <img
                      src={item.url}
                      alt={item.label}
                      className="h-56 w-full rounded-2xl object-cover"
                    />
                  ) : (
                    <div className="flex h-56 items-center justify-center rounded-2xl bg-gray-100 text-sm text-gray-500 dark:bg-gray-800 dark:text-gray-400">
                      Not provided
                    </div>
                  )}
                </div>
              ))}
            </div>

            {showRejectForm && (
              <form
                onSubmit={form.handleSubmit((values) => rejectMutation.mutate(values))}
                className="mt-6 rounded-2xl border border-red-200 bg-red-50 p-4 dark:border-red-500/20 dark:bg-red-500/10"
              >
                <label className="block text-sm font-medium text-gray-900 dark:text-white">
                  Rejection Reason
                </label>
                <textarea
                  {...form.register("reason")}
                  rows={3}
                  className="mt-2 w-full rounded-2xl border border-red-200 bg-white px-4 py-3 text-sm outline-none transition focus:border-red-400 dark:border-red-500/20 dark:bg-gray-950 dark:text-white"
                  placeholder="Explain what needs to be corrected"
                />
                {form.formState.errors.reason && (
                  <p className="mt-2 text-sm text-red-600 dark:text-red-300">
                    {form.formState.errors.reason.message}
                  </p>
                )}
                <div className="mt-4 flex justify-end gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      setShowRejectForm(false);
                      form.reset();
                    }}
                    className="rounded-2xl border border-gray-200 px-4 py-2 text-sm font-medium text-gray-700 transition hover:bg-gray-50 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-gray-800"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={rejectMutation.isPending}
                    className="inline-flex items-center gap-2 rounded-2xl bg-red-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {rejectMutation.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
                    Confirm Rejection
                  </button>
                </div>
              </form>
            )}

            <div className="mt-6 flex flex-wrap justify-end gap-3">
              <button
                type="button"
                onClick={() => approveMutation.mutate()}
                disabled={approveMutation.isPending || rejectMutation.isPending}
                className="inline-flex items-center gap-2 rounded-2xl bg-emerald-600 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {approveMutation.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
                Approve KYC
              </button>
              <button
                type="button"
                onClick={() => setShowRejectForm(true)}
                disabled={approveMutation.isPending || rejectMutation.isPending}
                className="rounded-2xl bg-red-600 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-60"
              >
                Reject KYC
              </button>
            </div>
          </>
        )}
      </div>

      {zoomUrl && (
        <button
          type="button"
          onClick={() => setZoomUrl(null)}
          className="fixed inset-0 z-[60] flex items-center justify-center bg-gray-950/80 p-6"
        >
          <img src={zoomUrl} alt="Zoomed KYC document" className="max-h-full max-w-full rounded-3xl" />
        </button>
      )}
    </div>
  );
}
