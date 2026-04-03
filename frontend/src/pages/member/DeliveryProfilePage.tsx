import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Loader2, MapPinned, ShieldCheck, Truck, UserRound } from "lucide-react";
import toast from "react-hot-toast";

import { getMyAccountProfile, updateMyAccountProfile } from "../../services/account.service";
import { getDeliveryProfile, updateDeliveryProfile } from "../../services/member.service";
import { useAuthStore } from "../../store/authStore";
import type { BorrowBoxRole } from "../../utils/authNavigation";
import { getApiErrorMessage } from "../../utils/apiError";
import { formatDateTime, formatStatusLabel } from "../../utils/memberUi";

export function DeliveryProfilePage() {
  const queryClient = useQueryClient();
  const setUser = useAuthStore((state) => state.setUser);
  const currentUser = useAuthStore((state) => state.user);
  const accountQuery = useQuery({
    queryKey: ["account", "profile"],
    queryFn: getMyAccountProfile
  });
  const profileQuery = useQuery({
    queryKey: ["member", "delivery", "profile"],
    queryFn: getDeliveryProfile
  });

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [avatarUrl, setAvatarUrl] = useState("");
  const [isOnline, setIsOnline] = useState(false);
  const [vehicleLabel, setVehicleLabel] = useState("");
  const [coverageKm, setCoverageKm] = useState("15");

  useEffect(() => {
    if (!accountQuery.data) {
      return;
    }

    setName(accountQuery.data.name);
    setEmail(accountQuery.data.email);
    setPhone(accountQuery.data.phone);
    setAvatarUrl(accountQuery.data.avatarUrl ?? "");
  }, [accountQuery.data]);

  useEffect(() => {
    if (!profileQuery.data) {
      return;
    }

    setIsOnline(profileQuery.data.isOnline);
    setVehicleLabel(profileQuery.data.vehicleLabel);
    setCoverageKm(String(profileQuery.data.coverageKm));
  }, [profileQuery.data]);

  const accountMutation = useMutation({
    mutationFn: () =>
      updateMyAccountProfile({
        name: name.trim(),
        email: email.trim(),
        phone: phone.trim(),
        avatarUrl: avatarUrl.trim() || null
      }),
    onSuccess: async (result) => {
      toast.success("Account details updated");
      if (currentUser) {
        setUser({
          ...currentUser,
          name: result.name,
          email: result.email,
          roles: result.roles as BorrowBoxRole[],
          isEmailVerified: result.isEmailVerified,
          isPhoneVerified: result.isPhoneVerified
        });
      }
      await queryClient.invalidateQueries({ queryKey: ["account", "profile"] });
    },
    onError: (error: unknown) => {
      toast.error(getApiErrorMessage(error, "Could not update account details"));
    }
  });

  const updateMutation = useMutation({
    mutationFn: () =>
      updateDeliveryProfile({
        isOnline,
        vehicleLabel: vehicleLabel.trim(),
        coverageKm: Number(coverageKm),
        currentLat: null,
        currentLng: null
      }),
    onSuccess: async () => {
      toast.success("Delivery profile updated");
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["member", "delivery"] }),
        queryClient.invalidateQueries({ queryKey: ["member", "delivery", "profile"] })
      ]);
    },
    onError: (error: unknown) => {
      toast.error(getApiErrorMessage(error, "Could not update delivery profile"));
    }
  });

  if (profileQuery.isPending || accountQuery.isPending) {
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
        <section className="space-y-6">
          <article className="rounded-[28px] border border-slate-200 bg-white p-6 shadow-sm">
            <div className="flex items-start gap-3">
              <UserRound className="mt-1 h-5 w-5 text-primary" />
              <div>
                <h3 className="text-xl font-semibold text-slate-900">Editable account profile</h3>
                <p className="mt-2 text-sm leading-6 text-slate-600">
                  Keep your delivery identity current so admins and support always have the right contact details.
                </p>
              </div>
            </div>

            <div className="mt-6 grid gap-4 md:grid-cols-2">
              <label className="block">
                <span className="text-sm font-medium text-slate-700">Full name</span>
                <input
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  className="mt-2 w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-primary"
                />
              </label>
              <label className="block">
                <span className="text-sm font-medium text-slate-700">Email</span>
                <input
                  type="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  className="mt-2 w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-primary"
                />
              </label>
              <label className="block">
                <span className="text-sm font-medium text-slate-700">Phone</span>
                <input
                  value={phone}
                  onChange={(event) => setPhone(event.target.value)}
                  className="mt-2 w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-primary"
                />
              </label>
              <label className="block">
                <span className="text-sm font-medium text-slate-700">Avatar URL</span>
                <input
                  value={avatarUrl}
                  onChange={(event) => setAvatarUrl(event.target.value)}
                  placeholder="https://..."
                  className="mt-2 w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-primary"
                />
              </label>
            </div>

            <button
              type="button"
              onClick={() => accountMutation.mutate()}
              disabled={
                accountMutation.isPending || !name.trim() || !email.trim() || !phone.trim()
              }
              className="mt-5 inline-flex items-center gap-2 rounded-2xl bg-primary px-4 py-3 text-sm font-medium text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {accountMutation.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
              Save account details
            </button>
          </article>

          <article className="rounded-[28px] border border-slate-200 bg-white p-6 shadow-sm">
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

            <div className="rounded-3xl border border-[#d7ece7] bg-[#f4fbf8] px-5 py-4 text-sm leading-6 text-muted">
              BorrowBox no longer asks delivery agents for exact latitude and longitude. Keep
              your online status and coverage radius updated, and the workspace will use live job
              context instead of manual coordinates.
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
          </article>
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
              <p><span className="font-medium text-slate-900">Name:</span> {accountQuery.data?.name}</p>
              <p><span className="font-medium text-slate-900">Email:</span> {accountQuery.data?.email}</p>
              <p><span className="font-medium text-slate-900">Phone:</span> {accountQuery.data?.phone}</p>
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
                  Exact latitude and longitude are no longer required in this profile. Focus on
                  keeping the coverage radius accurate so nearby delivery work is matched cleanly.
                </p>
              </div>
            </div>
          </article>
        </section>
      </div>
    </div>
  );
}
