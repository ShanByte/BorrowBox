import { useMemo, useState } from "react";
import { ArrowLeft, ArrowRight, CheckCircle2, ImagePlus, MapPin, PackagePlus, ReceiptText } from "lucide-react";
import { Link } from "react-router-dom";

import type { ToolMutationPayload } from "../../services/member.service";
import type { ToolCategoryOption } from "../../services/toolAdmin.service";
import { formatCurrency, formatStatusLabel } from "../../utils/memberUi";
import type { OwnerToolDraft } from "../../utils/ownerToolDraft";
import { getPricingModeLabel, getPrimaryRateCopy } from "../../utils/ownerWorkspace";

const stepDefinitions = [
  {
    key: "details",
    title: "Basic details",
    description: "Name the listing, describe it clearly, and choose how pricing should lead."
  },
  {
    key: "pricing",
    title: "Pricing and specs",
    description: "Set rates, deposit, and the operating specs renters care about."
  },
  {
    key: "pickup",
    title: "Pickup setup",
    description: "Define the pickup address and whether the listing should go live once approved."
  },
  {
    key: "gallery",
    title: "Images and review",
    description: "Add at least two images, review the listing, and submit it for admin approval."
  }
] as const;

function parseImages(value: string) {
  return value
    .split(/\r?\n/)
    .map((item) => item.trim())
    .filter(Boolean);
}

function getDraftValidation(draft: OwnerToolDraft) {
  const images = parseImages(draft.images);
  const stepErrors = {
    details:
      !draft.name.trim() ||
      !draft.categoryId ||
      !draft.description.trim() ||
      (draft.pricingMode === "SLOT_BASED" && !draft.slotLabel.trim()),
    pricing:
      !draft.priceDaily ||
      !draft.securityDeposit ||
      ((draft.pricingMode === "HOURLY" || draft.pricingMode === "SLOT_BASED") &&
        !draft.priceHourly),
    pickup:
      !draft.addressText.trim() ||
      !draft.city.trim() ||
      !draft.pincode.trim() ||
      !draft.latitude.trim() ||
      !draft.longitude.trim(),
    gallery: images.length < 2
  };

  return {
    images,
    stepErrors,
    isValid:
      !stepErrors.details && !stepErrors.pricing && !stepErrors.pickup && !stepErrors.gallery
  };
}

function buildPayload(draft: OwnerToolDraft): ToolMutationPayload {
  const images = parseImages(draft.images);

  return {
    categoryId: draft.categoryId,
    name: draft.name.trim(),
    description: draft.description.trim() || undefined,
    modelNumber: draft.modelNumber.trim() || undefined,
    sizeDescription: draft.sizeDescription.trim() || undefined,
    weightKg: draft.weightKg ? Number(draft.weightKg) : undefined,
    condition: draft.condition,
    pricingMode: draft.pricingMode,
    slotLabel: draft.pricingMode === "SLOT_BASED" ? draft.slotLabel.trim() : undefined,
    priceHourly: draft.priceHourly ? Number(draft.priceHourly) : undefined,
    priceDaily: Number(draft.priceDaily),
    securityDeposit: Number(draft.securityDeposit),
    addressText: draft.addressText.trim(),
    city: draft.city.trim(),
    pincode: draft.pincode.trim(),
    latitude: Number(draft.latitude),
    longitude: Number(draft.longitude),
    isAvailable: draft.isAvailable,
    images
  };
}

function stepIcon(stepIndex: number) {
  if (stepIndex === 0) {
    return PackagePlus;
  }

  if (stepIndex === 1) {
    return ReceiptText;
  }

  if (stepIndex === 2) {
    return MapPin;
  }

  return ImagePlus;
}

export function OwnerToolWizard({
  mode,
  draft,
  onChange,
  onSubmit,
  onUploadImages,
  onRemoveImage,
  categories,
  submitting,
  uploadingImages,
  kycStatus,
  approvalStatus,
  rejectionReason
}: {
  mode: "create" | "edit";
  draft: OwnerToolDraft;
  onChange: (draft: OwnerToolDraft) => void;
  onSubmit: (payload: ToolMutationPayload) => void;
  onUploadImages: (files: FileList | null) => void;
  onRemoveImage: (index: number) => void;
  categories: ToolCategoryOption[];
  submitting: boolean;
  uploadingImages: boolean;
  kycStatus: {
    approved: boolean;
    latestStatus: string;
    rejectionReason?: string | null;
  };
  approvalStatus?: string;
  rejectionReason?: string | null;
}) {
  const [step, setStep] = useState(0);
  const validation = useMemo(() => getDraftValidation(draft), [draft]);
  const unsplashQuery = encodeURIComponent(
    [draft.name, categories.find((item) => item.id === draft.categoryId)?.name]
      .filter(Boolean)
      .join(" ")
      .trim() || "tool rental"
  );

  const summaryRate = getPrimaryRateCopy({
    approvalStatus: "APPROVED",
    isAvailable: draft.isAvailable,
    pricingMode: draft.pricingMode,
    slotLabel: draft.slotLabel,
    priceHourly: draft.priceHourly ? Number(draft.priceHourly) : null,
    priceDaily: draft.priceDaily ? Number(draft.priceDaily) : 0
  });

  const goNext = () => setStep((current) => Math.min(current + 1, stepDefinitions.length - 1));
  const goBack = () => setStep((current) => Math.max(current - 1, 0));

  const activeStep = stepDefinitions[step];
  const isSubmitDisabled = submitting || !kycStatus.approved || !validation.isValid;

  return (
    <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
      <section className="rounded-[32px] border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div>
            <p className="text-sm font-semibold uppercase tracking-[0.24em] text-primary">
              {mode === "create" ? "Owner onboarding" : "Owner listing edit"}
            </p>
            <h2 className="mt-2 text-3xl font-bold text-slate-900">
              {mode === "create"
                ? "Add a new tool in 4 guided steps"
                : "Refine your listing without losing the current workflow"}
            </h2>
            <p className="mt-3 max-w-3xl text-sm leading-6 text-slate-600">
              Owners need approved KYC before submitting listings, at least two images, and clear
              pickup details so the admin console can review the listing smoothly.
            </p>
          </div>

          <div className="rounded-3xl border border-slate-200 bg-slate-50 px-4 py-3">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-500">
              Verification
            </p>
            <p className="mt-2 text-sm font-semibold text-slate-900">
              {formatStatusLabel(kycStatus.latestStatus)}
            </p>
          </div>
        </div>

        {!kycStatus.approved && (
          <div className="mt-6 rounded-[28px] border border-amber-200 bg-amber-50 p-5">
            <p className="text-sm font-semibold text-amber-900">
              Approved KYC is required before a listing can be submitted.
            </p>
            <p className="mt-2 text-sm leading-6 text-amber-900">
              {kycStatus.rejectionReason
                ? `Your latest KYC was rejected: ${kycStatus.rejectionReason}`
                : "Complete your KYC first so the owner workflow can be approved and published."}
            </p>
            <Link
              to="/app/kyc"
              className="mt-4 inline-flex rounded-2xl bg-white px-4 py-2.5 text-sm font-medium text-amber-900 ring-1 ring-amber-200 transition hover:bg-amber-100"
            >
              Open KYC
            </Link>
          </div>
        )}

        {approvalStatus && (
          <div className="mt-4 rounded-[28px] border border-slate-200 bg-slate-50 p-5">
            <p className="text-sm font-semibold text-slate-900">
              Current review status: {formatStatusLabel(approvalStatus)}
            </p>
            {rejectionReason && (
              <p className="mt-2 text-sm leading-6 text-slate-600">
                Admin feedback: {rejectionReason}
              </p>
            )}
          </div>
        )}

        <div className="mt-8 grid gap-3 md:grid-cols-4">
          {stepDefinitions.map((item, index) => {
            const Icon = stepIcon(index);
            const isActive = step === index;
            const isComplete = index < step;

            return (
              <button
                key={item.key}
                type="button"
                onClick={() => setStep(index)}
                className={`rounded-[28px] border px-4 py-4 text-left transition ${
                  isActive
                    ? "border-primary bg-blue-50"
                    : isComplete
                      ? "border-emerald-200 bg-emerald-50"
                      : "border-slate-200 bg-slate-50 hover:border-slate-300"
                }`}
              >
                <div className="flex items-center justify-between gap-3">
                  <div
                    className={`rounded-2xl p-2 ${
                      isActive
                        ? "bg-primary/10 text-primary"
                        : isComplete
                          ? "bg-emerald-100 text-emerald-700"
                          : "bg-white text-slate-500"
                    }`}
                  >
                    {isComplete ? <CheckCircle2 className="h-4 w-4" /> : <Icon className="h-4 w-4" />}
                  </div>
                  <span className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-500">
                    Step {index + 1}
                  </span>
                </div>
                <p className="mt-4 text-sm font-semibold text-slate-900">{item.title}</p>
                <p className="mt-2 text-xs leading-5 text-slate-500">{item.description}</p>
              </button>
            );
          })}
        </div>

        <div className="mt-8 rounded-[28px] border border-slate-200 bg-slate-50 p-6">
          <p className="text-sm font-semibold uppercase tracking-[0.2em] text-primary">
            {activeStep.title}
          </p>
          <p className="mt-2 text-sm leading-6 text-slate-600">{activeStep.description}</p>

          {step === 0 && (
            <div className="mt-6 grid gap-4 md:grid-cols-2">
              <label className="block md:col-span-2">
                <span className="text-sm font-medium text-slate-700">Listing name</span>
                <input
                  value={draft.name}
                  onChange={(event) => onChange({ ...draft, name: event.target.value })}
                  placeholder="Makita Hammer Drill Kit"
                  className="mt-2 w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-primary"
                />
              </label>

              <label className="block">
                <span className="text-sm font-medium text-slate-700">Category</span>
                <select
                  value={draft.categoryId}
                  onChange={(event) => onChange({ ...draft, categoryId: event.target.value })}
                  className="mt-2 w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-primary"
                >
                  <option value="">Select category</option>
                  {categories.map((category) => (
                    <option key={category.id} value={category.id}>
                      {category.name}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block">
                <span className="text-sm font-medium text-slate-700">Condition</span>
                <select
                  value={draft.condition}
                  onChange={(event) => onChange({ ...draft, condition: event.target.value })}
                  className="mt-2 w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-primary"
                >
                  <option value="NEW">New</option>
                  <option value="GOOD">Good</option>
                  <option value="FAIR">Fair</option>
                </select>
              </label>

              <label className="block md:col-span-2">
                <span className="text-sm font-medium text-slate-700">Description</span>
                <textarea
                  rows={5}
                  value={draft.description}
                  onChange={(event) => onChange({ ...draft, description: event.target.value })}
                  placeholder="What is included, what projects it is best for, and anything renters should know before booking."
                  className="mt-2 w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-primary"
                />
              </label>

              <label className="block">
                <span className="text-sm font-medium text-slate-700">Model number</span>
                <input
                  value={draft.modelNumber}
                  onChange={(event) => onChange({ ...draft, modelNumber: event.target.value })}
                  className="mt-2 w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-primary"
                />
              </label>

              <label className="block">
                <span className="text-sm font-medium text-slate-700">Primary pricing mode</span>
                <select
                  value={draft.pricingMode}
                  onChange={(event) =>
                    onChange({
                      ...draft,
                      pricingMode: event.target.value as OwnerToolDraft["pricingMode"],
                      slotLabel:
                        event.target.value === "SLOT_BASED" ? draft.slotLabel : ""
                    })
                  }
                  className="mt-2 w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-primary"
                >
                  <option value="DAILY">Daily first</option>
                  <option value="HOURLY">Hourly first</option>
                  <option value="SLOT_BASED">Slot based</option>
                </select>
              </label>

              {draft.pricingMode === "SLOT_BASED" && (
                <label className="block md:col-span-2">
                  <span className="text-sm font-medium text-slate-700">Slot label</span>
                  <input
                    value={draft.slotLabel}
                    onChange={(event) => onChange({ ...draft, slotLabel: event.target.value })}
                    placeholder="e.g. half-day slot, morning slot, 4-hour shift"
                    className="mt-2 w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-primary"
                  />
                </label>
              )}
            </div>
          )}

          {step === 1 && (
            <div className="mt-6 grid gap-4 md:grid-cols-2">
              <label className="block">
                <span className="text-sm font-medium text-slate-700">Size or kit details</span>
                <input
                  value={draft.sizeDescription}
                  onChange={(event) => onChange({ ...draft, sizeDescription: event.target.value })}
                  placeholder="Compact, 5-piece set, 18V battery bundle"
                  className="mt-2 w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-primary"
                />
              </label>

              <label className="block">
                <span className="text-sm font-medium text-slate-700">Weight (kg)</span>
                <input
                  type="number"
                  min="0"
                  step="0.1"
                  value={draft.weightKg}
                  onChange={(event) => onChange({ ...draft, weightKg: event.target.value })}
                  className="mt-2 w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-primary"
                />
              </label>

              {(draft.pricingMode === "HOURLY" || draft.pricingMode === "SLOT_BASED") && (
                <label className="block">
                  <span className="text-sm font-medium text-slate-700">
                    {draft.pricingMode === "SLOT_BASED" ? "Slot rate" : "Hourly rate"}
                  </span>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={draft.priceHourly}
                    onChange={(event) => onChange({ ...draft, priceHourly: event.target.value })}
                    className="mt-2 w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-primary"
                  />
                </label>
              )}

              <label className="block">
                <span className="text-sm font-medium text-slate-700">Daily fallback rate</span>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={draft.priceDaily}
                  onChange={(event) => onChange({ ...draft, priceDaily: event.target.value })}
                  className="mt-2 w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-primary"
                />
              </label>

              <label className="block md:col-span-2">
                <span className="text-sm font-medium text-slate-700">Security deposit</span>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={draft.securityDeposit}
                  onChange={(event) =>
                    onChange({ ...draft, securityDeposit: event.target.value })
                  }
                  className="mt-2 w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-primary"
                />
              </label>

              <div className="md:col-span-2 rounded-[28px] border border-slate-200 bg-white p-4">
                <p className="text-sm font-semibold text-slate-900">Pricing preview</p>
                <div className="mt-3 flex flex-wrap gap-3 text-sm text-slate-600">
                  <span className="rounded-full bg-slate-100 px-3 py-1 font-medium text-slate-800">
                    {getPricingModeLabel(draft.pricingMode, draft.slotLabel)}
                  </span>
                  <span className="rounded-full bg-slate-100 px-3 py-1 font-medium text-slate-800">
                    {summaryRate}
                  </span>
                  <span className="rounded-full bg-slate-100 px-3 py-1 font-medium text-slate-800">
                    Deposit {formatCurrency(draft.securityDeposit ? Number(draft.securityDeposit) : 0)}
                  </span>
                </div>
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="mt-6 grid gap-4 md:grid-cols-2">
              <label className="block md:col-span-2">
                <span className="text-sm font-medium text-slate-700">Pickup address</span>
                <input
                  value={draft.addressText}
                  onChange={(event) => onChange({ ...draft, addressText: event.target.value })}
                  placeholder="Street, area, landmark"
                  className="mt-2 w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-primary"
                />
              </label>

              <label className="block">
                <span className="text-sm font-medium text-slate-700">City</span>
                <input
                  value={draft.city}
                  onChange={(event) => onChange({ ...draft, city: event.target.value })}
                  className="mt-2 w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-primary"
                />
              </label>

              <label className="block">
                <span className="text-sm font-medium text-slate-700">Pincode</span>
                <input
                  value={draft.pincode}
                  onChange={(event) => onChange({ ...draft, pincode: event.target.value })}
                  className="mt-2 w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-primary"
                />
              </label>

              <label className="block">
                <span className="text-sm font-medium text-slate-700">Latitude</span>
                <input
                  type="number"
                  step="0.000001"
                  value={draft.latitude}
                  onChange={(event) => onChange({ ...draft, latitude: event.target.value })}
                  className="mt-2 w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-primary"
                />
              </label>

              <label className="block">
                <span className="text-sm font-medium text-slate-700">Longitude</span>
                <input
                  type="number"
                  step="0.000001"
                  value={draft.longitude}
                  onChange={(event) => onChange({ ...draft, longitude: event.target.value })}
                  className="mt-2 w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-primary"
                />
              </label>

              <label className="md:col-span-2 flex items-center justify-between rounded-[28px] border border-slate-200 bg-white px-4 py-4">
                <div>
                  <p className="text-sm font-semibold text-slate-900">Submit as available</p>
                  <p className="mt-1 text-sm text-slate-500">
                    Approved listings can later be paused from the listings page without deleting them.
                  </p>
                </div>
                <span className="relative inline-flex h-7 w-12 items-center">
                  <input
                    type="checkbox"
                    checked={draft.isAvailable}
                    onChange={(event) => onChange({ ...draft, isAvailable: event.target.checked })}
                    className="peer sr-only"
                  />
                  <span className="absolute inset-0 rounded-full bg-slate-300 transition peer-checked:bg-primary" />
                  <span className="absolute left-1 h-5 w-5 rounded-full bg-white transition peer-checked:translate-x-5" />
                </span>
              </label>
            </div>
          )}

          {step === 3 && (
            <div className="mt-6 space-y-4">
              <div className="rounded-[28px] border border-blue-100 bg-blue-50 p-4">
                <p className="text-sm font-semibold text-slate-900">Need reference photos first?</p>
                <p className="mt-2 text-sm leading-6 text-slate-600">
                  Use a royalty-friendly search as a starting point, then replace placeholders with
                  your real product shots before going live.
                </p>
                <a
                  href={`https://unsplash.com/s/photos/${unsplashQuery}`}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-4 inline-flex rounded-2xl bg-white px-4 py-2.5 text-sm font-medium text-primary ring-1 ring-inset ring-blue-100 transition hover:bg-blue-100"
                >
                  Search Unsplash
                </a>
              </div>

              <div className="rounded-[28px] border border-slate-200 bg-white p-4">
                <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
                  <div>
                    <p className="text-sm font-semibold text-slate-900">Upload listing photos</p>
                    <p className="mt-1 text-sm leading-6 text-slate-600">
                      Add at least two clear images. BorrowBox will upload them first, then save
                      the returned file URLs into the tool record in the backend.
                    </p>
                  </div>
                  <label className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-2xl bg-primary px-4 py-3 text-sm font-medium text-white transition hover:bg-blue-700">
                    <ImagePlus className="h-4 w-4" />
                    {uploadingImages ? "Uploading..." : "Upload images"}
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      multiple
                      disabled={uploadingImages}
                      onChange={(event) => {
                        onUploadImages(event.target.files);
                        event.currentTarget.value = "";
                      }}
                      className="hidden"
                    />
                  </label>
                </div>

                {validation.images.length > 0 ? (
                  <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                    {validation.images.map((imageUrl, index) => (
                      <div
                        key={`${imageUrl}-${index}`}
                        className="overflow-hidden rounded-[24px] border border-slate-200 bg-slate-50"
                      >
                        <img
                          src={imageUrl}
                          alt={`Listing image ${index + 1}`}
                          className="h-40 w-full object-cover"
                        />
                        <div className="flex items-center justify-between gap-3 px-4 py-3">
                          <p className="min-w-0 truncate text-xs text-slate-500">
                            {index === 0 ? "Primary image" : `Image ${index + 1}`}
                          </p>
                          <button
                            type="button"
                            onClick={() => onRemoveImage(index)}
                            className="text-xs font-medium text-rose-600 transition hover:text-rose-700"
                          >
                            Remove
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="mt-4 rounded-[24px] border border-dashed border-slate-300 bg-slate-50 p-5 text-sm text-slate-500">
                    No listing images uploaded yet. Add at least two photos to submit this tool.
                  </div>
                )}
              </div>

              <div className="rounded-[28px] border border-slate-200 bg-white p-4">
                <p className="text-sm font-semibold text-slate-900">Submission checklist</p>
                <ul className="mt-3 space-y-2 text-sm text-slate-600">
                  <li>{validation.images.length >= 2 ? "Done" : "Pending"} - at least two images</li>
                  <li>{draft.description.trim() ? "Done" : "Pending"} - description ready for admin review</li>
                  <li>{draft.addressText.trim() ? "Done" : "Pending"} - pickup details included</li>
                  <li>{kycStatus.approved ? "Done" : "Pending"} - owner KYC approved</li>
                </ul>
              </div>
            </div>
          )}

          <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <button
              type="button"
              onClick={goBack}
              disabled={step === 0}
              className="inline-flex items-center justify-center gap-2 rounded-2xl border border-slate-200 px-4 py-3 text-sm font-medium text-slate-700 transition hover:bg-white disabled:cursor-not-allowed disabled:opacity-50"
            >
              <ArrowLeft className="h-4 w-4" />
              Back
            </button>

            {step < stepDefinitions.length - 1 ? (
              <button
                type="button"
                onClick={goNext}
                className="inline-flex items-center justify-center gap-2 rounded-2xl bg-primary px-4 py-3 text-sm font-medium text-white transition hover:bg-blue-700"
              >
                Next step
                <ArrowRight className="h-4 w-4" />
              </button>
            ) : (
              <button
                type="button"
                disabled={isSubmitDisabled}
                onClick={() => onSubmit(buildPayload(draft))}
                className="inline-flex items-center justify-center gap-2 rounded-2xl bg-primary px-4 py-3 text-sm font-medium text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {mode === "create" ? "Submit listing" : "Save listing"}
              </button>
            )}
          </div>
        </div>
      </section>

      <aside className="space-y-6">
        <section className="rounded-[32px] border border-slate-200 bg-white p-6 shadow-sm">
          <p className="text-sm font-semibold uppercase tracking-[0.2em] text-primary">
            Live summary
          </p>
          <h3 className="mt-2 text-xl font-semibold text-slate-900">
            {draft.name.trim() || "Your listing preview"}
          </h3>
          <p className="mt-2 text-sm leading-6 text-slate-600">
            {draft.description.trim() || "Add a sharp description so renters and admins understand the listing quickly."}
          </p>

          <div className="mt-6 space-y-3">
            <div className="rounded-2xl bg-slate-50 px-4 py-3">
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-500">
                Pricing
              </p>
              <p className="mt-2 text-sm font-semibold text-slate-900">{summaryRate}</p>
              <p className="mt-1 text-sm text-slate-500">
                {getPricingModeLabel(draft.pricingMode, draft.slotLabel)}
              </p>
            </div>

            <div className="rounded-2xl bg-slate-50 px-4 py-3">
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-500">
                Pickup
              </p>
              <p className="mt-2 text-sm font-semibold text-slate-900">
                {draft.city.trim() || "City not set yet"}
              </p>
              <p className="mt-1 text-sm text-slate-500">
                {draft.addressText.trim() || "Address not added yet"}
              </p>
            </div>

            <div className="rounded-2xl bg-slate-50 px-4 py-3">
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-500">
                Images
              </p>
              <p className="mt-2 text-sm font-semibold text-slate-900">
                {validation.images.length} uploaded images
              </p>
              <p className="mt-1 text-sm text-slate-500">
                Minimum required: 2
              </p>
            </div>
          </div>
        </section>
      </aside>
    </div>
  );
}
