import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, Loader2, ShieldCheck } from "lucide-react";
import toast from "react-hot-toast";

import {
  fileOrderDispute,
  getOrderDispute,
  type OrderDispute
} from "../../services/member.service";
import { getAppSocket } from "../../services/socket";
import { formatDateTime, formatStatusLabel } from "../../utils/memberUi";

export function OrderDisputePanel({
  orderId,
  currentUserId
}: {
  orderId: string;
  currentUserId: string;
}) {
  const queryClient = useQueryClient();
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");

  const disputeQuery = useQuery({
    queryKey: ["member", "order", orderId, "dispute"],
    queryFn: () => getOrderDispute(orderId)
  });

  const createMutation = useMutation({
    mutationFn: () =>
      fileOrderDispute(orderId, {
        title: title.trim(),
        description: description.trim()
      }),
    onSuccess: async (result) => {
      setTitle("");
      setDescription("");
      queryClient.setQueryData(["member", "order", orderId, "dispute"], result);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["member", "orders"] }),
        queryClient.invalidateQueries({ queryKey: ["member", "order", orderId] }),
        queryClient.invalidateQueries({ queryKey: ["renter", "order", orderId] })
      ]);
      toast.success("Dispute submitted. Our team has been notified.");
    },
    onError: (error: unknown) => {
      const axiosError = error as { response?: { data?: { message?: string } } };
      toast.error(axiosError.response?.data?.message || "Could not open the dispute");
    }
  });

  useEffect(() => {
    const socket = getAppSocket();
    const handleDisputeUpdate = (payload: OrderDispute) => {
      if (payload.orderId !== orderId) {
        return;
      }

      queryClient.setQueryData(["member", "order", orderId, "dispute"], {
        dispute: payload
      });
      void Promise.all([
        queryClient.invalidateQueries({ queryKey: ["member", "orders"] }),
        queryClient.invalidateQueries({ queryKey: ["member", "order", orderId] }),
        queryClient.invalidateQueries({ queryKey: ["renter", "order", orderId] })
      ]);
    };

    socket.on("dispute:update", handleDisputeUpdate);
    return () => {
      socket.off("dispute:update", handleDisputeUpdate);
    };
  }, [orderId, queryClient]);

  const dispute = disputeQuery.data?.dispute ?? null;
  const filedByCurrentUser = dispute?.filedBy.id === currentUserId;

  return (
    <article className="rounded-[28px] border border-slate-200 bg-white p-6 shadow-sm">
      <div className="flex items-start gap-3">
        <div className="rounded-2xl bg-amber-100 p-3 text-amber-700">
          <AlertTriangle className="h-5 w-5" />
        </div>
        <div>
          <h3 className="text-xl font-semibold text-slate-900">Dispute support</h3>
          <p className="mt-1 text-sm text-slate-500">
            Use this only if something went wrong with the rental, handoff, billing, or return.
          </p>
        </div>
      </div>

      <div className="mt-5">
        {disputeQuery.isPending ? (
          <div className="space-y-3">
            <div className="h-20 animate-pulse rounded-3xl bg-slate-100" />
            <div className="h-24 animate-pulse rounded-3xl bg-slate-100" />
          </div>
        ) : dispute ? (
          <div className="space-y-4">
            <div className="rounded-[24px] border border-amber-200 bg-amber-50 p-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold uppercase tracking-[0.18em] text-amber-700">
                    {formatStatusLabel(dispute.status)}
                  </p>
                  <h4 className="mt-2 text-lg font-semibold text-slate-900">{dispute.title}</h4>
                </div>
                <div className="text-right text-xs text-slate-500">
                  <p>Opened {formatDateTime(dispute.createdAt)}</p>
                  <p className="mt-1">
                    By {filedByCurrentUser ? "you" : dispute.filedBy.name}
                  </p>
                </div>
              </div>
              <p className="mt-4 whitespace-pre-wrap text-sm leading-6 text-slate-700">
                {dispute.description}
              </p>
            </div>

            {dispute.resolution ? (
              <div className="rounded-[24px] border border-emerald-200 bg-emerald-50 p-4">
                <div className="flex items-start gap-3">
                  <ShieldCheck className="mt-0.5 h-5 w-5 text-emerald-700" />
                  <div>
                    <h4 className="text-lg font-semibold text-slate-900">Resolution</h4>
                    <p className="mt-2 text-sm leading-6 text-slate-700">{dispute.resolution}</p>
                    {dispute.resolutionNotes && (
                      <p className="mt-3 text-sm leading-6 text-slate-600">
                        {dispute.resolutionNotes}
                      </p>
                    )}
                    <p className="mt-3 text-xs uppercase tracking-[0.18em] text-slate-400">
                      Resolved {formatDateTime(dispute.resolvedAt ?? dispute.updatedAt)}
                    </p>
                  </div>
                </div>
              </div>
            ) : (
              <div className="rounded-[24px] border border-dashed border-slate-300 bg-slate-50 p-4 text-sm text-slate-600">
                The dispute is open. You can continue using the order chat while the admin team
                reviews the issue.
              </div>
            )}
          </div>
        ) : (
          <div className="space-y-4">
            <div className="rounded-[24px] border border-dashed border-slate-300 bg-slate-50 p-4 text-sm text-slate-600">
              No dispute is open for this order.
            </div>

            <div className="space-y-3">
              <input
                type="text"
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                placeholder="Short title for the issue"
                className="w-full rounded-[20px] border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-primary"
              />
              <textarea
                rows={5}
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                placeholder="Describe what happened and what resolution you need."
                className="w-full rounded-[24px] border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-primary"
              />
              <button
                type="button"
                disabled={
                  title.trim().length < 5 ||
                  description.trim().length < 20 ||
                  createMutation.isPending
                }
                onClick={() => createMutation.mutate()}
                className="inline-flex items-center gap-2 rounded-[20px] bg-amber-600 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-amber-700 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {createMutation.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
                Open dispute
              </button>
            </div>
          </div>
        )}
      </div>
    </article>
  );
}
