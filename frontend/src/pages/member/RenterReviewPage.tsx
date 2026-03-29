import { useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Loader2, Star } from "lucide-react";
import toast from "react-hot-toast";
import { Link, useNavigate, useParams } from "react-router-dom";

import { getRenterReviewStatus, submitRenterReview } from "../../services/renter.service";
import { formatDateTime } from "../../utils/memberUi";

function RatingInput({
  label,
  value,
  onChange
}: {
  label: string;
  value: number;
  onChange: (nextValue: number) => void;
}) {
  return (
    <div>
      <p className="text-sm font-medium text-slate-700">{label}</p>
      <div className="mt-3 flex gap-2">
        {[1, 2, 3, 4, 5].map((rating) => (
          <button
            key={rating}
            type="button"
            onClick={() => onChange(rating)}
            className={`rounded-2xl border px-3 py-2 transition ${
              rating <= value
                ? "border-amber-300 bg-amber-50 text-amber-600"
                : "border-slate-200 bg-white text-slate-400 hover:border-slate-300"
            }`}
          >
            <Star className={`h-5 w-5 ${rating <= value ? "fill-current" : ""}`} />
          </button>
        ))}
      </div>
    </div>
  );
}

export function RenterReviewPage() {
  const { orderId = "" } = useParams();
  const navigate = useNavigate();
  const [ownerRating, setOwnerRating] = useState(5);
  const [toolRating, setToolRating] = useState(5);
  const [ownerComment, setOwnerComment] = useState("");
  const [toolComment, setToolComment] = useState("");

  const reviewStatusQuery = useQuery({
    queryKey: ["renter", "review", orderId],
    queryFn: () => getRenterReviewStatus(orderId),
    enabled: Boolean(orderId)
  });

  const submitMutation = useMutation({
    mutationFn: () =>
      submitRenterReview(orderId, {
        ownerRating,
        ownerComment: ownerComment.trim() || undefined,
        toolRating,
        toolComment: toolComment.trim() || undefined
      }),
    onSuccess: () => {
      toast.success("Review submitted");
      navigate(`/my-orders/${orderId}`, { replace: true });
    },
    onError: (error: unknown) => {
      const axiosError = error as { response?: { data?: { message?: string } } };
      toast.error(axiosError.response?.data?.message || "Could not submit your review");
    }
  });

  const reviewStatus = reviewStatusQuery.data;

  if (!reviewStatus) {
    return (
      <section className="rounded-[28px] border border-slate-200 bg-white p-8 text-sm text-slate-500 shadow-sm">
        Loading review workflow...
      </section>
    );
  }

  return (
    <div className="space-y-6">
      <section className="rounded-[28px] border border-slate-200 bg-white p-6 shadow-sm">
        <p className="text-sm font-semibold uppercase tracking-[0.24em] text-primary">Review rental</p>
        <h2 className="mt-2 text-3xl font-bold text-slate-900">{reviewStatus.order.tool.name}</h2>
        <p className="mt-3 max-w-3xl text-sm leading-6 text-slate-600">
          Rate the owner experience and the tool itself once the rental has been completed.
        </p>
        <p className="mt-3 text-sm text-slate-500">
          Rental ended {formatDateTime(reviewStatus.order.actualReturnDatetime ?? reviewStatus.order.endDatetime)}
        </p>
      </section>

      {reviewStatus.existingReview ? (
        <section className="grid gap-6 xl:grid-cols-2">
          <article className="rounded-[28px] border border-slate-200 bg-white p-6 shadow-sm">
            <h3 className="text-xl font-semibold text-slate-900">Owner review already submitted</h3>
            <p className="mt-4 text-sm text-slate-600">
              Rating: {reviewStatus.existingReview.ownerReview?.rating ?? "Not submitted"}
            </p>
            <p className="mt-2 text-sm leading-6 text-slate-600">
              {reviewStatus.existingReview.ownerReview?.comment ?? "No written note was saved."}
            </p>
          </article>
          <article className="rounded-[28px] border border-slate-200 bg-white p-6 shadow-sm">
            <h3 className="text-xl font-semibold text-slate-900">Tool review already submitted</h3>
            <p className="mt-4 text-sm text-slate-600">
              Rating: {reviewStatus.existingReview.toolReview?.rating ?? "Not submitted"}
            </p>
            <p className="mt-2 text-sm leading-6 text-slate-600">
              {reviewStatus.existingReview.toolReview?.comment ?? "No written note was saved."}
            </p>
          </article>
        </section>
      ) : reviewStatus.eligible ? (
        <section className="rounded-[28px] border border-slate-200 bg-white p-6 shadow-sm">
          <div className="grid gap-6 xl:grid-cols-2">
            <article className="rounded-3xl bg-slate-50 p-5">
              <h3 className="text-xl font-semibold text-slate-900">Rate the owner</h3>
              <p className="mt-2 text-sm text-slate-600">
                Share how communication, readiness, and handoff felt during the booking.
              </p>
              <div className="mt-5">
                <RatingInput label="Owner rating" value={ownerRating} onChange={setOwnerRating} />
                <textarea
                  rows={5}
                  value={ownerComment}
                  onChange={(event) => setOwnerComment(event.target.value)}
                  placeholder="How was the owner interaction?"
                  className="mt-5 w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-primary"
                />
              </div>
            </article>

            <article className="rounded-3xl bg-slate-50 p-5">
              <h3 className="text-xl font-semibold text-slate-900">Rate the tool</h3>
              <p className="mt-2 text-sm text-slate-600">
                Talk about tool quality, condition, and how well it matched the listing.
              </p>
              <div className="mt-5">
                <RatingInput label="Tool rating" value={toolRating} onChange={setToolRating} />
                <textarea
                  rows={5}
                  value={toolComment}
                  onChange={(event) => setToolComment(event.target.value)}
                  placeholder="How did the tool perform during the rental?"
                  className="mt-5 w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-primary"
                />
              </div>
            </article>
          </div>

          <div className="mt-6 flex flex-wrap gap-3">
            <button
              type="button"
              disabled={submitMutation.isPending}
              onClick={() => submitMutation.mutate()}
              className="inline-flex items-center gap-2 rounded-2xl bg-primary px-4 py-3 text-sm font-medium text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {submitMutation.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
              Submit review
            </button>
            <Link
              to={`/my-orders/${orderId}`}
              className="inline-flex items-center gap-2 rounded-2xl border border-slate-200 px-4 py-3 text-sm font-medium text-slate-700 transition hover:border-primary hover:text-primary"
            >
              Back to order
            </Link>
          </div>
        </section>
      ) : (
        <section className="rounded-[28px] border border-dashed border-slate-300 bg-white p-8 text-sm text-slate-500 shadow-sm">
          {reviewStatus.reason ?? "Review submission is not available for this order yet."}
        </section>
      )}
    </div>
  );
}
