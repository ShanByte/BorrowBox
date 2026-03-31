import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Loader2, MapPin, PhoneCall, ShieldCheck, Video } from "lucide-react";
import toast from "react-hot-toast";
import { Link, useParams } from "react-router-dom";

import {
  acceptDeliveryJob,
  getDeliveryJobDetail,
  updateMyDeliveryJobStatus,
  type UpdateDeliveryJobStatusPayload
} from "../../services/member.service";
import {
  formatCurrency,
  formatDateTime,
  formatRelativeTimeFromNow,
  formatStatusLabel
} from "../../utils/memberUi";

export function DeliveryJobPage() {
  const { id = "" } = useParams();
  const queryClient = useQueryClient();
  const [proofVideoUrl, setProofVideoUrl] = useState("");
  const [confirmationOtp, setConfirmationOtp] = useState("");
  const [note, setNote] = useState("");

  const detailQuery = useQuery({
    queryKey: ["member", "delivery", "job", id],
    queryFn: () => getDeliveryJobDetail(id),
    enabled: Boolean(id)
  });

  const acceptMutation = useMutation({
    mutationFn: () => acceptDeliveryJob(id),
    onSuccess: async () => {
      toast.success("Delivery job accepted");
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["member", "delivery"] }),
        queryClient.invalidateQueries({ queryKey: ["member", "delivery", "job", id] }),
        queryClient.invalidateQueries({ queryKey: ["member", "orders"] })
      ]);
    },
    onError: (error: unknown) => {
      const axiosError = error as { response?: { data?: { message?: string } } };
      toast.error(axiosError.response?.data?.message || "Could not accept delivery job");
    }
  });

  const updateMutation = useMutation({
    mutationFn: (payload: UpdateDeliveryJobStatusPayload) => updateMyDeliveryJobStatus(id, payload),
    onSuccess: async () => {
      toast.success("Delivery job updated");
      setProofVideoUrl("");
      setConfirmationOtp("");
      setNote("");
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["member", "delivery"] }),
        queryClient.invalidateQueries({ queryKey: ["member", "delivery", "job", id] }),
        queryClient.invalidateQueries({ queryKey: ["member", "orders"] })
      ]);
    },
    onError: (error: unknown) => {
      const axiosError = error as { response?: { data?: { message?: string } } };
      toast.error(axiosError.response?.data?.message || "Could not update delivery job");
    }
  });

  const detail = detailQuery.data;
  const job = detail?.job;
  const nextAction = job?.nextAction ?? null;

  const actionPayload = useMemo<UpdateDeliveryJobStatusPayload | null>(() => {
    if (!nextAction) {
      return null;
    }

    return {
      status: nextAction.status as UpdateDeliveryJobStatusPayload["status"],
      proofVideoUrl: proofVideoUrl.trim() || undefined,
      confirmationOtp: confirmationOtp.trim() || undefined,
      note: note.trim() || undefined
    };
  }, [confirmationOtp, nextAction, note, proofVideoUrl]);

  if (detailQuery.isPending) {
    return (
      <div className="space-y-6">
        <div className="h-24 animate-pulse rounded-[28px] bg-slate-100" />
        <div className="h-96 animate-pulse rounded-[28px] bg-slate-100" />
      </div>
    );
  }

  if (!detail || !job) {
    return (
      <section className="rounded-[28px] border border-dashed border-slate-300 bg-white p-8 text-sm text-slate-500 shadow-sm">
        Delivery job detail could not be loaded.
      </section>
    );
  }

  return (
    <div className="space-y-6">
      <section className="rounded-[28px] border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div>
            <Link
              to="/delivery/dashboard"
              className="inline-flex items-center gap-2 text-sm font-medium text-primary"
            >
              <ArrowLeft className="h-4 w-4" />
              Back to dashboard
            </Link>
            <p className="mt-4 text-sm font-semibold uppercase tracking-[0.24em] text-primary">
              Delivery job
            </p>
            <h2 className="mt-2 text-3xl font-bold text-slate-900">{job.tool.name}</h2>
            <p className="mt-3 max-w-3xl text-sm leading-6 text-slate-600">
              Complete this job with the required proof videos and confirmation codes at each handoff.
            </p>
          </div>
          <span className="self-start rounded-full bg-slate-100 px-4 py-2 text-sm font-semibold text-slate-700">
            {formatStatusLabel(job.status)}
          </span>
        </div>
      </section>

      <div className="grid gap-6 xl:grid-cols-[1.15fr_0.85fr]">
        <section className="space-y-6">
          <article className="rounded-[28px] border border-slate-200 bg-white p-6 shadow-sm">
            <h3 className="text-xl font-semibold text-slate-900">Route summary</h3>
            <div className="mt-5 grid gap-4 md:grid-cols-2">
              <div className="rounded-3xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-600">
                <p className="font-medium text-slate-900">Pickup</p>
                <p className="mt-2">{job.pickupAddress}</p>
                <p className="mt-2 text-slate-500">Owner: {job.owner.name} • {job.owner.phone}</p>
              </div>
              <div className="rounded-3xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-600">
                <p className="font-medium text-slate-900">Dropoff</p>
                <p className="mt-2">{job.dropoffAddress}</p>
                <p className="mt-2 text-slate-500">Renter: {job.renter.name} • {job.renter.phone}</p>
              </div>
            </div>
            <div className="mt-4 flex flex-wrap gap-4 text-sm text-slate-600">
              <span>{job.distanceKm.toFixed(1)} km route</span>
              <span>{formatCurrency(job.charge)} payout</span>
              <span>{formatDateTime(job.rentalWindow.startDatetime)} pickup window</span>
              <span>
                {job.distanceFromAgentKm !== null
                  ? `${job.distanceFromAgentKm.toFixed(1)} km from your last location`
                  : "Agent distance unavailable"}
              </span>
            </div>
            <div className="mt-5 flex flex-wrap gap-3">
              <a
                href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(job.dropoffAddress)}`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-2 rounded-2xl border border-slate-200 px-4 py-3 text-sm font-medium text-slate-700 transition hover:border-primary hover:text-primary"
              >
                <MapPin className="h-4 w-4" />
                Open route
              </a>
              <a
                href={`tel:${job.renter.phone}`}
                className="inline-flex items-center gap-2 rounded-2xl border border-slate-200 px-4 py-3 text-sm font-medium text-slate-700 transition hover:border-primary hover:text-primary"
              >
                <PhoneCall className="h-4 w-4" />
                Call renter
              </a>
              <a
                href={`tel:${job.owner.phone}`}
                className="inline-flex items-center gap-2 rounded-2xl border border-slate-200 px-4 py-3 text-sm font-medium text-slate-700 transition hover:border-primary hover:text-primary"
              >
                <PhoneCall className="h-4 w-4" />
                Call owner
              </a>
            </div>
          </article>

          <article className="rounded-[28px] border border-slate-200 bg-white p-6 shadow-sm">
            <h3 className="text-xl font-semibold text-slate-900">Proof and handoff action</h3>
            <p className="mt-2 text-sm leading-6 text-slate-600">
              Each delivery milestone may require proof video or a participant confirmation code before you can continue.
            </p>

            {job.canAccept ? (
              <div className="mt-5 rounded-3xl border border-blue-200 bg-blue-50 p-5 text-sm text-slate-700">
                <p className="font-semibold text-slate-900">This job is available to accept.</p>
                <p className="mt-2">
                  Accept it to lock the assignment to your account and generate the first renter handoff code.
                </p>
                <button
                  type="button"
                  onClick={() => acceptMutation.mutate()}
                  disabled={acceptMutation.isPending}
                  className="mt-4 inline-flex items-center gap-2 rounded-2xl bg-primary px-4 py-3 text-sm font-medium text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {acceptMutation.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
                  Accept job
                </button>
              </div>
            ) : nextAction ? (
              <div className="mt-5 space-y-4">
                <div className="rounded-3xl border border-slate-200 bg-slate-50 p-5">
                  <p className="text-sm font-semibold uppercase tracking-[0.18em] text-slate-500">
                    Next action
                  </p>
                  <h4 className="mt-2 text-lg font-semibold text-slate-900">{nextAction.label}</h4>
                  <div className="mt-4 flex flex-wrap gap-3 text-xs font-medium text-slate-500">
                    {nextAction.proofRequired && (
                      <span className="rounded-full bg-white px-3 py-1 ring-1 ring-inset ring-slate-200">
                        Proof video required
                      </span>
                    )}
                    {nextAction.confirmationOtpRequired && (
                      <span className="rounded-full bg-white px-3 py-1 ring-1 ring-inset ring-slate-200">
                        Confirmation OTP required
                      </span>
                    )}
                  </div>
                </div>

                {nextAction.proofRequired && (
                  <label className="block">
                    <span className="text-sm font-medium text-slate-700">Proof video URL</span>
                    <input
                      value={proofVideoUrl}
                      onChange={(event) => setProofVideoUrl(event.target.value)}
                      placeholder="https://..."
                      className="mt-2 w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-primary"
                    />
                  </label>
                )}

                {nextAction.confirmationOtpRequired && (
                  <label className="block">
                    <span className="text-sm font-medium text-slate-700">Confirmation OTP</span>
                    <input
                      value={confirmationOtp}
                      onChange={(event) => setConfirmationOtp(event.target.value)}
                      placeholder="Enter the code shown to the participant"
                      className="mt-2 w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-primary"
                    />
                  </label>
                )}

                <label className="block">
                  <span className="text-sm font-medium text-slate-700">Job note</span>
                  <textarea
                    rows={4}
                    value={note}
                    onChange={(event) => setNote(event.target.value)}
                    placeholder="Optional operational note for this update."
                    className="mt-2 w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-primary"
                  />
                </label>

                <button
                  type="button"
                  onClick={() => actionPayload && updateMutation.mutate(actionPayload)}
                  disabled={
                    !actionPayload ||
                    updateMutation.isPending ||
                    (nextAction.proofRequired && !proofVideoUrl.trim()) ||
                    (nextAction.confirmationOtpRequired && !confirmationOtp.trim())
                  }
                  className="inline-flex items-center gap-2 rounded-2xl bg-primary px-4 py-3 text-sm font-medium text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {updateMutation.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
                  {nextAction.label}
                </button>
              </div>
            ) : (
              <div className="mt-5 rounded-3xl border border-emerald-200 bg-emerald-50 p-5 text-sm text-emerald-900">
                This job has completed the full return cycle.
              </div>
            )}
          </article>
        </section>

        <section className="space-y-6">
          <article className="rounded-[28px] border border-slate-200 bg-white p-6 shadow-sm">
            <h3 className="text-xl font-semibold text-slate-900">Profile readiness</h3>
            <div className="mt-5 space-y-3 rounded-3xl bg-slate-50 p-5 text-sm text-slate-600">
              <p>
                <span className="font-medium text-slate-900">Vehicle:</span>{" "}
                {detail.profile.vehicleLabel || "Not set"}
              </p>
              <p>
                <span className="font-medium text-slate-900">Coverage:</span>{" "}
                {detail.profile.coverageKm} km
              </p>
              <p>
                <span className="font-medium text-slate-900">Online:</span>{" "}
                {detail.profile.isOnline ? "Yes" : "No"}
              </p>
              <p>
                <span className="font-medium text-slate-900">Active jobs:</span>{" "}
                {detail.profile.activeJobsCount}
              </p>
            </div>
            <Link
              to="/delivery/profile"
              className="mt-4 inline-flex items-center gap-2 text-sm font-medium text-primary"
            >
              Open profile settings
            </Link>
          </article>

          <article className="rounded-[28px] border border-slate-200 bg-white p-6 shadow-sm">
            <div className="flex items-start gap-3">
              <ShieldCheck className="mt-1 h-5 w-5 text-primary" />
              <div>
                <h3 className="text-xl font-semibold text-slate-900">KYC and handoff notes</h3>
                <p className="mt-2 text-sm leading-6 text-slate-600">
                  Delivery acceptance requires approved KYC. Confirmation codes expire, so collect them at the handoff point.
                </p>
              </div>
            </div>

            <div className="mt-5 space-y-3 text-sm text-slate-600">
              <p>
                <span className="font-medium text-slate-900">KYC status:</span>{" "}
                {formatStatusLabel(detail.profile.kyc.latestStatus)}
              </p>
              <p>
                <span className="font-medium text-slate-900">Handoff proof:</span>{" "}
                {job.proofVideoPickupUrl ? "Pickup proof uploaded" : "Pickup proof pending"}
              </p>
              <p>
                <span className="font-medium text-slate-900">Delivery proof:</span>{" "}
                {job.proofVideoDeliveryUrl ? "Delivery proof uploaded" : "Delivery proof pending"}
              </p>
              <p>
                <span className="font-medium text-slate-900">Return proof:</span>{" "}
                {job.proofVideoReturnUrl ? "Return proof uploaded" : "Return proof pending"}
              </p>
              {job.deliveredAt && (
                <p>
                  <span className="font-medium text-slate-900">Delivered:</span>{" "}
                  {formatDateTime(job.deliveredAt)}
                </p>
              )}
              {job.returnedAt && (
                <p>
                  <span className="font-medium text-slate-900">Returned:</span>{" "}
                  {formatDateTime(job.returnedAt)}
                </p>
              )}
            </div>
          </article>

          <article className="rounded-[28px] border border-slate-200 bg-white p-6 shadow-sm">
            <div className="flex items-start gap-3">
              <Video className="mt-1 h-5 w-5 text-primary" />
              <div>
                <h3 className="text-xl font-semibold text-slate-900">Delivery timing</h3>
                <p className="mt-2 text-sm leading-6 text-slate-600">
                  Keep the pickup window and expected handoff timing visible so the customer interactions stay smooth.
                </p>
              </div>
            </div>
            <div className="mt-5 space-y-3 text-sm text-slate-600">
              <p>
                <span className="font-medium text-slate-900">Pickup window:</span>{" "}
                {formatDateTime(job.rentalWindow.startDatetime)}
              </p>
              <p>
                <span className="font-medium text-slate-900">Return deadline:</span>{" "}
                {formatDateTime(job.rentalWindow.endDatetime)}
              </p>
              <p>
                <span className="font-medium text-slate-900">Last profile update:</span>{" "}
                {formatRelativeTimeFromNow(detail.profile.lastSeenAt)}
              </p>
            </div>
          </article>
        </section>
      </div>
    </div>
  );
}
