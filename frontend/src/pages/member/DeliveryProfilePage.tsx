import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Loader2, MapPinned, ShieldCheck, Truck } from "lucide-react";
import toast from "react-hot-toast";

import { getDeliveryProfile, updateDeliveryProfile } from "../../services/member.service";
import { formatDateTime, formatStatusLabel } from "../../utils/memberUi";

export function DeliveryProfilePage() {
  const queryClient = useQueryClient();
  const profileQuery = useQuery({
    queryKey: ["member", "delivery", "profile"],
    queryFn: getDeliveryProfile
  });

  const [isOnline, setIsOnline] = useState(false);
  const [vehicleLabel, setVehicleLabel] = useState("");
  const [coverageKm, setCoverageKm] = useState("15");
  const [currentLat, setCurrentLat] = useState("");
  const [currentLng, setCurrentLng] = useState("");

  useEffect(() => {
    if (!profileQuery.data) {
      return;
    }

    setIsOnline(profileQuery.data.isOnline);
    setVehicleLabel(profileQuery.data.vehicleLabel);
    setCoverageKm(String(profileQuery.data.coverageKm));
    setCurrentLat(profileQuery.data.currentLat !== null ? String(profileQuery.data.currentLat) : "");
    setCurrentLng(profileQuery.data.currentLng !== null ? String(profileQuery.data.currentLng) : "");
  }, [profileQuery.data]);

  const updateMutation = useMutation({
    mutationFn: () =>
      updateDeliveryProfile({
        isOnline,
        vehicleLabel: vehicleLabel.trim(),
        coverageKm: Number(coverageKm),
        currentLat: currentLat.trim() ? Number(currentLat) : null,
        currentLng: currentLng.trim() ? Number(currentLng) : null
      }),
    onSuccess: async () => {
      toast.success("Delivery profile updated");
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["member", "delivery"] }),
        queryClient.invalidateQueries({ queryKey: ["member", "delivery", "profile"] })
      ]);
    },
    onError: (error: unknown) => {
      const axiosError = error as { response?: { data?: { message?: string } } };
      toast.error(axiosError.response?.data?.message || "Could not update delivery profile");
    }
  });

  if (profileQuery.isPending) {
    return (
      <div className="space-y-6">
        <div className="h-32 animate-pulse rounded-[28px] bg-slate-100" />
        <div className="h-96 animate-pulse rounded-[28px] bg-slate-100" />
      </div>
    );
  }

  const profile = profileQuery.data;

  if (!profile) {
    return (
      <section className="rounded-[28px] border border-dashed border-slate-300 bg-white p-8 text-sm text-slate-500 shadow-sm">
        Delivery profile could not be loaded.
      </section>
    );
  }

  return (
    <div className="space-y-6">
      <section className="rounded-[28px] border border-slate-200 bg-white p-6 shadow-sm">
        <p className="text-sm font-semibold uppercase tracking-[0.24em] text-primary">Delivery profile</p>
        <h2 className="mt-2 text-3xl font-bold text-slate-900">Set readiness and operating range</h2>
        <p className="mt-3 max-w-3xl text-sm leading-6 text-slate-600">
          Keep your vehicle details, online state, and working coverage updated so available jobs can match your delivery account.
        </p>
      </section>

      <div className="grid gap-6 xl:grid-cols-[1fr_0.9fr]">
        <section className="rounded-[28px] border border-slate-200 bg-white p-6 shadow-sm">
          <h3 className="text-xl font-semibold text-slate-900">Operating details</h3>
          <div className="mt-6 space-y-5">
            <label className="flex items-center justify-between rounded-3xl border border-slate-200 bg-slate-50 px-5 py-4">
              <div>
                <p className="font-medium text-slate-900">Online mode</p>
                <p className="mt-1 text-sm text-slate-500">
                  Turn this on when you are ready to accept nearby jobs.
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={isOnline}
                onClick={() => setIsOnline((value) => !value)}
                className={`relative h-8 w-14 rounded-full transition ${
                  isOnline ? "bg-primary" : "bg-slate-300"
                }`}
              >
                <span
                  className={`absolute top-1 h-6 w-6 rounded-full bg-white transition ${
                    isOnline ? "left-7" : "left-1"
                  }`}
                />
              </button>
            </label>

            <label className="block">
              <span className="text-sm font-medium text-slate-700">Vehicle label</span>
              <input
                value={vehicleLabel}
                onChange={(event) => setVehicleLabel(event.target.value)}
                placeholder="Cargo bike, scooter, mini van..."
                className="mt-2 w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-primary"
              />
            </label>

            <label className="block">
              <span className="text-sm font-medium text-slate-700">Coverage radius (km)</span>
              <input
                type="number"
                min={1}
                max={100}
                value={coverageKm}
                onChange={(event) => setCoverageKm(event.target.value)}
                className="mt-2 w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-primary"
              />
            </label>

            <div className="grid gap-4 md:grid-cols-2">
              <label className="block">
                <span className="text-sm font-medium text-slate-700">Current latitude</span>
                <input
                  value={currentLat}
                  onChange={(event) => setCurrentLat(event.target.value)}
                  placeholder="18.5204"
                  className="mt-2 w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-primary"
                />
              </label>
              <label className="block">
                <span className="text-sm font-medium text-slate-700">Current longitude</span>
                <input
                  value={currentLng}
                  onChange={(event) => setCurrentLng(event.target.value)}
                  placeholder="73.8567"
                  className="mt-2 w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-primary"
                />
              </label>
            </div>

            <button
              type="button"
              onClick={() => updateMutation.mutate()}
              disabled={
                updateMutation.isPending ||
                !vehicleLabel.trim() ||
                !coverageKm.trim()
              }
              className="inline-flex items-center gap-2 rounded-2xl bg-primary px-4 py-3 text-sm font-medium text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {updateMutation.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
              Save delivery profile
            </button>
          </div>
        </section>

        <section className="space-y-6">
          <article className="rounded-[28px] border border-slate-200 bg-white p-6 shadow-sm">
            <div className="flex items-start gap-3">
              <Truck className="mt-1 h-5 w-5 text-primary" />
              <div>
                <h3 className="text-xl font-semibold text-slate-900">Account snapshot</h3>
                <p className="mt-2 text-sm leading-6 text-slate-600">
                  The values below are what the delivery workspace uses for matching and readiness.
                </p>
              </div>
            </div>

            <div className="mt-5 space-y-3 rounded-3xl bg-slate-50 p-5 text-sm text-slate-600">
              <p><span className="font-medium text-slate-900">Email:</span> {profile.email}</p>
              <p><span className="font-medium text-slate-900">Phone:</span> {profile.phone}</p>
              <p><span className="font-medium text-slate-900">Online:</span> {profile.isOnline ? "Yes" : "No"}</p>
              <p><span className="font-medium text-slate-900">Vehicle:</span> {profile.vehicleLabel || "Not set"}</p>
              <p><span className="font-medium text-slate-900">Coverage:</span> {profile.coverageKm} km</p>
              <p><span className="font-medium text-slate-900">Active jobs:</span> {profile.activeJobsCount}</p>
              <p><span className="font-medium text-slate-900">Last seen:</span> {profile.lastSeenAt ? formatDateTime(profile.lastSeenAt) : "Not available"}</p>
            </div>
          </article>

          <article className="rounded-[28px] border border-slate-200 bg-white p-6 shadow-sm">
            <div className="flex items-start gap-3">
              <ShieldCheck className="mt-1 h-5 w-5 text-primary" />
              <div>
                <h3 className="text-xl font-semibold text-slate-900">KYC readiness</h3>
                <p className="mt-2 text-sm leading-6 text-slate-600">
                  KYC approval is required before this account can accept available jobs.
                </p>
              </div>
            </div>

            <div className="mt-5 rounded-3xl bg-slate-50 p-5 text-sm text-slate-600">
              <p>
                <span className="font-medium text-slate-900">KYC status:</span>{" "}
                {formatStatusLabel(profile.kyc.latestStatus)}
              </p>
              {profile.kyc.rejectionReason && (
                <p className="mt-2 text-red-600">{profile.kyc.rejectionReason}</p>
              )}
              {profile.kyc.reviewedAt && (
                <p className="mt-2">
                  Reviewed on {formatDateTime(profile.kyc.reviewedAt)}
                </p>
              )}
            </div>
          </article>

          <article className="rounded-[28px] border border-slate-200 bg-white p-6 shadow-sm">
            <div className="flex items-start gap-3">
              <MapPinned className="mt-1 h-5 w-5 text-primary" />
              <div>
                <h3 className="text-xl font-semibold text-slate-900">Location note</h3>
                <p className="mt-2 text-sm leading-6 text-slate-600">
                  Set a current latitude and longitude to improve how nearby job distances are ranked in the dashboard.
                </p>
              </div>
            </div>
          </article>
        </section>
      </div>
    </div>
  );
}
