import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Loader2, MapPinned, ShieldCheck, UserRound } from "lucide-react";
import toast from "react-hot-toast";
import { Link } from "react-router-dom";

import {
  createSavedAddress,
  deleteSavedAddress,
  getRenterProfile,
  updateRenterProfile,
  updateSavedAddress,
  type SavedAddressPayload
} from "../../services/renter.service";
import { formatDateTime, formatStatusLabel } from "../../utils/memberUi";
import { useAuthStore } from "../../store/authStore";

const emptyAddressForm: SavedAddressPayload = {
  label: "",
  addressText: "",
  city: "",
  pincode: "",
  latitude: 0,
  longitude: 0,
  isDefault: false,
  deliveryNotes: ""
};

export function RenterProfilePage() {
  const queryClient = useQueryClient();
  const setUser = useAuthStore((state) => state.setUser);
  const currentUser = useAuthStore((state) => state.user);
  const [name, setName] = useState("");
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
    setAvatarUrl(profileQuery.data.avatarUrl ?? "");
  }, [profileQuery.data]);

  const profileMutation = useMutation({
    mutationFn: () => updateRenterProfile({ name: name.trim(), avatarUrl: avatarUrl.trim() || undefined }),
    onSuccess: async (result) => {
      toast.success("Profile updated");
      if (currentUser) {
        setUser({
          ...currentUser,
          name: result.name
        });
      }
      await queryClient.invalidateQueries({ queryKey: ["renter", "profile"] });
    },
    onError: (error: unknown) => {
      const axiosError = error as { response?: { data?: { message?: string } } };
      toast.error(axiosError.response?.data?.message || "Could not update your profile");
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
      addressForm.label.trim().length > 0 &&
      addressForm.addressText.trim().length >= 5 &&
      Number.isFinite(addressForm.latitude) &&
      Number.isFinite(addressForm.longitude),
    [addressForm]
  );

  if (!profileQuery.data) {
    return (
      <section className="rounded-[28px] border border-slate-200 bg-white p-8 text-sm text-slate-500 shadow-sm">
        Loading renter profile...
      </section>
    );
  }

  return (
    <div className="space-y-6">
      <section className="rounded-[28px] border border-slate-200 bg-white p-6 shadow-sm">
        <p className="text-sm font-semibold uppercase tracking-[0.24em] text-primary">Renter profile</p>
        <h2 className="mt-2 text-3xl font-bold text-slate-900">Keep your booking details ready</h2>
        <p className="mt-3 max-w-3xl text-sm leading-6 text-slate-600">
          Manage your public renter profile, saved delivery addresses, and verification status before the next order.
        </p>
      </section>

      <div className="grid gap-6 xl:grid-cols-[1.05fr_0.95fr]">
        <section className="space-y-6">
          <article className="rounded-[28px] border border-slate-200 bg-white p-6 shadow-sm">
            <div className="flex items-start gap-3">
              <UserRound className="mt-1 h-5 w-5 text-primary" />
              <div>
                <h3 className="text-xl font-semibold text-slate-900">Profile basics</h3>
                <p className="mt-2 text-sm text-slate-600">
                  This is the renter identity owners will recognize when they receive your bookings.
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
                <span className="text-sm font-medium text-slate-700">Avatar URL</span>
                <input
                  value={avatarUrl}
                  onChange={(event) => setAvatarUrl(event.target.value)}
                  className="mt-2 w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-primary"
                />
              </label>
              <div className="rounded-2xl bg-slate-50 p-4 text-sm text-slate-600">
                <p className="font-medium text-slate-500">Email</p>
                <p className="mt-2 text-slate-900">{profileQuery.data.email}</p>
              </div>
              <div className="rounded-2xl bg-slate-50 p-4 text-sm text-slate-600">
                <p className="font-medium text-slate-500">Phone</p>
                <p className="mt-2 text-slate-900">{profileQuery.data.phone}</p>
              </div>
            </div>

            <button
              type="button"
              disabled={profileMutation.isPending || !name.trim()}
              onClick={() => profileMutation.mutate()}
              className="mt-6 inline-flex items-center gap-2 rounded-2xl bg-primary px-4 py-3 text-sm font-medium text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {profileMutation.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
              Save profile
            </button>
          </article>

          <article className="rounded-[28px] border border-slate-200 bg-white p-6 shadow-sm">
            <div className="flex items-start gap-3">
              <MapPinned className="mt-1 h-5 w-5 text-primary" />
              <div>
                <h3 className="text-xl font-semibold text-slate-900">Saved delivery addresses</h3>
                <p className="mt-2 text-sm text-slate-600">
                  Save the addresses you use most often so checkout is faster during the booking wizard.
                </p>
              </div>
            </div>

            <div className="mt-6 grid gap-4 md:grid-cols-2">
              <label className="block">
                <span className="text-sm font-medium text-slate-700">Label</span>
                <input
                  value={addressForm.label}
                  onChange={(event) => setAddressForm((current) => ({ ...current, label: event.target.value }))}
                  placeholder="Home, site office, workshop"
                  className="mt-2 w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-primary"
                />
              </label>
              <label className="block">
                <span className="text-sm font-medium text-slate-700">City</span>
                <input
                  value={addressForm.city}
                  onChange={(event) => setAddressForm((current) => ({ ...current, city: event.target.value }))}
                  className="mt-2 w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-primary"
                />
              </label>
              <label className="block md:col-span-2">
                <span className="text-sm font-medium text-slate-700">Address</span>
                <textarea
                  rows={3}
                  value={addressForm.addressText}
                  onChange={(event) => setAddressForm((current) => ({ ...current, addressText: event.target.value }))}
                  className="mt-2 w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-primary"
                />
              </label>
              <label className="block">
                <span className="text-sm font-medium text-slate-700">Pincode</span>
                <input
                  value={addressForm.pincode}
                  onChange={(event) => setAddressForm((current) => ({ ...current, pincode: event.target.value }))}
                  className="mt-2 w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-primary"
                />
              </label>
              <label className="block">
                <span className="text-sm font-medium text-slate-700">Delivery notes</span>
                <input
                  value={addressForm.deliveryNotes}
                  onChange={(event) =>
                    setAddressForm((current) => ({ ...current, deliveryNotes: event.target.value }))
                  }
                  className="mt-2 w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-primary"
                />
              </label>
              <label className="block">
                <span className="text-sm font-medium text-slate-700">Latitude</span>
                <input
                  type="number"
                  step="0.000001"
                  value={addressForm.latitude}
                  onChange={(event) =>
                    setAddressForm((current) => ({
                      ...current,
                      latitude: Number(event.target.value)
                    }))
                  }
                  className="mt-2 w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-primary"
                />
              </label>
              <label className="block">
                <span className="text-sm font-medium text-slate-700">Longitude</span>
                <input
                  type="number"
                  step="0.000001"
                  value={addressForm.longitude}
                  onChange={(event) =>
                    setAddressForm((current) => ({
                      ...current,
                      longitude: Number(event.target.value)
                    }))
                  }
                  className="mt-2 w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-primary"
                />
              </label>
            </div>

            <label className="mt-4 inline-flex items-center gap-3 text-sm font-medium text-slate-700">
              <input
                type="checkbox"
                checked={addressForm.isDefault}
                onChange={(event) =>
                  setAddressForm((current) => ({ ...current, isDefault: event.target.checked }))
                }
                className="h-4 w-4 rounded border-slate-300 text-primary focus:ring-primary"
              />
              Make this the default delivery address
            </label>

            <div className="mt-5 flex flex-wrap gap-3">
              <button
                type="button"
                disabled={addressMutation.isPending || !canSaveAddress}
                onClick={() => addressMutation.mutate()}
                className="inline-flex items-center gap-2 rounded-2xl bg-primary px-4 py-3 text-sm font-medium text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {addressMutation.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
                {editingAddressId ? "Update address" : "Save new address"}
              </button>
              {editingAddressId && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingAddressId(null);
                    setAddressForm(emptyAddressForm);
                  }}
                  className="rounded-2xl border border-slate-200 px-4 py-3 text-sm font-medium text-slate-700 transition hover:border-primary hover:text-primary"
                >
                  Cancel edit
                </button>
              )}
            </div>

            <div className="mt-6 space-y-3">
              {profileQuery.data.savedAddresses.map((address) => (
                <article key={address.id} className="rounded-3xl border border-slate-200 bg-slate-50 p-4">
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h4 className="text-lg font-semibold text-slate-900">{address.label}</h4>
                        {address.isDefault && (
                          <span className="rounded-full bg-white px-3 py-1 text-xs font-semibold text-primary ring-1 ring-inset ring-blue-100">
                            Default
                          </span>
                        )}
                      </div>
                      <p className="mt-2 text-sm text-slate-600">{address.addressText}</p>
                      <p className="mt-1 text-sm text-slate-500">
                        {address.city ?? "City not set"} - {address.pincode ?? "No pincode"}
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
                            latitude: address.latitude,
                            longitude: address.longitude,
                            isDefault: address.isDefault,
                            deliveryNotes: address.deliveryNotes ?? ""
                          });
                        }}
                        className="rounded-2xl border border-slate-200 px-3 py-2 text-sm font-medium text-slate-700 transition hover:border-primary hover:text-primary"
                      >
                        Edit
                      </button>
                      {!address.isDefault && (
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
                          className="rounded-2xl border border-slate-200 px-3 py-2 text-sm font-medium text-slate-700 transition hover:border-primary hover:text-primary"
                        >
                          Make default
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => deleteAddressMutation.mutate(address.id)}
                        className="rounded-2xl border border-red-200 px-3 py-2 text-sm font-medium text-red-600 transition hover:bg-red-50"
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                </article>
              ))}

              {!profileQuery.data.savedAddresses.length && (
                <div className="rounded-3xl border border-dashed border-slate-300 bg-slate-50 p-5 text-sm text-slate-500">
                  No saved addresses yet. Add one above to speed up the booking flow.
                </div>
              )}
            </div>
          </article>
        </section>

        <section className="space-y-6">
          <article className="rounded-[28px] border border-slate-200 bg-white p-6 shadow-sm">
            <div className="flex items-start gap-3">
              <ShieldCheck className="mt-1 h-5 w-5 text-primary" />
              <div>
                <h3 className="text-xl font-semibold text-slate-900">Verification status</h3>
                <p className="mt-2 text-sm text-slate-600">
                  KYC status: {formatStatusLabel(profileQuery.data.kyc?.status ?? "NOT_SUBMITTED")}
                </p>
                <p className="mt-2 text-sm text-slate-600">
                  Email verified: {profileQuery.data.isEmailVerified ? "Yes" : "No"} - Phone verified:{" "}
                  {profileQuery.data.isPhoneVerified ? "Yes" : "No"}
                </p>
              </div>
            </div>

            <div className="mt-5 flex flex-wrap gap-3">
              <Link
                to="/app/kyc"
                className="rounded-2xl border border-slate-200 px-4 py-2.5 text-sm font-medium text-slate-700 transition hover:border-primary hover:text-primary"
              >
                Open KYC
              </Link>
              <Link
                to="/app/account"
                className="rounded-2xl border border-slate-200 px-4 py-2.5 text-sm font-medium text-slate-700 transition hover:border-primary hover:text-primary"
              >
                Account security
              </Link>
            </div>
          </article>

          <article className="rounded-[28px] border border-slate-200 bg-white p-6 shadow-sm">
            <h3 className="text-xl font-semibold text-slate-900">Recent delivery history</h3>
            <div className="mt-5 space-y-3">
              {profileQuery.data.recentDeliveryAddresses.map((address) => (
                <div key={address.id} className="rounded-3xl bg-slate-50 p-4">
                  <p className="text-sm font-medium text-slate-900">{address.addressText}</p>
                  <p className="mt-2 text-xs uppercase tracking-[0.18em] text-slate-400">
                    Used {formatDateTime(address.createdAt)}
                  </p>
                </div>
              ))}

              {!profileQuery.data.recentDeliveryAddresses.length && (
                <div className="rounded-3xl border border-dashed border-slate-300 bg-slate-50 p-5 text-sm text-slate-500">
                  Delivery history will appear here after your first renter order.
                </div>
              )}
            </div>
          </article>
        </section>
      </div>
    </div>
  );
}
