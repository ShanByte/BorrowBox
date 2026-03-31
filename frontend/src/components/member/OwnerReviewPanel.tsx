import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Loader2, Star } from "lucide-react";
import toast from "react-hot-toast";

import {
  getOwnerReviewStatus,
  submitOwnerReview
} from "../../services/member.service";
import { formatDateTime } from "../../utils/memberUi";

function RatingInput({
  value,
  onChange
}: {
  value: number;
  onChange: (value: number) => void;
}) {
  return (
    <div className="flex gap-2">
      {[1, 2, 3, 4, 5].map((nextRating) => (
        <button
          key={nextRating}
          type="button"
          onClick={() => onChange(nextRating)}
          className={`rounded-2xl border px-3 py-2 transition ${
            nextRating <= value
              ? "border-amber-300 bg-amber-50 text-amber-600"
              : "border-slate-200 bg-white text-slate-400 hover:border-slate-300"
          }`}
        >
          <Star className={`h-5 w-5 ${nextRating <= value ? "fill-current" : ""}`} />
        </button>
      ))}
    </div>
  );
}

export function OwnerReviewPanel({ orderId }: { orderId: string }) {
  const queryClient = useQueryClient();
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState("");

  const reviewQuery = useQuery({
    queryKey: ["member", "order", orderId, "owner-review"],
    queryFn: () => getOwnerReviewStatus(orderId)
  });

  const submitMutation = useMutation({
    mutationFn: () =>
      submitOwnerReview(orderId, {
        renterRating: rating,
        renterComment: comment.trim() || undefined
      }),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["member", "order", orderId, "owner-review"] }),
        queryClient.invalidateQueries({ queryKey: ["member", "orders"] }),
        queryClient.invalidateQueries({ queryKey: ["member", "order", orderId] })
      ]);
      toast.success("Renter review submitted");
    },
    onError: (error: unknown) => {
      const axiosError = error as { response?: { data?: { message?: string } } };
      toast.error(axiosError.response?.data?.message || "Could not submit owner review");
    }
  });

  if (reviewQuery.isPending) {
    return (
      <article className="rounded-[28px] border border-slate-200 bg-white p-6 shadow-sm">
        <div className="space-y-3">
          <div className="h-10 animate-pulse rounded-2xl bg-slate-100" />
          <div className="h-24 animate-pulse rounded-3xl bg-slate-100" />
        </div>
      </article>
    );
  }

  const reviewState = reviewQuery.data;
  if (!reviewState) {
    return null;
  }

  return (
    <article className="rounded-[28px] border border-slate-200 bg-white p-6 shadow-sm">
      <h3 className="text-xl font-semibold text-slate-900">Renter review</h3>
      <p className="mt-2 text-sm text-slate-500">
        Owners can rate renter communication, readiness, and return discipline after completion.
      </p>

      {reviewState.existingReview ? (
        <div className="mt-5 rounded-[24px] border border-emerald-200 bg-emerald-50 p-4">
          <p className="text-sm font-semibold text-slate-900">
            Review already submitted: {reviewState.existingReview.rating}/5
          </p>
          <p className="mt-2 text-sm leading-6 text-slate-700">
            {reviewState.existingReview.comment || "No written feedback was saved."}
          </p>
          <p className="mt-3 text-xs uppercase tracking-[0.18em] text-slate-400">
            {formatDateTime(reviewState.existingReview.createdAt)}
          </p>
        </div>
      ) : reviewState.eligible ? (
        <div className="mt-5 space-y-4">
          <div className="rounded-[24px] bg-slate-50 p-4">
            <p className="text-sm font-medium text-slate-700">
              Rate renter {reviewState.order.renter.name}
            </p>
            <div className="mt-4">
              <RatingInput value={rating} onChange={setRating} />
            </div>
            <textarea
              rows={4}
              value={comment}
              onChange={(event) => setComment(event.target.value)}
              placeholder="How was the renter's communication, punctuality, and return care?"
              className="mt-4 w-full rounded-[24px] border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-primary"
            />
          </div>
          <button
            type="button"
            disabled={submitMutation.isPending}
            onClick={() => submitMutation.mutate()}
            className="inline-flex items-center gap-2 rounded-[20px] bg-primary px-4 py-2.5 text-sm font-medium text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {submitMutation.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
            Submit renter review
          </button>
        </div>
      ) : (
        <div className="mt-5 rounded-[24px] border border-dashed border-slate-300 bg-slate-50 p-4 text-sm text-slate-600">
          {reviewState.reason || "Renter review is not available for this order yet."}
        </div>
      )}
    </article>
  );
}
