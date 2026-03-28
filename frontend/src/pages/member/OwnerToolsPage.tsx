import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Loader2, Plus, Trash2, X } from "lucide-react";
import toast from "react-hot-toast";

import {
  createOwnedTool,
  deleteOwnedTool,
  getOwnedTool,
  getOwnedTools,
  getToolCategories,
  updateOwnedTool
} from "../../services/member.service";
import { formatCurrency, formatDateTime, formatStatusLabel } from "../../utils/memberUi";

type EditorMode =
  | {
      mode: "create";
      toolId: null;
    }
  | {
      mode: "edit";
      toolId: string;
    };

type ToolFormState = {
  name: string;
  description: string;
  categoryId: string;
  modelNumber: string;
  sizeDescription: string;
  weightKg: string;
  condition: string;
  priceHourly: string;
  priceDaily: string;
  securityDeposit: string;
  addressText: string;
  city: string;
  pincode: string;
  latitude: string;
  longitude: string;
  isAvailable: boolean;
  images: string;
};

function buildEmptyFormState(): ToolFormState {
  return {
    name: "",
    description: "",
    categoryId: "",
    modelNumber: "",
    sizeDescription: "",
    weightKg: "",
    condition: "GOOD",
    priceHourly: "",
    priceDaily: "",
    securityDeposit: "",
    addressText: "",
    city: "",
    pincode: "",
    latitude: "",
    longitude: "",
    isAvailable: true,
    images: ""
  };
}

function ToolEditorDialog({
  editor,
  onClose
}: {
  editor: EditorMode;
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const [formState, setFormState] = useState<ToolFormState>(buildEmptyFormState());
  const editToolId = editor.mode === "edit" ? editor.toolId : null;

  const toolQuery = useQuery({
    queryKey: ["member", "owned-tools", "detail", editToolId],
    queryFn: () => getOwnedTool(editToolId!),
    enabled: Boolean(editToolId)
  });

  const categoriesQuery = useQuery({
    queryKey: ["member", "tool-categories"],
    queryFn: getToolCategories
  });

  useEffect(() => {
    if (editor.mode === "create") {
      setFormState(buildEmptyFormState());
      return;
    }

    if (!toolQuery.data) {
      return;
    }

    setFormState({
      name: toolQuery.data.name,
      description: toolQuery.data.description ?? "",
      categoryId: toolQuery.data.category.id,
      modelNumber: toolQuery.data.modelNumber ?? "",
      sizeDescription: toolQuery.data.sizeDescription ?? "",
      weightKg: toolQuery.data.weightKg?.toString() ?? "",
      condition: toolQuery.data.condition,
      priceHourly: toolQuery.data.priceHourly?.toString() ?? "",
      priceDaily: toolQuery.data.priceDaily.toString(),
      securityDeposit: toolQuery.data.securityDeposit.toString(),
      addressText: toolQuery.data.addressText,
      city: toolQuery.data.city,
      pincode: toolQuery.data.pincode,
      latitude: toolQuery.data.latitude.toString(),
      longitude: toolQuery.data.longitude.toString(),
      isAvailable: toolQuery.data.isAvailable,
      images: toolQuery.data.images.map((image) => image.url).join("\n")
    });
  }, [editor.mode, toolQuery.data]);

  const saveMutation = useMutation({
    mutationFn: async () => {
      const imageUrls = formState.images
        .split(/\r?\n/)
        .map((value) => value.trim())
        .filter(Boolean);

      const payload = {
        categoryId: formState.categoryId,
        name: formState.name.trim(),
        description: formState.description.trim() || undefined,
        modelNumber: formState.modelNumber.trim() || undefined,
        sizeDescription: formState.sizeDescription.trim() || undefined,
        weightKg: formState.weightKg ? Number(formState.weightKg) : undefined,
        condition: formState.condition,
        priceHourly: formState.priceHourly ? Number(formState.priceHourly) : undefined,
        priceDaily: Number(formState.priceDaily),
        securityDeposit: Number(formState.securityDeposit),
        addressText: formState.addressText.trim(),
        city: formState.city.trim(),
        pincode: formState.pincode.trim(),
        latitude: Number(formState.latitude),
        longitude: Number(formState.longitude),
        isAvailable: formState.isAvailable,
        images: imageUrls.length > 0 ? imageUrls : undefined
      };

      if (editor.mode === "create") {
        return createOwnedTool(payload);
      }

      return updateOwnedTool(editor.toolId, payload);
    },
    onSuccess: async () => {
      toast.success(
        editor.mode === "create"
          ? "Listing submitted for approval"
          : "Listing updated successfully"
      );
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["member", "owned-tools"] }),
        queryClient.invalidateQueries({ queryKey: ["member", "owned-tools", "dashboard"] }),
        queryClient.invalidateQueries({ queryKey: ["member", "orders"] })
      ]);
      onClose();
    },
    onError: (error: unknown) => {
      const axiosError = error as { response?: { data?: { message?: string } } };
      toast.error(axiosError.response?.data?.message || "Could not save listing");
    }
  });

  const isLoading = categoriesQuery.isPending || (editor.mode === "edit" && toolQuery.isPending);
  const isSubmitDisabled =
    saveMutation.isPending ||
    !formState.name.trim() ||
    !formState.categoryId ||
    !formState.priceDaily ||
    !formState.securityDeposit ||
    !formState.addressText.trim() ||
    !formState.city.trim() ||
    !formState.pincode.trim() ||
    !formState.latitude ||
    !formState.longitude;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 px-4 py-6">
      <div className="relative max-h-[92vh] w-full max-w-5xl overflow-y-auto rounded-[32px] bg-white p-6 shadow-2xl">
        <button
          type="button"
          onClick={onClose}
          className="absolute right-4 top-4 rounded-full p-2 text-slate-500 transition hover:bg-slate-100 hover:text-slate-900"
          aria-label="Close tool editor"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="mb-6">
          <p className="text-sm font-semibold uppercase tracking-[0.24em] text-primary">
            {editor.mode === "create" ? "New Listing" : "Edit Listing"}
          </p>
          <h2 className="mt-2 text-2xl font-semibold text-slate-900">
            {editor.mode === "create"
              ? "Create a tool listing for review"
              : "Update listing details"}
          </h2>
        </div>

        {isLoading ? (
          <div className="space-y-4">
            <div className="h-10 animate-pulse rounded-2xl bg-slate-100" />
            <div className="h-80 animate-pulse rounded-3xl bg-slate-100" />
          </div>
        ) : (
          <>
            <div className="grid gap-4 md:grid-cols-2">
              <label className="block">
                <span className="text-sm font-medium text-slate-700">Name</span>
                <input
                  value={formState.name}
                  onChange={(event) =>
                    setFormState((current) => ({ ...current, name: event.target.value }))
                  }
                  className="mt-2 w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-primary"
                />
              </label>

              <label className="block">
                <span className="text-sm font-medium text-slate-700">Category</span>
                <select
                  value={formState.categoryId}
                  onChange={(event) =>
                    setFormState((current) => ({ ...current, categoryId: event.target.value }))
                  }
                  className="mt-2 w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-primary"
                >
                  <option value="">Select category</option>
                  {categoriesQuery.data?.map((category) => (
                    <option key={category.id} value={category.id}>
                      {category.name}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block md:col-span-2">
                <span className="text-sm font-medium text-slate-700">Description</span>
                <textarea
                  rows={4}
                  value={formState.description}
                  onChange={(event) =>
                    setFormState((current) => ({ ...current, description: event.target.value }))
                  }
                  className="mt-2 w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-primary"
                />
              </label>

              <label className="block">
                <span className="text-sm font-medium text-slate-700">Model number</span>
                <input
                  value={formState.modelNumber}
                  onChange={(event) =>
                    setFormState((current) => ({ ...current, modelNumber: event.target.value }))
                  }
                  className="mt-2 w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-primary"
                />
              </label>

              <label className="block">
                <span className="text-sm font-medium text-slate-700">Size description</span>
                <input
                  value={formState.sizeDescription}
                  onChange={(event) =>
                    setFormState((current) => ({
                      ...current,
                      sizeDescription: event.target.value
                    }))
                  }
                  className="mt-2 w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-primary"
                />
              </label>

              <label className="block">
                <span className="text-sm font-medium text-slate-700">Condition</span>
                <select
                  value={formState.condition}
                  onChange={(event) =>
                    setFormState((current) => ({ ...current, condition: event.target.value }))
                  }
                  className="mt-2 w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-primary"
                >
                  <option value="NEW">New</option>
                  <option value="GOOD">Good</option>
                  <option value="FAIR">Fair</option>
                </select>
              </label>

              <label className="block">
                <span className="text-sm font-medium text-slate-700">Weight (kg)</span>
                <input
                  type="number"
                  min="0"
                  step="0.1"
                  value={formState.weightKg}
                  onChange={(event) =>
                    setFormState((current) => ({ ...current, weightKg: event.target.value }))
                  }
                  className="mt-2 w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-primary"
                />
              </label>

              <label className="block">
                <span className="text-sm font-medium text-slate-700">Price per hour</span>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={formState.priceHourly}
                  onChange={(event) =>
                    setFormState((current) => ({ ...current, priceHourly: event.target.value }))
                  }
                  className="mt-2 w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-primary"
                />
              </label>

              <label className="block">
                <span className="text-sm font-medium text-slate-700">Price per day</span>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={formState.priceDaily}
                  onChange={(event) =>
                    setFormState((current) => ({ ...current, priceDaily: event.target.value }))
                  }
                  className="mt-2 w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-primary"
                />
              </label>

              <label className="block">
                <span className="text-sm font-medium text-slate-700">Security deposit</span>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={formState.securityDeposit}
                  onChange={(event) =>
                    setFormState((current) => ({
                      ...current,
                      securityDeposit: event.target.value
                    }))
                  }
                  className="mt-2 w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-primary"
                />
              </label>

              <label className="block md:col-span-2">
                <span className="text-sm font-medium text-slate-700">Pickup address</span>
                <input
                  value={formState.addressText}
                  onChange={(event) =>
                    setFormState((current) => ({ ...current, addressText: event.target.value }))
                  }
                  className="mt-2 w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-primary"
                />
              </label>

              <label className="block">
                <span className="text-sm font-medium text-slate-700">City</span>
                <input
                  value={formState.city}
                  onChange={(event) =>
                    setFormState((current) => ({ ...current, city: event.target.value }))
                  }
                  className="mt-2 w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-primary"
                />
              </label>

              <label className="block">
                <span className="text-sm font-medium text-slate-700">Pincode</span>
                <input
                  value={formState.pincode}
                  onChange={(event) =>
                    setFormState((current) => ({ ...current, pincode: event.target.value }))
                  }
                  className="mt-2 w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-primary"
                />
              </label>

              <label className="block">
                <span className="text-sm font-medium text-slate-700">Latitude</span>
                <input
                  type="number"
                  step="0.000001"
                  value={formState.latitude}
                  onChange={(event) =>
                    setFormState((current) => ({ ...current, latitude: event.target.value }))
                  }
                  className="mt-2 w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-primary"
                />
              </label>

              <label className="block">
                <span className="text-sm font-medium text-slate-700">Longitude</span>
                <input
                  type="number"
                  step="0.000001"
                  value={formState.longitude}
                  onChange={(event) =>
                    setFormState((current) => ({ ...current, longitude: event.target.value }))
                  }
                  className="mt-2 w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-primary"
                />
              </label>

              <label className="block md:col-span-2">
                <span className="text-sm font-medium text-slate-700">Image URLs</span>
                <textarea
                  rows={4}
                  value={formState.images}
                  onChange={(event) =>
                    setFormState((current) => ({ ...current, images: event.target.value }))
                  }
                  placeholder="One image URL per line"
                  className="mt-2 w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-primary"
                />
              </label>
            </div>

            <label className="mt-5 flex items-center justify-between gap-4 rounded-2xl border border-slate-200 px-4 py-3">
              <span className="text-sm font-medium text-slate-700">Listing available</span>
              <span className="relative inline-flex h-7 w-12 items-center">
                <input
                  type="checkbox"
                  checked={formState.isAvailable}
                  onChange={(event) =>
                    setFormState((current) => ({
                      ...current,
                      isAvailable: event.target.checked
                    }))
                  }
                  className="peer sr-only"
                />
                <span className="absolute inset-0 rounded-full bg-slate-300 transition peer-checked:bg-primary" />
                <span className="absolute left-1 h-5 w-5 rounded-full bg-white transition peer-checked:translate-x-5" />
              </span>
            </label>

            <div className="mt-6 flex justify-end gap-3">
              <button
                type="button"
                onClick={onClose}
                className="rounded-2xl border border-slate-200 px-4 py-2.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isSubmitDisabled}
                onClick={() => saveMutation.mutate()}
                className="inline-flex items-center gap-2 rounded-2xl bg-primary px-4 py-2.5 text-sm font-medium text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {saveMutation.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
                {editor.mode === "create" ? "Submit Listing" : "Save Changes"}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

export function OwnerToolsPage() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [approvalStatus, setApprovalStatus] = useState<"" | "PENDING" | "APPROVED" | "REJECTED">(
    ""
  );
  const [editor, setEditor] = useState<EditorMode | null>(null);

  const ownedToolsQuery = useQuery({
    queryKey: ["member", "owned-tools", { search, approvalStatus }],
    queryFn: () =>
      getOwnedTools({
        q: search.trim() || undefined,
        approvalStatus: approvalStatus || undefined
      })
  });

  const deleteMutation = useMutation({
    mutationFn: deleteOwnedTool,
    onSuccess: async () => {
      toast.success("Listing deleted");
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["member", "owned-tools"] }),
        queryClient.invalidateQueries({ queryKey: ["member", "owned-tools", "dashboard"] })
      ]);
    },
    onError: (error: unknown) => {
      const axiosError = error as { response?: { data?: { message?: string } } };
      toast.error(axiosError.response?.data?.message || "Could not delete listing");
    }
  });

  const handleDelete = async (toolId: string) => {
    const confirmed = window.confirm(
      "Delete this tool listing? You cannot remove a listing that still has active orders."
    );

    if (!confirmed) {
      return;
    }

    await deleteMutation.mutateAsync(toolId);
  };

  return (
    <div className="space-y-6">
      <section className="rounded-[28px] border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <p className="text-sm font-semibold uppercase tracking-[0.24em] text-primary">
              Owner Workspace
            </p>
            <h2 className="mt-2 text-3xl font-bold text-slate-900">Manage tool listings</h2>
            <p className="mt-3 max-w-3xl text-sm leading-6 text-slate-600">
              Publish new listings, update pricing and pickup details, and track approval status
              from the same workspace your renters use.
            </p>
          </div>

          <button
            type="button"
            onClick={() => setEditor({ mode: "create", toolId: null })}
            className="inline-flex items-center gap-2 self-start rounded-2xl bg-primary px-4 py-3 text-sm font-medium text-white transition hover:bg-blue-700"
          >
            <Plus className="h-4 w-4" />
            Add listing
          </button>
        </div>

        <div className="mt-6 grid gap-4 md:grid-cols-[minmax(0,1fr)_220px]">
          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search by listing name or description"
            className="w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-primary"
          />
          <select
            value={approvalStatus}
            onChange={(event) =>
              setApprovalStatus(event.target.value as "" | "PENDING" | "APPROVED" | "REJECTED")
            }
            className="rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-primary"
          >
            <option value="">All statuses</option>
            <option value="PENDING">Pending</option>
            <option value="APPROVED">Approved</option>
            <option value="REJECTED">Rejected</option>
          </select>
        </div>
      </section>

      <div className="grid gap-5 md:grid-cols-3">
        <article className="rounded-[28px] border border-slate-200 bg-white p-6 shadow-sm">
          <p className="text-sm font-medium text-slate-500">Total listings</p>
          <p className="mt-3 text-3xl font-bold text-slate-900">
            {ownedToolsQuery.data?.summary.total ?? 0}
          </p>
        </article>
        <article className="rounded-[28px] border border-slate-200 bg-white p-6 shadow-sm">
          <p className="text-sm font-medium text-slate-500">Pending approval</p>
          <p className="mt-3 text-3xl font-bold text-slate-900">
            {ownedToolsQuery.data?.summary.pending ?? 0}
          </p>
        </article>
        <article className="rounded-[28px] border border-slate-200 bg-white p-6 shadow-sm">
          <p className="text-sm font-medium text-slate-500">Approved listings</p>
          <p className="mt-3 text-3xl font-bold text-slate-900">
            {ownedToolsQuery.data?.summary.approved ?? 0}
          </p>
        </article>
      </div>

      <section className="rounded-[28px] border border-slate-200 bg-white p-6 shadow-sm">
        {ownedToolsQuery.isPending ? (
          <div className="space-y-4">
            <div className="h-28 animate-pulse rounded-3xl bg-slate-100" />
            <div className="h-28 animate-pulse rounded-3xl bg-slate-100" />
          </div>
        ) : (
          <div className="space-y-4">
            {ownedToolsQuery.data?.items.map((tool) => (
              <article
                key={tool.id}
                className="rounded-[28px] border border-slate-200 bg-slate-50 p-5"
              >
                <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                  <div className="flex-1">
                    <div className="flex flex-wrap items-center gap-3">
                      <h3 className="text-xl font-semibold text-slate-900">{tool.name}</h3>
                      <span className="rounded-full bg-white px-3 py-1 text-xs font-semibold text-primary ring-1 ring-inset ring-blue-100">
                        {formatStatusLabel(tool.approvalStatus)}
                      </span>
                    </div>
                    <p className="mt-2 text-sm text-slate-500">
                        {tool.city} - {tool.category.name}
                    </p>
                    <p className="mt-3 text-sm leading-6 text-slate-600">
                      {tool.description || "No description added yet."}
                    </p>

                    {tool.rejectionReason && (
                      <div className="mt-4 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
                        <p className="font-semibold">Admin feedback</p>
                        <p className="mt-1">{tool.rejectionReason}</p>
                      </div>
                    )}

                    <div className="mt-4 flex flex-wrap gap-4 text-sm text-slate-600">
                      <span>{formatCurrency(tool.priceDaily)} / day</span>
                      <span>{tool.activeOrdersCount} active orders</span>
                      <span>{tool.completedOrdersCount} completed bookings</span>
                      <span>Updated {formatDateTime(tool.updatedAt)}</span>
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-3">
                    <button
                      type="button"
                      onClick={() => setEditor({ mode: "edit", toolId: tool.id })}
                      className="rounded-2xl border border-slate-200 px-4 py-2.5 text-sm font-medium text-slate-700 transition hover:border-primary hover:text-primary"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDelete(tool.id)}
                      className="inline-flex items-center gap-2 rounded-2xl border border-red-200 px-4 py-2.5 text-sm font-medium text-red-600 transition hover:bg-red-50"
                    >
                      <Trash2 className="h-4 w-4" />
                      Delete
                    </button>
                  </div>
                </div>
              </article>
            ))}

            {!ownedToolsQuery.data?.items.length && (
              <div className="rounded-[28px] border border-dashed border-slate-300 bg-slate-50 p-8 text-center text-sm text-slate-500">
                You do not have any listings yet. Create your first tool listing to start accepting
                rental requests.
              </div>
            )}
          </div>
        )}
      </section>

      {editor && <ToolEditorDialog editor={editor} onClose={() => setEditor(null)} />}
    </div>
  );
}
