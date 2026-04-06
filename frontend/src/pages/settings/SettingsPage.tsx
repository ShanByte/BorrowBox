import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { format } from "date-fns";
import {
  Download,
  Loader2,
  Plus,
  RotateCcw,
  Search,
  Settings2,
  ShieldCheck,
  Truck,
  UserCog,
  X
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import toast from "react-hot-toast";

import {
  addAdminByEmail,
  getAdminSettings,
  getAuditLogs,
  revokeAdminAccess,
  updateAdminSettings,
  type AdminSettingsResponse
} from "../../services/settingsAdmin.service";
import { cn, downloadCsv } from "../../utils/adminUi";

type SettingsTab = "platform" | "delivery" | "admins" | "audit";

const TABS: Array<{ key: SettingsTab; label: string; icon: typeof Settings2 }> = [
  { key: "platform", label: "Platform", icon: Settings2 },
  { key: "delivery", label: "Delivery", icon: Truck },
  { key: "admins", label: "Admins", icon: UserCog },
  { key: "audit", label: "Audit Log", icon: ShieldCheck }
];

type SettingsFormState = {
  platformFeeRenter: number;
  platformFeeOwner: number;
  kycRequired: boolean;
  maintenanceMode: boolean;
  deliveryBaseCharge: number;
  deliveryBaseDistanceKm: number;
  deliveryPerKmRate: number;
};

function buildFormState(data?: AdminSettingsResponse): SettingsFormState {
  return {
    platformFeeRenter: data?.settings.platformFeeRenter.value ?? 15,
    platformFeeOwner: data?.settings.platformFeeOwner.value ?? 15,
    kycRequired: data?.settings.kycRequired.value ?? true,
    maintenanceMode: data?.settings.maintenanceMode.value ?? false,
    deliveryBaseCharge: data?.settings.deliveryBaseCharge.value ?? 50,
    deliveryBaseDistanceKm: data?.settings.deliveryBaseDistanceKm.value ?? 7,
    deliveryPerKmRate: data?.settings.deliveryPerKmRate.value ?? 8
  };
}

function ToggleField({
  label,
  checked,
  onChange
}: {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <label className="flex items-center justify-between gap-4 rounded-2xl border border-gray-200 px-4 py-3 dark:border-gray-800">
      <span className="text-sm font-medium text-gray-700 dark:text-gray-300">{label}</span>
      <span className="relative inline-flex h-7 w-12 items-center">
        <input
          type="checkbox"
          checked={checked}
          onChange={(event) => onChange(event.target.checked)}
          className="peer sr-only"
        />
        <span className="absolute inset-0 rounded-full bg-gray-300 transition peer-checked:bg-primary dark:bg-gray-700" />
        <span className="absolute left-1 h-5 w-5 rounded-full bg-white transition peer-checked:translate-x-5" />
      </span>
    </label>
  );
}

function SettingMetaNote({
  setting
}: {
  setting: {
    updatedAt: string | null;
    updatedBy: { name: string } | null;
  };
}) {
  return (
    <p className="mt-2 text-xs text-gray-500 dark:text-gray-400">
      {setting.updatedAt && setting.updatedBy
        ? `Last updated by ${setting.updatedBy.name} at ${format(new Date(setting.updatedAt), "dd MMM yyyy, hh:mm a")}`
        : "Using default value"}
    </p>
  );
}

function AddAdminModal({
  open,
  onClose,
  onSubmit,
  isSubmitting
}: {
  open: boolean;
  onClose: () => void;
  onSubmit: (email: string) => void;
  isSubmitting: boolean;
}) {
  const [email, setEmail] = useState("");

  useEffect(() => {
    if (open) {
      setEmail("");
    }
  }, [open]);

  if (!open) {
    return null;
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-gray-950/60 px-4 py-6">
      <div className="w-full max-w-lg rounded-3xl bg-white p-6 shadow-2xl dark:bg-gray-900">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-sm font-semibold uppercase tracking-[0.24em] text-primary">
              Add Admin
            </p>
            <h2 className="mt-2 text-2xl font-semibold text-gray-900 dark:text-white">
              Grant admin access
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full p-2 text-gray-500 transition hover:bg-gray-100 hover:text-gray-900 dark:hover:bg-gray-800 dark:hover:text-white"
            aria-label="Close add admin modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <label className="mt-5 block">
          <span className="text-sm font-medium text-gray-700 dark:text-gray-300">Admin email</span>
          <input
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="name@example.com"
            className="mt-2 w-full rounded-2xl border border-gray-200 bg-white px-4 py-3 text-sm outline-none transition focus:border-primary dark:border-gray-700 dark:bg-gray-950 dark:text-white"
          />
        </label>

        <div className="mt-6 flex justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            className="rounded-2xl border border-gray-200 px-4 py-2.5 text-sm font-medium text-gray-700 transition hover:bg-gray-50 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-gray-800"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={!email.trim() || isSubmitting}
            onClick={() => onSubmit(email.trim())}
            className="inline-flex items-center gap-2 rounded-2xl bg-primary px-4 py-2.5 text-sm font-medium text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
            Add Admin
          </button>
        </div>
      </div>
    </div>
  );
}

function ConfirmRevokeAdminModal({
  admin,
  onClose,
  onConfirm,
  isSubmitting
}: {
  admin: AdminSettingsResponse["admins"][number] | null;
  onClose: () => void;
  onConfirm: () => void;
  isSubmitting: boolean;
}) {
  if (!admin) {
    return null;
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-gray-950/60 px-4 py-6">
      <div className="w-full max-w-lg rounded-3xl bg-white p-6 shadow-2xl dark:bg-gray-900">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-sm font-semibold uppercase tracking-[0.24em] text-primary">
              Revoke Admin
            </p>
            <h2 className="mt-2 text-2xl font-semibold text-gray-900 dark:text-white">
              {admin.name}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full p-2 text-gray-500 transition hover:bg-gray-100 hover:text-gray-900 dark:hover:bg-gray-800 dark:hover:text-white"
            aria-label="Close revoke admin modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <p className="mt-5 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700 dark:border-red-500/20 dark:bg-red-500/10 dark:text-red-200">
          This will remove admin access from {admin.email}.
        </p>

        <div className="mt-6 flex justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            className="rounded-2xl border border-gray-200 px-4 py-2.5 text-sm font-medium text-gray-700 transition hover:bg-gray-50 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-gray-800"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={isSubmitting}
            onClick={onConfirm}
            className="inline-flex items-center gap-2 rounded-2xl bg-red-600 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
            Revoke Admin
          </button>
        </div>
      </div>
    </div>
  );
}

export function SettingsPage() {
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState<SettingsTab>("platform");
  const [formState, setFormState] = useState<SettingsFormState>(buildFormState());
  const [auditSearch, setAuditSearch] = useState("");
  const [auditActorId, setAuditActorId] = useState("");
  const [auditResourceType, setAuditResourceType] = useState("");
  const [auditDateFrom, setAuditDateFrom] = useState("");
  const [auditDateTo, setAuditDateTo] = useState("");
  const [auditPage, setAuditPage] = useState(1);
  const [addAdminOpen, setAddAdminOpen] = useState(false);
  const [revokeAdmin, setRevokeAdmin] = useState<AdminSettingsResponse["admins"][number] | null>(null);

  const settingsQuery = useQuery({
    queryKey: ["admin", "settings"],
    queryFn: getAdminSettings
  });

  const auditLogsQuery = useQuery({
    queryKey: [
      "admin",
      "audit-logs",
      { auditSearch, auditActorId, auditResourceType, auditDateFrom, auditDateTo, auditPage }
    ],
    queryFn: () =>
      getAuditLogs({
        q: auditSearch || undefined,
        actorId: auditActorId || undefined,
        resourceType: auditResourceType || undefined,
        dateFrom: auditDateFrom && auditDateTo ? auditDateFrom : undefined,
        dateTo: auditDateFrom && auditDateTo ? auditDateTo : undefined,
        page: auditPage,
        limit: 10
      }),
    enabled: activeTab === "audit"
  });

  useEffect(() => {
    setFormState(buildFormState(settingsQuery.data));
  }, [settingsQuery.data]);

  const updateSettingsMutation = useMutation({
    mutationFn: updateAdminSettings,
    onSuccess: () => {
      toast.success("Settings updated");
      void queryClient.invalidateQueries({ queryKey: ["admin", "settings"] });
      void queryClient.invalidateQueries({ queryKey: ["admin", "notifications"] });
      void queryClient.invalidateQueries({ queryKey: ["admin", "audit-logs"] });
    },
    onError: () => {
      toast.error("Failed to update settings");
    }
  });

  const addAdminMutation = useMutation({
    mutationFn: addAdminByEmail,
    onSuccess: () => {
      toast.success("Admin access granted");
      setAddAdminOpen(false);
      void queryClient.invalidateQueries({ queryKey: ["admin", "settings"] });
      void queryClient.invalidateQueries({ queryKey: ["admin", "notifications"] });
      void queryClient.invalidateQueries({ queryKey: ["admin", "audit-logs"] });
    },
    onError: () => {
      toast.error("Failed to add admin");
    }
  });

  const revokeAdminMutation = useMutation({
    mutationFn: revokeAdminAccess,
    onSuccess: () => {
      toast.success("Admin access revoked");
      setRevokeAdmin(null);
      void queryClient.invalidateQueries({ queryKey: ["admin", "settings"] });
      void queryClient.invalidateQueries({ queryKey: ["admin", "notifications"] });
      void queryClient.invalidateQueries({ queryKey: ["admin", "audit-logs"] });
    },
    onError: () => {
      toast.error("Failed to revoke admin");
    }
  });

  const deliveryPreview = useMemo(() => {
    const distance = 10;
    const extraDistance = Math.max(distance - formState.deliveryBaseDistanceKm, 0);
    return extraDistance > 0
      ? formState.deliveryBaseCharge + extraDistance * formState.deliveryPerKmRate
      : formState.deliveryBaseCharge;
  }, [
    formState.deliveryBaseCharge,
    formState.deliveryBaseDistanceKm,
    formState.deliveryPerKmRate
  ]);

  const auditRows = auditLogsQuery.data?.items ?? [];

  const savePlatformSettings = () => {
    updateSettingsMutation.mutate({
      platformFeeRenter: formState.platformFeeRenter,
      platformFeeOwner: formState.platformFeeOwner,
      kycRequired: formState.kycRequired,
      maintenanceMode: formState.maintenanceMode
    });
  };

  const saveDeliverySettings = () => {
    updateSettingsMutation.mutate({
      deliveryBaseCharge: formState.deliveryBaseCharge,
      deliveryBaseDistanceKm: formState.deliveryBaseDistanceKm,
      deliveryPerKmRate: formState.deliveryPerKmRate
    });
  };

  if (settingsQuery.isPending) {
    return (
      <section className="py-6">
        <div className="mb-8">
          <div className="h-4 w-32 animate-pulse rounded bg-gray-200 dark:bg-gray-800" />
          <div className="mt-4 h-8 w-52 animate-pulse rounded bg-gray-200 dark:bg-gray-800" />
        </div>
        <div className="rounded-3xl border border-gray-200 bg-white p-5 shadow-sm dark:border-gray-800 dark:bg-gray-900">
          <div className="h-12 w-full animate-pulse rounded-2xl bg-gray-200 dark:bg-gray-800" />
          <div className="mt-6 grid gap-4 xl:grid-cols-2">
            <div className="h-80 animate-pulse rounded-3xl bg-gray-200 dark:bg-gray-800" />
            <div className="h-80 animate-pulse rounded-3xl bg-gray-200 dark:bg-gray-800" />
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="py-6">
      <div className="mb-8">
        <p className="text-sm font-semibold uppercase tracking-[0.24em] text-primary">
          System Control
        </p>
        <h1 className="mt-2 text-3xl font-bold text-gray-900 dark:text-white">Settings</h1>
        <p className="mt-2 text-sm text-gray-600 dark:text-gray-400">
          Manage platform rules, delivery pricing, admin access, and the audit trail.
        </p>
      </div>

      <div className="rounded-3xl border border-gray-200 bg-white p-5 shadow-sm dark:border-gray-800 dark:bg-gray-900">
        <div className="flex flex-wrap gap-2 rounded-2xl bg-gray-100 p-1 dark:bg-gray-800">
          {TABS.map((tab) => {
            const Icon = tab.icon;

            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => setActiveTab(tab.key)}
                className={cn(
                  "inline-flex items-center gap-2 rounded-2xl px-4 py-2 text-sm font-medium transition",
                  activeTab === tab.key
                    ? "bg-primary text-white"
                    : "text-gray-600 hover:bg-white dark:text-gray-300 dark:hover:bg-gray-700"
                )}
              >
                <Icon className="h-4 w-4" />
                {tab.label}
              </button>
            );
          })}
        </div>

        {activeTab === "platform" && settingsQuery.data && (
          <div className="mt-6 grid gap-6 xl:grid-cols-[minmax(0,1.2fr)_360px]">
            <div className="rounded-3xl border border-gray-200 p-5 dark:border-gray-800">
              <h2 className="text-lg font-semibold text-gray-900 dark:text-white">
                Platform Rules
              </h2>
              <div className="mt-5 space-y-5">
                <label className="block">
                  <span className="text-sm font-medium text-gray-700 dark:text-gray-300">
                    Platform fee renter (%)
                  </span>
                  <input
                    type="number"
                    min="0"
                    max="100"
                    value={formState.platformFeeRenter}
                    onChange={(event) =>
                      setFormState((current) => ({
                        ...current,
                        platformFeeRenter: Number(event.target.value)
                      }))
                    }
                    className="mt-2 w-full rounded-2xl border border-gray-200 bg-white px-4 py-3 text-sm outline-none transition focus:border-primary dark:border-gray-700 dark:bg-gray-950 dark:text-white"
                  />
                  <SettingMetaNote setting={settingsQuery.data.settings.platformFeeRenter} />
                </label>

                <label className="block">
                  <span className="text-sm font-medium text-gray-700 dark:text-gray-300">
                    Platform fee owner (%)
                  </span>
                  <input
                    type="number"
                    min="0"
                    max="100"
                    value={formState.platformFeeOwner}
                    onChange={(event) =>
                      setFormState((current) => ({
                        ...current,
                        platformFeeOwner: Number(event.target.value)
                      }))
                    }
                    className="mt-2 w-full rounded-2xl border border-gray-200 bg-white px-4 py-3 text-sm outline-none transition focus:border-primary dark:border-gray-700 dark:bg-gray-950 dark:text-white"
                  />
                  <SettingMetaNote setting={settingsQuery.data.settings.platformFeeOwner} />
                </label>

                <div>
                  <ToggleField
                    label="KYC required before renting"
                    checked={formState.kycRequired}
                    onChange={(checked) =>
                      setFormState((current) => ({
                        ...current,
                        kycRequired: checked
                      }))
                    }
                  />
                  <SettingMetaNote setting={settingsQuery.data.settings.kycRequired} />
                </div>

                <div>
                  <ToggleField
                    label="Maintenance mode"
                    checked={formState.maintenanceMode}
                    onChange={(checked) =>
                      setFormState((current) => ({
                        ...current,
                        maintenanceMode: checked
                      }))
                    }
                  />
                  <SettingMetaNote setting={settingsQuery.data.settings.maintenanceMode} />
                </div>
              </div>

              <button
                type="button"
                onClick={savePlatformSettings}
                disabled={updateSettingsMutation.isPending}
                className="mt-6 inline-flex items-center gap-2 rounded-2xl bg-primary px-4 py-2.5 text-sm font-medium text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {updateSettingsMutation.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
                Save Platform Settings
              </button>
            </div>

            <aside className="rounded-3xl border border-gray-200 bg-gradient-to-br from-blue-50 to-white p-5 dark:border-gray-800 dark:from-blue-500/10 dark:to-gray-900">
              <p className="text-sm font-semibold uppercase tracking-[0.24em] text-primary">
                Platform Overview
              </p>
              <div className="mt-5 space-y-4">
                <div className="rounded-2xl bg-white/80 p-4 dark:bg-gray-950/70">
                  <p className="text-xs font-semibold uppercase tracking-[0.18em] text-gray-500 dark:text-gray-400">
                    Fee split
                  </p>
                  <p className="mt-2 text-lg font-semibold text-gray-900 dark:text-white">
                    Renter {formState.platformFeeRenter}% • Owner {formState.platformFeeOwner}%
                  </p>
                </div>
                <div className="rounded-2xl bg-white/80 p-4 dark:bg-gray-950/70">
                  <p className="text-xs font-semibold uppercase tracking-[0.18em] text-gray-500 dark:text-gray-400">
                    Verification
                  </p>
                  <p className="mt-2 text-lg font-semibold text-gray-900 dark:text-white">
                    {formState.kycRequired ? "KYC required" : "KYC optional"}
                  </p>
                </div>
                <div className="rounded-2xl bg-white/80 p-4 dark:bg-gray-950/70">
                  <p className="text-xs font-semibold uppercase tracking-[0.18em] text-gray-500 dark:text-gray-400">
                    Platform mode
                  </p>
                  <p className="mt-2 text-lg font-semibold text-gray-900 dark:text-white">
                    {formState.maintenanceMode ? "Maintenance enabled" : "Marketplace live"}
                  </p>
                </div>
                <div className="rounded-2xl bg-white/80 p-4 dark:bg-gray-950/70">
                  <p className="text-xs font-semibold uppercase tracking-[0.18em] text-gray-500 dark:text-gray-400">
                    Admin seats
                  </p>
                  <p className="mt-2 text-lg font-semibold text-gray-900 dark:text-white">
                    {settingsQuery.data.admins.length} active admins
                  </p>
                </div>
              </div>
            </aside>
          </div>
        )}

        {activeTab === "delivery" && settingsQuery.data && (
          <div className="mt-6 grid gap-6 xl:grid-cols-[minmax(0,1.3fr)_360px]">
            <div className="rounded-3xl border border-gray-200 p-5 dark:border-gray-800">
              <h2 className="text-lg font-semibold text-gray-900 dark:text-white">
                Delivery Pricing
              </h2>
              <div className="mt-5 space-y-5">
                <label className="block">
                  <span className="text-sm font-medium text-gray-700 dark:text-gray-300">
                    Base charge (₹)
                  </span>
                  <input
                    type="number"
                    min="0"
                    value={formState.deliveryBaseCharge}
                    onChange={(event) =>
                      setFormState((current) => ({
                        ...current,
                        deliveryBaseCharge: Number(event.target.value)
                      }))
                    }
                    className="mt-2 w-full rounded-2xl border border-gray-200 bg-white px-4 py-3 text-sm outline-none transition focus:border-primary dark:border-gray-700 dark:bg-gray-950 dark:text-white"
                  />
                  <SettingMetaNote setting={settingsQuery.data.settings.deliveryBaseCharge} />
                </label>

                <label className="block">
                  <span className="text-sm font-medium text-gray-700 dark:text-gray-300">
                    Base distance (km)
                  </span>
                  <input
                    type="number"
                    min="0"
                    value={formState.deliveryBaseDistanceKm}
                    onChange={(event) =>
                      setFormState((current) => ({
                        ...current,
                        deliveryBaseDistanceKm: Number(event.target.value)
                      }))
                    }
                    className="mt-2 w-full rounded-2xl border border-gray-200 bg-white px-4 py-3 text-sm outline-none transition focus:border-primary dark:border-gray-700 dark:bg-gray-950 dark:text-white"
                  />
                  <SettingMetaNote setting={settingsQuery.data.settings.deliveryBaseDistanceKm} />
                </label>

                <label className="block">
                  <span className="text-sm font-medium text-gray-700 dark:text-gray-300">
                    Per-km rate (₹)
                  </span>
                  <input
                    type="number"
                    min="0"
                    value={formState.deliveryPerKmRate}
                    onChange={(event) =>
                      setFormState((current) => ({
                        ...current,
                        deliveryPerKmRate: Number(event.target.value)
                      }))
                    }
                    className="mt-2 w-full rounded-2xl border border-gray-200 bg-white px-4 py-3 text-sm outline-none transition focus:border-primary dark:border-gray-700 dark:bg-gray-950 dark:text-white"
                  />
                  <SettingMetaNote setting={settingsQuery.data.settings.deliveryPerKmRate} />
                </label>
              </div>

              <button
                type="button"
                onClick={saveDeliverySettings}
                disabled={updateSettingsMutation.isPending}
                className="mt-6 inline-flex items-center gap-2 rounded-2xl bg-primary px-4 py-2.5 text-sm font-medium text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {updateSettingsMutation.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
                Save Delivery Settings
              </button>
            </div>

            <aside className="rounded-3xl border border-gray-200 bg-gradient-to-br from-blue-50 to-white p-5 dark:border-gray-800 dark:from-blue-500/10 dark:to-gray-900">
              <p className="text-sm font-semibold uppercase tracking-[0.24em] text-primary">
                Formula Preview
              </p>
              <p className="mt-4 text-3xl font-semibold text-gray-900 dark:text-white">
                10 km → ₹{deliveryPreview.toFixed(0)}
              </p>
              <p className="mt-3 text-sm text-gray-600 dark:text-gray-400">
                Base charge applies up to {formState.deliveryBaseDistanceKm} km. Beyond that,
                each extra km adds ₹{formState.deliveryPerKmRate}.
              </p>
            </aside>
          </div>
        )}

        {activeTab === "admins" && settingsQuery.data && (
          <div className="mt-6 rounded-3xl border border-gray-200 p-5 dark:border-gray-800">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-semibold text-gray-900 dark:text-white">Admins</h2>
                <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
                  Grant or revoke admin access.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setAddAdminOpen(true)}
                className="inline-flex items-center gap-2 rounded-2xl bg-primary px-4 py-2.5 text-sm font-medium text-white transition hover:bg-blue-700"
              >
                <Plus className="h-4 w-4" />
                Add Admin
              </button>
            </div>

            <div className="mt-5 overflow-hidden rounded-3xl border border-gray-200 dark:border-gray-800">
              <table className="min-w-full divide-y divide-gray-200 dark:divide-gray-800">
                <thead className="bg-gray-50 dark:bg-gray-950">
                  <tr>
                    {["Name", "Email", "Last login", "Actions"].map((header) => (
                      <th
                        key={header}
                        className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-[0.18em] text-gray-500 dark:text-gray-400"
                      >
                        {header}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200 dark:divide-gray-800">
                  {settingsQuery.data.admins.map((admin) => (
                    <tr key={admin.id} className="transition hover:bg-blue-50/60 dark:hover:bg-blue-500/10">
                      <td className="px-4 py-4 text-sm font-medium text-gray-900 dark:text-white">
                        {admin.name}
                      </td>
                      <td className="px-4 py-4 text-sm text-gray-700 dark:text-gray-200">
                        {admin.email}
                      </td>
                      <td className="px-4 py-4 text-sm text-gray-700 dark:text-gray-200">
                        {admin.lastLogin
                          ? format(new Date(admin.lastLogin), "dd MMM yyyy, hh:mm a")
                          : "Never"}
                      </td>
                      <td className="px-4 py-4 text-sm">
                        <button
                          type="button"
                          disabled={admin.isCurrentUser}
                          onClick={() => setRevokeAdmin(admin)}
                          className="rounded-2xl border border-red-200 px-3 py-2 text-sm font-medium text-red-600 transition hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-red-500/20 dark:hover:bg-red-500/10"
                        >
                          Revoke Admin
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {activeTab === "audit" && (
          <div className="mt-6 rounded-3xl border border-gray-200 p-5 dark:border-gray-800">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-semibold text-gray-900 dark:text-white">Audit Log</h2>
                <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
                  Read-only record of platform changes and access updates.
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  downloadCsv(
                    "borrowbox-audit-log.csv",
                    auditRows.map((log) => ({
                      Actor: `${log.actor.name} (${log.actor.email})`,
                      Action: log.action,
                      Resource: `${log.resourceType}:${log.resourceId}`,
                      OldValue: JSON.stringify(log.oldValue),
                      NewValue: JSON.stringify(log.newValue),
                      IP: log.ipAddress ?? "",
                      Timestamp: log.createdAt
                    }))
                  )
                }
                className="inline-flex items-center gap-2 rounded-2xl border border-gray-200 px-4 py-2.5 text-sm font-medium text-gray-700 transition hover:bg-gray-50 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-gray-800"
              >
                <Download className="h-4 w-4" />
                Export CSV
              </button>
            </div>

            <div className="mt-5 grid gap-3 xl:grid-cols-[minmax(0,1fr)_220px_220px_180px_180px_auto]">
              <label className="relative block">
                <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
                <input
                  value={auditSearch}
                  onChange={(event) => {
                    setAuditSearch(event.target.value);
                    setAuditPage(1);
                  }}
                  placeholder="Search actor, action, or resource"
                  className="w-full rounded-2xl border border-gray-200 bg-white py-3 pl-11 pr-4 text-sm outline-none transition focus:border-primary dark:border-gray-700 dark:bg-gray-950 dark:text-white"
                />
              </label>

              <select
                value={auditActorId}
                onChange={(event) => {
                  setAuditActorId(event.target.value);
                  setAuditPage(1);
                }}
                className="rounded-2xl border border-gray-200 bg-white px-4 py-3 text-sm outline-none transition focus:border-primary dark:border-gray-700 dark:bg-gray-950 dark:text-white"
              >
                <option value="">All actors</option>
                {settingsQuery.data?.admins.map((admin) => (
                  <option key={admin.id} value={admin.id}>
                    {admin.name}
                  </option>
                ))}
              </select>

              <select
                value={auditResourceType}
                onChange={(event) => {
                  setAuditResourceType(event.target.value);
                  setAuditPage(1);
                }}
                className="rounded-2xl border border-gray-200 bg-white px-4 py-3 text-sm outline-none transition focus:border-primary dark:border-gray-700 dark:bg-gray-950 dark:text-white"
              >
                <option value="">All resources</option>
                <option value="PLATFORM_SETTING">PLATFORM_SETTING</option>
                <option value="USER">USER</option>
                <option value="SUBSCRIPTION">SUBSCRIPTION</option>
                <option value="DELIVERY_JOB">DELIVERY_JOB</option>
                <option value="PAYMENT">PAYMENT</option>
              </select>

              <input
                type="date"
                value={auditDateFrom}
                onChange={(event) => {
                  setAuditDateFrom(event.target.value);
                  setAuditPage(1);
                }}
                className="rounded-2xl border border-gray-200 bg-white px-4 py-3 text-sm outline-none transition focus:border-primary dark:border-gray-700 dark:bg-gray-950 dark:text-white"
              />

              <input
                type="date"
                value={auditDateTo}
                onChange={(event) => {
                  setAuditDateTo(event.target.value);
                  setAuditPage(1);
                }}
                className="rounded-2xl border border-gray-200 bg-white px-4 py-3 text-sm outline-none transition focus:border-primary dark:border-gray-700 dark:bg-gray-950 dark:text-white"
              />

              <button
                type="button"
                onClick={() => {
                  setAuditSearch("");
                  setAuditActorId("");
                  setAuditResourceType("");
                  setAuditDateFrom("");
                  setAuditDateTo("");
                  setAuditPage(1);
                }}
                className="inline-flex items-center gap-2 rounded-2xl border border-gray-200 px-4 py-3 text-sm font-medium text-gray-700 transition hover:bg-gray-50 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-gray-800"
              >
                <RotateCcw className="h-4 w-4" />
                Reset
              </button>
            </div>

            <div className="mt-6 overflow-hidden rounded-3xl border border-gray-200 dark:border-gray-800">
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-gray-200 dark:divide-gray-800">
                  <thead className="bg-gray-50 dark:bg-gray-950">
                    <tr>
                      {["Actor", "Action", "Resource", "Old Value", "New Value", "IP", "Timestamp"].map(
                        (header) => (
                          <th
                            key={header}
                            className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-[0.18em] text-gray-500 dark:text-gray-400"
                          >
                            {header}
                          </th>
                        )
                      )}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-200 dark:divide-gray-800">
                    {auditLogsQuery.isPending ? (
                      Array.from({ length: 6 }, (_, index) => (
                        <tr key={index}>
                          <td colSpan={7} className="px-4 py-4">
                            <div className="h-12 animate-pulse rounded-2xl bg-gray-100 dark:bg-gray-800" />
                          </td>
                        </tr>
                      ))
                    ) : auditRows.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="px-4 py-14">
                          <div className="flex flex-col items-center justify-center text-center">
                            <div className="flex h-14 w-14 items-center justify-center rounded-full bg-blue-50 text-primary dark:bg-blue-500/10 dark:text-blue-300">
                              <ShieldCheck className="h-6 w-6" />
                            </div>
                            <p className="mt-4 text-lg font-semibold text-gray-900 dark:text-white">
                              No audit logs found
                            </p>
                            <p className="mt-2 text-sm text-gray-500 dark:text-gray-400">
                              Try widening the current filters.
                            </p>
                          </div>
                        </td>
                      </tr>
                    ) : (
                      auditRows.map((log) => (
                        <tr key={log.id} className="transition hover:bg-blue-50/60 dark:hover:bg-blue-500/10">
                          <td className="px-4 py-4 align-top text-sm">
                            <div>
                              <p className="font-medium text-gray-900 dark:text-white">
                                {log.actor.name}
                              </p>
                              <p className="text-xs text-gray-500 dark:text-gray-400">
                                {log.actor.email}
                              </p>
                            </div>
                          </td>
                          <td className="px-4 py-4 align-top text-sm text-gray-700 dark:text-gray-200">
                            {log.action}
                          </td>
                          <td className="px-4 py-4 align-top text-sm text-gray-700 dark:text-gray-200">
                            {log.resourceType}:{log.resourceId}
                          </td>
                          <td className="px-4 py-4 align-top text-xs text-gray-600 dark:text-gray-300">
                            <pre className="max-w-[220px] whitespace-pre-wrap break-words">
                              {JSON.stringify(log.oldValue, null, 2)}
                            </pre>
                          </td>
                          <td className="px-4 py-4 align-top text-xs text-gray-600 dark:text-gray-300">
                            <pre className="max-w-[220px] whitespace-pre-wrap break-words">
                              {JSON.stringify(log.newValue, null, 2)}
                            </pre>
                          </td>
                          <td className="px-4 py-4 align-top text-sm text-gray-700 dark:text-gray-200">
                            {log.ipAddress ?? "—"}
                          </td>
                          <td className="px-4 py-4 align-top text-sm text-gray-700 dark:text-gray-200">
                            {format(new Date(log.createdAt), "dd MMM yyyy, hh:mm a")}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="mt-5 flex items-center justify-between">
              <p className="text-sm text-gray-500 dark:text-gray-400">
                Page {auditLogsQuery.data?.page ?? 1} of {auditLogsQuery.data?.totalPages ?? 1}
              </p>
              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={() => setAuditPage((current) => Math.max(current - 1, 1))}
                  disabled={auditPage === 1 || auditLogsQuery.isPending}
                  className="rounded-2xl border border-gray-200 px-4 py-2 text-sm font-medium text-gray-700 transition hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-gray-800"
                >
                  Previous
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setAuditPage((current) =>
                      Math.min(current + 1, auditLogsQuery.data?.totalPages ?? current)
                    )
                  }
                  disabled={
                    auditPage >= (auditLogsQuery.data?.totalPages ?? 1) || auditLogsQuery.isPending
                  }
                  className="rounded-2xl border border-gray-200 px-4 py-2 text-sm font-medium text-gray-700 transition hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-gray-800"
                >
                  Next
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      <AddAdminModal
        open={addAdminOpen}
        onClose={() => setAddAdminOpen(false)}
        isSubmitting={addAdminMutation.isPending}
        onSubmit={(email) => addAdminMutation.mutate(email)}
      />
      <ConfirmRevokeAdminModal
        admin={revokeAdmin}
        onClose={() => setRevokeAdmin(null)}
        isSubmitting={revokeAdminMutation.isPending}
        onConfirm={() => {
          if (!revokeAdmin) {
            return;
          }

          revokeAdminMutation.mutate(revokeAdmin.id);
        }}
      />
    </section>
  );
}
