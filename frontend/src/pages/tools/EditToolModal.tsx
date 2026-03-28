import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Loader2, X } from "lucide-react";
import toast from "react-hot-toast";

import {
  getAdminToolById,
  getToolCategories,
  updateAdminTool
} from "../../services/toolAdmin.service";

type EditToolModalProps = {
  toolId: string | null;
  onClose: () => void;
};

type EditFormState = {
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
  isAvailable: boolean;
  images: string;
};

function buildInitialFormState(): EditFormState {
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
    isAvailable: true,
    images: ""
  };
}

export function EditToolModal({ toolId, onClose }: EditToolModalProps) {
  const queryClient = useQueryClient();
  const [formState, setFormState] = useState<EditFormState>(buildInitialFormState());

  const toolQuery = useQuery({
    queryKey: ["admin", "tools", "edit", toolId],
    queryFn: () => getAdminToolById(toolId!),
    enabled: Boolean(toolId)
  });

  const categoriesQuery = useQuery({
    queryKey: ["tool-categories"],
    queryFn: getToolCategories,
    enabled: Boolean(toolId)
  });

  useEffect(() => {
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
      isAvailable: toolQuery.data.isAvailable,
      images: toolQuery.data.images.map((image) => image.url).join("\n")
    });
  }, [toolQuery.data]);

  const updateMutation = useMutation({
    mutationFn: async () => {
      if (!toolId) {
        return;
      }

      const imageUrls = formState.images
        .split(/\r?\n/)
        .map((value) => value.trim())
        .filter(Boolean);

      await updateAdminTool(toolId, {
        name: formState.name.trim(),
        description: formState.description.trim() || undefined,
        categoryId: formState.categoryId || undefined,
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
        isAvailable: formState.isAvailable,
        images: imageUrls.length > 0 ? imageUrls : undefined
      });
    },
    onSuccess: async () => {
      toast.success("Tool updated");
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["admin", "tools"] }),
        queryClient.invalidateQueries({ queryKey: ["admin", "tools", toolId] }),
        queryClient.invalidateQueries({ queryKey: ["admin", "tools", "edit", toolId] })
      ]);
      onClose();
    },
    onError: (error: unknown) => {
      const axiosError = error as { response?: { data?: { message?: string } } };
      toast.error(axiosError.response?.data?.message || "Failed to update tool");
    }
  });

  const isLoading = toolQuery.isPending || categoriesQuery.isPending;
  const conditionOptions = useMemo(() => ["NEW", "GOOD", "FAIR"], []);
  const isSubmitDisabled =
    updateMutation.isPending ||
    !formState.name.trim() ||
    !formState.categoryId ||
    !formState.priceDaily ||
    !formState.securityDeposit ||
    !formState.addressText.trim() ||
    !formState.city.trim() ||
    !formState.pincode.trim();

  if (!toolId) {
    return null;
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-gray-950/60 px-4 py-6">
      <div className="relative max-h-[92vh] w-full max-w-4xl overflow-y-auto rounded-3xl bg-white p-6 shadow-2xl dark:bg-gray-900">
        <button
          type="button"
          onClick={onClose}
          className="absolute right-4 top-4 rounded-full p-2 text-gray-500 transition hover:bg-gray-100 hover:text-gray-900 dark:hover:bg-gray-800 dark:hover:text-white"
          aria-label="Close edit tool modal"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="mb-6">
          <p className="text-sm font-semibold uppercase tracking-[0.24em] text-primary">
            Edit Tool
          </p>
          <h2 className="mt-2 text-2xl font-semibold text-gray-900 dark:text-white">
            Update listing details
          </h2>
        </div>

        {isLoading ? (
          <div className="space-y-4">
            <div className="h-10 animate-pulse rounded-2xl bg-gray-100 dark:bg-gray-800" />
            <div className="h-72 animate-pulse rounded-3xl bg-gray-100 dark:bg-gray-800" />
          </div>
        ) : (
          <>
            <div className="grid gap-4 md:grid-cols-2">
              <label className="block">
                <span className="text-sm font-medium text-gray-700 dark:text-gray-300">Name</span>
                <input
                  value={formState.name}
                  onChange={(event) =>
                    setFormState((current) => ({ ...current, name: event.target.value }))
                  }
                  className="mt-2 w-full rounded-2xl border border-gray-200 bg-white px-4 py-3 text-sm outline-none transition focus:border-primary dark:border-gray-700 dark:bg-gray-950 dark:text-white"
                />
              </label>

              <label className="block">
                <span className="text-sm font-medium text-gray-700 dark:text-gray-300">
                  Category
                </span>
                <select
                  value={formState.categoryId}
                  onChange={(event) =>
                    setFormState((current) => ({ ...current, categoryId: event.target.value }))
                  }
                  className="mt-2 w-full rounded-2xl border border-gray-200 bg-white px-4 py-3 text-sm outline-none transition focus:border-primary dark:border-gray-700 dark:bg-gray-950 dark:text-white"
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
                <span className="text-sm font-medium text-gray-700 dark:text-gray-300">
                  Description
                </span>
                <textarea
                  rows={4}
                  value={formState.description}
                  onChange={(event) =>
                    setFormState((current) => ({ ...current, description: event.target.value }))
                  }
                  className="mt-2 w-full rounded-2xl border border-gray-200 bg-white px-4 py-3 text-sm outline-none transition focus:border-primary dark:border-gray-700 dark:bg-gray-950 dark:text-white"
                />
              </label>

              <label className="block">
                <span className="text-sm font-medium text-gray-700 dark:text-gray-300">
                  Model number
                </span>
                <input
                  value={formState.modelNumber}
                  onChange={(event) =>
                    setFormState((current) => ({ ...current, modelNumber: event.target.value }))
                  }
                  className="mt-2 w-full rounded-2xl border border-gray-200 bg-white px-4 py-3 text-sm outline-none transition focus:border-primary dark:border-gray-700 dark:bg-gray-950 dark:text-white"
                />
              </label>

              <label className="block">
                <span className="text-sm font-medium text-gray-700 dark:text-gray-300">
                  Size description
                </span>
                <input
                  value={formState.sizeDescription}
                  onChange={(event) =>
                    setFormState((current) => ({
                      ...current,
                      sizeDescription: event.target.value
                    }))
                  }
                  className="mt-2 w-full rounded-2xl border border-gray-200 bg-white px-4 py-3 text-sm outline-none transition focus:border-primary dark:border-gray-700 dark:bg-gray-950 dark:text-white"
                />
              </label>

              <label className="block">
                <span className="text-sm font-medium text-gray-700 dark:text-gray-300">
                  Condition
                </span>
                <select
                  value={formState.condition}
                  onChange={(event) =>
                    setFormState((current) => ({ ...current, condition: event.target.value }))
                  }
                  className="mt-2 w-full rounded-2xl border border-gray-200 bg-white px-4 py-3 text-sm outline-none transition focus:border-primary dark:border-gray-700 dark:bg-gray-950 dark:text-white"
                >
                  {conditionOptions.map((condition) => (
                    <option key={condition} value={condition}>
                      {condition}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block">
                <span className="text-sm font-medium text-gray-700 dark:text-gray-300">
                  Weight (kg)
                </span>
                <input
                  type="number"
                  min="0"
                  step="0.1"
                  value={formState.weightKg}
                  onChange={(event) =>
                    setFormState((current) => ({ ...current, weightKg: event.target.value }))
                  }
                  className="mt-2 w-full rounded-2xl border border-gray-200 bg-white px-4 py-3 text-sm outline-none transition focus:border-primary dark:border-gray-700 dark:bg-gray-950 dark:text-white"
                />
              </label>

              <label className="block">
                <span className="text-sm font-medium text-gray-700 dark:text-gray-300">
                  Price / hour
                </span>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={formState.priceHourly}
                  onChange={(event) =>
                    setFormState((current) => ({ ...current, priceHourly: event.target.value }))
                  }
                  className="mt-2 w-full rounded-2xl border border-gray-200 bg-white px-4 py-3 text-sm outline-none transition focus:border-primary dark:border-gray-700 dark:bg-gray-950 dark:text-white"
                />
              </label>

              <label className="block">
                <span className="text-sm font-medium text-gray-700 dark:text-gray-300">
                  Price / day
                </span>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={formState.priceDaily}
                  onChange={(event) =>
                    setFormState((current) => ({ ...current, priceDaily: event.target.value }))
                  }
                  className="mt-2 w-full rounded-2xl border border-gray-200 bg-white px-4 py-3 text-sm outline-none transition focus:border-primary dark:border-gray-700 dark:bg-gray-950 dark:text-white"
                />
              </label>

              <label className="block">
                <span className="text-sm font-medium text-gray-700 dark:text-gray-300">
                  Security deposit
                </span>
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
                  className="mt-2 w-full rounded-2xl border border-gray-200 bg-white px-4 py-3 text-sm outline-none transition focus:border-primary dark:border-gray-700 dark:bg-gray-950 dark:text-white"
                />
              </label>

              <label className="block md:col-span-2">
                <span className="text-sm font-medium text-gray-700 dark:text-gray-300">
                  Address
                </span>
                <input
                  value={formState.addressText}
                  onChange={(event) =>
                    setFormState((current) => ({ ...current, addressText: event.target.value }))
                  }
                  className="mt-2 w-full rounded-2xl border border-gray-200 bg-white px-4 py-3 text-sm outline-none transition focus:border-primary dark:border-gray-700 dark:bg-gray-950 dark:text-white"
                />
              </label>

              <label className="block">
                <span className="text-sm font-medium text-gray-700 dark:text-gray-300">City</span>
                <input
                  value={formState.city}
                  onChange={(event) =>
                    setFormState((current) => ({ ...current, city: event.target.value }))
                  }
                  className="mt-2 w-full rounded-2xl border border-gray-200 bg-white px-4 py-3 text-sm outline-none transition focus:border-primary dark:border-gray-700 dark:bg-gray-950 dark:text-white"
                />
              </label>

              <label className="block">
                <span className="text-sm font-medium text-gray-700 dark:text-gray-300">
                  Pincode
                </span>
                <input
                  value={formState.pincode}
                  onChange={(event) =>
                    setFormState((current) => ({ ...current, pincode: event.target.value }))
                  }
                  className="mt-2 w-full rounded-2xl border border-gray-200 bg-white px-4 py-3 text-sm outline-none transition focus:border-primary dark:border-gray-700 dark:bg-gray-950 dark:text-white"
                />
              </label>

              <label className="block md:col-span-2">
                <span className="text-sm font-medium text-gray-700 dark:text-gray-300">
                  Image URLs
                </span>
                <textarea
                  rows={4}
                  value={formState.images}
                  onChange={(event) =>
                    setFormState((current) => ({ ...current, images: event.target.value }))
                  }
                  placeholder="One image URL per line"
                  className="mt-2 w-full rounded-2xl border border-gray-200 bg-white px-4 py-3 text-sm outline-none transition focus:border-primary dark:border-gray-700 dark:bg-gray-950 dark:text-white"
                />
              </label>
            </div>

            <label className="mt-5 flex items-center justify-between gap-4 rounded-2xl border border-gray-200 px-4 py-3 dark:border-gray-800">
              <span className="text-sm font-medium text-gray-700 dark:text-gray-300">
                Listing available
              </span>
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
                <span className="absolute inset-0 rounded-full bg-gray-300 transition peer-checked:bg-primary dark:bg-gray-700" />
                <span className="absolute left-1 h-5 w-5 rounded-full bg-white transition peer-checked:translate-x-5" />
              </span>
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
                disabled={isSubmitDisabled}
                onClick={() => updateMutation.mutate()}
                className="inline-flex items-center gap-2 rounded-2xl bg-primary px-4 py-2.5 text-sm font-medium text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {updateMutation.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
                Save Changes
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
