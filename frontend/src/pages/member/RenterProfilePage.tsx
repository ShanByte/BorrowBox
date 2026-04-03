import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Loader2, MapPinned, ShieldCheck, UserRound } from "lucide-react";
import toast from "react-hot-toast";
import { Link } from "react-router-dom";

import {
  WorkspaceChip,
  WorkspaceEmptyState,
  WorkspaceHero,
  WorkspacePanel
} from "../../components/member/WorkspacePrimitives";
import {
  createSavedAddress,
  deleteSavedAddress,
  getRenterProfile,
  updateSavedAddress,
  type SavedAddressPayload
} from "../../services/renter.service";
import { updateMyAccountProfile } from "../../services/account.service";
import { formatDateTime, formatStatusLabel } from "../../utils/memberUi";
import { useAuthStore } from "../../store/authStore";
import { getApiErrorMessage } from "../../utils/apiError";
import type { BorrowBoxRole } from "../../utils/authNavigation";

const emptyAddressForm: SavedAddressPayload = {
  label: "",
  addressText: "",
  city: "",
  pincode: "",
  isDefault: false,
  deliveryNotes: ""
};

export function RenterProfilePage() {
  const queryClient = useQueryClient();
  const setUser = useAuthStore((state) => state.setUser);
  const currentUser = useAuthStore((state) => state.user);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [avatarUrl, setAvatarUrl] = useState("");
  const [editingAddressId, setEditingAddressId] = useState<string | null>(null);
  const [addressForm, setAddressForm] = useState<SavedAddressPayload>(emptyAddressForm);

  const profileQuery = useQuery({
    queryKey: ["renter", "profile", "page"],
    queryFn: getRenterProfile
  });

  useEffect(() => {
    if (!profileQuery.data) {
      return;
    }

    setName(profileQuery.data.name);
    setEmail(profileQuery.data.email);
    setPhone(profileQuery.data.phone);
    setAvatarUrl(profileQuery.data.avatarUrl ?? "");
  }, [profileQuery.data]);

  const profileMutation = useMutation({
    mutationFn: () =>
      updateMyAccountProfile({
        name: name.trim(),
        email: email.trim(),
        phone: phone.trim(),
        avatarUrl: avatarUrl.trim() || null
      }),
    onSuccess: async (result) => {
      toast.success("Profile updated");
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
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["renter", "profile"] }),
        queryClient.invalidateQueries({ queryKey: ["account", "profile"] })
      ]);
    },
    onError: (error: unknown) => {
      toast.error(getApiErrorMessage(error, "Could not update your profile"));
    }
  });

  const addressMutation = useMutation({
    mutationFn: async () => {
      const payload = {
        ...addressForm,
        city: addressForm.city?.trim() || undefined,
        pincode: addressForm.pincode?.trim() || undefined,
        deliveryNotes: addressForm.deliveryNotes?.trim() || undefined
      };

      if (editingAddressId) {
        return updateSavedAddress(editingAddressId, payload);
      }

      return createSavedAddress(payload);
    },
    onSuccess: async () => {
      toast.success(editingAddressId ? "Saved address updated" : "Saved address created");
      setEditingAddressId(null);
      setAddressForm(emptyAddressForm);
      await queryClient.invalidateQueries({ queryKey: ["renter", "profile"] });
    },
    onError: (error: unknown) => {
      const axiosError = error as { response?: { data?: { message?: string } } };
      toast.error(axiosError.response?.data?.message || "Could not save the address");
    }
  });

  const deleteAddressMutation = useMutation({
    mutationFn: (addressId: string) => deleteSavedAddress(addressId),
    onSuccess: async () => {
      toast.success("Saved address removed");
      await queryClient.invalidateQueries({ queryKey: ["renter", "profile"] });
    },
    onError: (error: unknown) => {
      const axiosError = error as { response?: { data?: { message?: string } } };
      toast.error(axiosError.response?.data?.message || "Could not remove the address");
    }
  });

  const canSaveAddress = useMemo(
    () =>
      addressForm.label?.trim().length &&
      addressForm.addressText?.trim().length >= 5 &&
      addressForm.city?.trim().length &&
      addressForm.pincode?.trim().length,
    [addressForm]
  );

  if (!profileQuery.data) {
    return (
      <section className="product-card border border-slate-200 p-8 text-sm text-muted">
        Loading renter profile...
      </section>
    );
  }

  return (
    <div className="space-y-6">
      <WorkspaceHero
        kicker="Renter profile"
        title="Keep your booking details ready."
        description="Manage your renter identity, saved delivery addresses, and verification status before the next order."
        stats={[
          { label: "Saved addresses", value: String(profileQuery.data.savedAddresses.length), detail: "Fast checkout ready" },
          { label: "KYC", value: formatStatusLabel(profileQuery.data.kyc?.status ?? "NOT_SUBMITTED"), detail: "Verification state" },
          { label: "Verification", value: profileQuery.data.isEmailVerified ? "Verified" : "Pending", detail: profileQuery.data.isPhoneVerified ? "Phone verified" : "Phone pending" }
        ]}
      />

      <div className="grid gap-6 xl:grid-cols-[1.05fr_0.95fr]">
        <section className="space-y-6">
          <WorkspacePanel
            kicker="Profile"
            title="Profile basics"
            description="This is the renter identity owners recognize when they receive your bookings."
          >
            <div className="grid gap-4 md:grid-cols-2">
              <label className="block">
                <span className="text-sm font-semibold text-ink">Full name</span>
                <div className="input-shell mt-2">
                  <input
                    value={name}
                    onChange={(event) => setName(event.target.value)}
                    className="w-full bg-transparent text-sm text-ink outline-none"
                  />
                </div>
              </label>
              <label className="block">
                <span className="text-sm font-semibold text-ink">Email</span>
                <div className="input-shell mt-2">
                  <input
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    className="w-full bg-transparent text-sm text-ink outline-none"
                  />
                </div>
              </label>
              <label className="block">
                <span className="text-sm font-semibold text-ink">Phone</span>
                <div className="input-shell mt-2">
                  <input
                    value={phone}
                    onChange={(event) => setPhone(event.target.value)}
                    className="w-full bg-transparent text-sm text-ink outline-none"
                  />
                </div>
              </label>
              <label className="block md:col-span-2">
                <span className="text-sm font-semibold text-ink">Avatar URL</span>
                <div className="input-shell mt-2">
                  <input
                    value={avatarUrl}
                    onChange={(event) => setAvatarUrl(event.target.value)}
                    className="w-full bg-transparent text-sm text-ink outline-none"
                  />
                </div>
              </label>
              <div className="rounded-card bg-slate-50 p-4 text-sm text-muted">
                <p className="font-semibold text-slate-500">Email verification</p>
                <p className="mt-2 text-ink">
                  {profileQuery.data.isEmailVerified ? "Verified" : "Pending"}
                </p>
              </div>
              <div className="rounded-card bg-slate-50 p-4 text-sm text-muted">
                <p className="font-semibold text-slate-500">Phone verification</p>
                <p className="mt-2 text-ink">
                  {profileQuery.data.isPhoneVerified ? "Verified" : "Pending"}
                </p>
              </div>
            </div>

            <button
              type="button"
              disabled={profileMutation.isPending || !name.trim() || !email.trim() || !phone.trim()}
              onClick={() => profileMutation.mutate()}
              className="mt-6 inline-flex items-center gap-2 rounded-xl bg-accent px-5 py-3 text-sm font-semibold text-white transition-all hover:bg-accent-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {profileMutation.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
              Save profile
            </button>
          </WorkspacePanel>

          <WorkspacePanel
            kicker="Addresses"
            title="Saved delivery addresses"
            description="Save the addresses you use most often so checkout is faster during the booking wizard."
          >
            <div className="grid gap-4 md:grid-cols-2">
              <label className="block">
                <span className="text-sm font-semibold text-ink">Label</span>
                <div className="input-shell mt-2">
                  <input
                    value={addressForm.label}
                    onChange={(event) => setAddressForm((current) => ({ ...current, label: event.target.value }))}
                    placeholder="Home, site office, workshop"
                    className="w-full bg-transparent text-sm text-ink outline-none"
                  />
                </div>
              </label>
              <label className="block">
                <span className="text-sm font-semibold text-ink">City</span>
                <div className="input-shell mt-2">
                  <input
                    value={addressForm.city}
                    onChange={(event) => setAddressForm((current) => ({ ...current, city: event.target.value }))}
                    className="w-full bg-transparent text-sm text-ink outline-none"
                  />
                </div>
              </label>
              <label className="block md:col-span-2">
                <span className="text-sm font-semibold text-ink">Address</span>
                <div className="input-shell mt-2">
                  <textarea
                    rows={3}
                    value={addressForm.addressText}
                    onChange={(event) => setAddressForm((current) => ({ ...current, addressText: event.target.value }))}
                    className="w-full resize-none bg-transparent text-sm text-ink outline-none"
                  />
                </div>
              </label>
              <label className="block">
                <span className="text-sm font-semibold text-ink">Pincode</span>
                <div className="input-shell mt-2">
                  <input
                    value={addressForm.pincode}
                    onChange={(event) => setAddressForm((current) => ({ ...current, pincode: event.target.value }))}
                    className="w-full bg-transparent text-sm text-ink outline-none"
                  />
                </div>
              </label>
              <label className="block">
                <span className="text-sm font-semibold text-ink">Delivery notes</span>
                <div className="input-shell mt-2">
                  <input
                    value={addressForm.deliveryNotes}
                    onChange={(event) =>
                      setAddressForm((current) => ({ ...current, deliveryNotes: event.target.value }))
                    }
                    className="w-full bg-transparent text-sm text-ink outline-none"
                  />
                </div>
              </label>
            </div>

            <label className="mt-4 inline-flex items-center gap-3 text-sm font-semibold text-ink">
              <input
                type="checkbox"
                checked={Boolean(addressForm.isDefault)}
                onChange={(event) =>
                  setAddressForm((current) => ({ ...current, isDefault: event.target.checked }))
                }
                className="h-4 w-4 rounded border-slate-300 text-accent focus:ring-accent"
              />
              Make this the default delivery address
            </label>

            <div className="mt-5 flex flex-wrap gap-3">
              <button
                type="button"
                disabled={addressMutation.isPending || !canSaveAddress}
                onClick={() => addressMutation.mutate()}
                className="inline-flex items-center gap-2 rounded-xl bg-accent px-5 py-3 text-sm font-semibold text-white transition-all hover:bg-accent-700 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {addressMutation.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
                {editingAddressId ? "Update address" : "Save new address"}
              </button>
              {editingAddressId ? (
                <button
                  type="button"
                  onClick={() => {
                    setEditingAddressId(null);
                    setAddressForm(emptyAddressForm);
                  }}
                  className="rounded-xl border border-slate-200 px-5 py-3 text-sm font-semibold text-primary transition-all hover:border-primary"
                >
                  Cancel edit
                </button>
              ) : null}
            </div>

            <div className="mt-6 space-y-3">
              {profileQuery.data.savedAddresses.map((address) => (
                <article key={address.id} className="rounded-card border border-slate-200 bg-slate-50 p-4">
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h4 className="text-lg font-extrabold tracking-tight text-ink">{address.label}</h4>
                        {address.isDefault ? <WorkspaceChip tone="accent">Default</WorkspaceChip> : null}
                      </div>
                      <p className="mt-2 text-sm leading-6 text-muted">{address.addressText}</p>
                      <p className="mt-2 text-sm text-muted">
                        {address.city ?? "City not set"} · {address.pincode ?? "No pincode"}
                      </p>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingAddressId(address.id);
                          setAddressForm({
                            label: address.label,
                            addressText: address.addressText,
                            city: address.city ?? "",
                            pincode: address.pincode ?? "",
                            isDefault: address.isDefault,
                            deliveryNotes: address.deliveryNotes ?? ""
                          });
                        }}
                        className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-primary transition-all hover:border-primary"
                      >
                        Edit
                      </button>
                      {!address.isDefault ? (
                        <button
                          type="button"
                          onClick={() =>
                            updateSavedAddress(address.id, { isDefault: true })
                              .then(() => {
                                toast.success("Default address updated");
                                void queryClient.invalidateQueries({ queryKey: ["renter", "profile"] });
                              })
                              .catch((error: unknown) => {
                                const axiosError = error as { response?: { data?: { message?: string } } };
                                toast.error(axiosError.response?.data?.message || "Could not update default address");
                              })
                          }
                          className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-primary transition-all hover:border-primary"
                        >
                          Make default
                        </button>
                      ) : null}
                      <button
                        type="button"
                        onClick={() => deleteAddressMutation.mutate(address.id)}
                        className="rounded-xl border border-red-200 px-4 py-2 text-sm font-semibold text-red-600 transition-all hover:bg-red-50"
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                </article>
              ))}

              {!profileQuery.data.savedAddresses.length ? (
                <WorkspaceEmptyState
                  title="No saved addresses yet"
                  description="Add one above to speed up the booking flow and keep checkout friction low."
                />
              ) : null}
            </div>
          </WorkspacePanel>
        </section>

        <section className="space-y-6">
          <WorkspacePanel
            kicker="Security"
            title="Verification status"
            description="KYC, phone verification, and account access are all visible here."
          >
            <div className="space-y-3">
              <div className="rounded-card bg-slate-50 p-5">
                <div className="flex items-start gap-3">
                  <ShieldCheck className="mt-1 h-5 w-5 text-primary" />
                  <div>
                    <p className="font-semibold text-ink">
                      KYC status: {formatStatusLabel(profileQuery.data.kyc?.status ?? "NOT_SUBMITTED")}
                    </p>
                    <p className="mt-2 text-sm leading-6 text-muted">
                      Email verified: {profileQuery.data.isEmailVerified ? "Yes" : "No"} · Phone verified:{" "}
                      {profileQuery.data.isPhoneVerified ? "Yes" : "No"}
                    </p>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap gap-3">
                <Link
                  to="/app/kyc"
                  className="rounded-xl border-2 border-accent px-4 py-3 text-sm font-semibold text-accent transition-all hover:bg-accent hover:text-white"
                >
                  Open KYC
                </Link>
                <Link
                  to="/app/account"
                  className="rounded-xl border border-slate-200 px-4 py-3 text-sm font-semibold text-primary transition-all hover:border-primary"
                >
                  Account security
                </Link>
              </div>
            </div>
          </WorkspacePanel>

          <WorkspacePanel
            kicker="History"
            title="Recent delivery history"
            description="A quick look at the addresses already used in completed renter flows."
          >
            <div className="space-y-3">
              {profileQuery.data.recentDeliveryAddresses.map((address) => (
                <div key={address.id} className="rounded-card bg-slate-50 p-4">
                  <p className="text-sm font-semibold text-ink">{address.addressText}</p>
                  <p className="mt-2 text-xs font-semibold uppercase tracking-[0.14em] text-muted">
                    Used {formatDateTime(address.createdAt)}
                  </p>
                </div>
              ))}

              {!profileQuery.data.recentDeliveryAddresses.length ? (
                <WorkspaceEmptyState
                  title="No delivery history yet"
                  description="Delivery history will appear here after your first renter order."
                />
              ) : null}
            </div>
          </WorkspacePanel>
        </section>
      </div>
    </div>
  );
}
