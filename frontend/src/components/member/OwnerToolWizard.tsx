import { useMemo, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ImagePlus,
  MapPin,
  PackagePlus,
  PlayCircle,
  ReceiptText,
  Video
} from "lucide-react";
import { Link } from "react-router-dom";

import { ToolImage } from "../media/ToolImage";
import type {
  ToolImageSuggestion,
  ToolMutationPayload
} from "../../services/member.service";
import type { ToolCategoryOption } from "../../services/toolAdmin.service";
import { formatCurrency, formatStatusLabel } from "../../utils/memberUi";
import type { OwnerToolDraft } from "../../utils/ownerToolDraft";
import { getPricingModeLabel } from "../../utils/ownerWorkspace";
import {
  formatPricingModeDescription,
  formatPricingModeLabel,
  SLOT_DEFINITIONS,
  type PricingMode
} from "../../utils/rentalModes";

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
    title: "Media and review",
    description: "Upload clear images, add the required demo video, and review the full listing."
  }
] as const;

const REQUIRED_DEMO_VIDEO_MESSAGE =
  "Please upload a demo video to help renters understand how this tool works.";

function parseImages(value: string) {
  return value
    .split(/\r?\n/)
    .map((item) => item.trim())
    .filter(Boolean);
}

function getDraftMedia(
  draft: OwnerToolDraft
) {
  const uploadedImages = parseImages(draft.images);

  return {
    uploadedImages,
    effectiveImages: uploadedImages
  };
}

function getDraftValidation(
  draft: OwnerToolDraft
) {
  const media = getDraftMedia(draft);
  const enabledModeCount = [
    draft.dayPricingEnabled,
    draft.hourlyPricingEnabled,
    draft.slotPricingEnabled
  ].filter(Boolean).length;
  const stepErrors = {
    details:
      !draft.name.trim() ||
      !draft.categoryId ||
      !draft.description.trim(),
    pricing:
      enabledModeCount === 0 ||
      !draft.securityDeposit ||
      (draft.dayPricingEnabled && !draft.dayRate) ||
      (draft.hourlyPricingEnabled && !draft.hourlyRate) ||
      (draft.slotPricingEnabled && !draft.slotRate),
    pickup:
      !draft.addressText.trim() ||
      !draft.city.trim() ||
      !draft.pincode.trim(),
    gallery: media.effectiveImages.length < 1 || !draft.videoUrl.trim()
  };

  return {
    ...media,
    stepErrors,
    isValid:
      !stepErrors.details && !stepErrors.pricing && !stepErrors.pickup && !stepErrors.gallery
  };
}

function buildPayload(
  draft: OwnerToolDraft
): ToolMutationPayload {
  const { effectiveImages } = getDraftMedia(draft);
  const enabledRates = [
    draft.dayPricingEnabled && draft.dayRate ? Number(draft.dayRate) : null,
    draft.hourlyPricingEnabled && draft.hourlyRate ? Number(draft.hourlyRate) : null,
    draft.slotPricingEnabled && draft.slotRate ? Number(draft.slotRate) : null
  ].filter((value): value is number => value !== null);
  const legacyDailyRate = draft.dayRate
    ? Number(draft.dayRate)
    : enabledRates[0] ?? undefined;
  const legacyHourlyRate =
    draft.hourlyRate && draft.pricingMode === "HOURLY"
      ? Number(draft.hourlyRate)
      : draft.slotRate && draft.pricingMode === "SLOT_BASED"
        ? Number(draft.slotRate)
        : undefined;

  return {
    categoryId: draft.categoryId,
    name: draft.name.trim(),
    description: draft.description.trim() || undefined,
    modelNumber: draft.modelNumber.trim() || undefined,
    sizeDescription: draft.sizeDescription.trim() || undefined,
    weightKg: draft.weightKg ? Number(draft.weightKg) : undefined,
    condition: draft.condition,
    pricingMode: draft.pricingMode,
    dayPricingEnabled: draft.dayPricingEnabled,
    hourlyPricingEnabled: draft.hourlyPricingEnabled,
    slotPricingEnabled: draft.slotPricingEnabled,
    dayRate: draft.dayRate ? Number(draft.dayRate) : undefined,
    hourlyRate: draft.hourlyRate ? Number(draft.hourlyRate) : undefined,
    slotRate: draft.slotRate ? Number(draft.slotRate) : undefined,
    slotLabel: draft.slotLabel.trim() || "Morning / Afternoon / Evening",
    priceHourly: legacyHourlyRate,
    priceDaily: legacyDailyRate,
    securityDeposit: Number(draft.securityDeposit),
    videoUrl: draft.videoUrl.trim(),
    addressText: draft.addressText.trim(),
    city: draft.city.trim(),
    pincode: draft.pincode.trim(),
    isAvailable: draft.isAvailable,
    images: effectiveImages
  };
}

function getDraftPrimaryRate(draft: OwnerToolDraft) {
  if (draft.pricingMode === "HOURLY" && draft.hourlyRate) {
    return `${formatCurrency(Number(draft.hourlyRate))} / hour`;
  }

  if (draft.pricingMode === "SLOT_BASED" && draft.slotRate) {
    return `${formatCurrency(Number(draft.slotRate))} / slot`;
  }

  if (draft.dayRate) {
    return `${formatCurrency(Number(draft.dayRate))} / day`;
  }

  return "Add a rate";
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
  onUploadVideo,
  onRemoveImage,
  onRemoveVideo,
  onGenerateSuggestedImage,
  onUseSuggestedImage,
  onDismissSuggestedImage,
  suggestedImage,
  suggestionLoading,
  categories,
  submitting,
  uploadingImages,
  uploadingVideo,
  kycStatus,
  approvalStatus,
  rejectionReason
}: {
  mode: "create" | "edit";
  draft: OwnerToolDraft;
  onChange: (draft: OwnerToolDraft) => void;
  onSubmit: (payload: ToolMutationPayload) => void;
  onUploadImages: (files: FileList | null) => void;
  onUploadVideo: (file: File | null) => void;
  onRemoveImage: (index: number) => void;
  onRemoveVideo: () => void;
  onGenerateSuggestedImage: () => void;
  onUseSuggestedImage: () => void;
  onDismissSuggestedImage: () => void;
  suggestedImage?: ToolImageSuggestion | null;
  suggestionLoading?: boolean;
  categories: ToolCategoryOption[];
  submitting: boolean;
  uploadingImages: boolean;
  uploadingVideo: boolean;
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
  const summaryRate = getDraftPrimaryRate(draft);

  const goNext = () => setStep((current) => Math.min(current + 1, stepDefinitions.length - 1));
  const goBack = () => setStep((current) => Math.max(current - 1, 0));

  const activeStep = stepDefinitions[step];
  const isSubmitDisabled = submitting || !kycStatus.approved || !validation.isValid;

  return (
    <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
      <section className="product-card border border-slate-200 p-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div>
            <p className="section-kicker">
              {mode === "create" ? "Owner onboarding" : "Owner listing edit"}
            </p>
            <h2 className="mt-3 text-4xl font-extrabold tracking-tight text-ink">
              {mode === "create"
                ? "Add a new tool in 4 guided steps"
                : "Refine your listing without losing the current workflow"}
            </h2>
            <p className="mt-3 max-w-3xl text-sm leading-7 text-muted">
              Owners need approved KYC before submitting listings, clear pickup details, listing
              images, and a short demo video so renters can understand the tool before booking.
            </p>
          </div>

          <div className="rounded-3xl border border-[#fff1d0] bg-[#fff8eb] px-4 py-3">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#b46b00]">
              Verification
            </p>
            <p className="mt-2 text-sm font-semibold text-ink">
              {formatStatusLabel(kycStatus.latestStatus)}
            </p>
          </div>
        </div>

        {!kycStatus.approved && (
          <div className="mt-6 rounded-card border border-amber-200 bg-amber-50 p-5">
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
              className="mt-4 inline-flex rounded-xl bg-white px-4 py-2.5 text-sm font-semibold text-amber-900 ring-1 ring-amber-200 transition hover:bg-amber-100"
            >
              Open KYC
            </Link>
          </div>
        )}

        {approvalStatus && (
          <div className="mt-4 rounded-card border border-slate-200 bg-slate-50 p-5">
            <p className="text-sm font-semibold text-ink">
              Current review status: {formatStatusLabel(approvalStatus)}
            </p>
            {rejectionReason && (
              <p className="mt-2 text-sm leading-6 text-muted">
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
                className={`rounded-card border px-4 py-4 text-left shadow-card transition-all duration-300 ease-product ${
                  isActive
                    ? "border-accent bg-[#eef8f5] shadow-card-hover"
                    : isComplete
                      ? "border-emerald-200 bg-emerald-50"
                      : "border-slate-200 bg-white hover:-translate-y-1 hover:shadow-card-hover"
                }`}
              >
                <div className="flex items-center justify-between gap-3">
                  <div
                    className={`rounded-2xl p-2 ${
                      isActive
                        ? "bg-accent/10 text-accent"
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
                <p className="mt-4 text-sm font-semibold text-ink">{item.title}</p>
                <p className="mt-2 text-xs leading-5 text-muted">{item.description}</p>
              </button>
            );
          })}
        </div>

        <div className="mt-8 rounded-card border border-slate-200 bg-slate-50 p-6">
          <p className="section-kicker">
            {activeStep.title}
          </p>
          <p className="mt-2 text-sm leading-6 text-muted">{activeStep.description}</p>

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

              <div className="block rounded-card border border-[#d7ece7] bg-[#f4fbf8] p-4 md:col-span-2">
                <p className="text-sm font-semibold text-ink">Pricing modes come next</p>
                <p className="mt-2 text-sm leading-6 text-muted">
                  In the next step you can enable day, hourly, and slot pricing together, set a
                  rate for each mode, and choose which one renters see first.
                </p>
              </div>
            </div>
          )}

          {step === 1 && (
            <div className="mt-6 space-y-6">
              <div className="grid gap-4 md:grid-cols-2">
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
              </div>

              <div className="rounded-card border border-slate-200 bg-white p-5 shadow-sm">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <p className="text-sm font-semibold text-ink">Pricing toggle section</p>
                    <p className="mt-2 text-sm leading-6 text-muted">
                      Enable every rental mode you want to offer. At least one mode must stay on.
                    </p>
                  </div>
                  <span className="rounded-full bg-[#eef8f5] px-3 py-1 text-xs font-semibold uppercase tracking-[0.14em] text-accent">
                    Required
                  </span>
                </div>

                <div className="mt-5 flex flex-wrap gap-3">
                  {(["DAILY", "HOURLY", "SLOT_BASED"] as PricingMode[]).map((modeKey) => {
                    const isActive = draft.pricingMode === modeKey;

                    return (
                      <button
                        key={modeKey}
                        type="button"
                        onClick={() => onChange({ ...draft, pricingMode: modeKey })}
                        className={`rounded-2xl border px-4 py-3 text-sm font-semibold transition ${
                          isActive
                            ? "border-accent bg-[#eef8f5] text-accent"
                            : "border-slate-200 bg-white text-slate-600 hover:border-primary"
                        }`}
                      >
                        {formatPricingModeLabel(modeKey)}
                      </button>
                    );
                  })}
                </div>

                <div className="mt-5 grid gap-4 xl:grid-cols-3">
                  <div
                    className={`rounded-card border p-4 transition ${
                      draft.pricingMode === "DAILY" ? "border-accent bg-[#f5fffb]" : "border-slate-200 bg-slate-50"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="text-sm font-semibold text-ink">Day Rate</p>
                        <p className="mt-1 text-sm leading-6 text-muted">
                          {formatPricingModeDescription("DAILY")}
                        </p>
                      </div>
                      <input
                        type="checkbox"
                        checked={draft.dayPricingEnabled}
                        onChange={(event) =>
                          onChange({ ...draft, dayPricingEnabled: event.target.checked })
                        }
                        className="mt-1 h-4 w-4 rounded border-slate-300 text-accent focus:ring-accent"
                      />
                    </div>
                    <label className="mt-4 block">
                      <span className="text-sm font-medium text-slate-700">₹ per day</span>
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        disabled={!draft.dayPricingEnabled}
                        value={draft.dayRate}
                        onChange={(event) => onChange({ ...draft, dayRate: event.target.value })}
                        className="mt-2 w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-primary disabled:bg-slate-100"
                      />
                    </label>
                  </div>

                  <div
                    className={`rounded-card border p-4 transition ${
                      draft.pricingMode === "HOURLY" ? "border-accent bg-[#f5fffb]" : "border-slate-200 bg-slate-50"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="text-sm font-semibold text-ink">Hourly Rate</p>
                        <p className="mt-1 text-sm leading-6 text-muted">
                          {formatPricingModeDescription("HOURLY")}
                        </p>
                      </div>
                      <input
                        type="checkbox"
                        checked={draft.hourlyPricingEnabled}
                        onChange={(event) =>
                          onChange({ ...draft, hourlyPricingEnabled: event.target.checked })
                        }
                        className="mt-1 h-4 w-4 rounded border-slate-300 text-accent focus:ring-accent"
                      />
                    </div>
                    <label className="mt-4 block">
                      <span className="text-sm font-medium text-slate-700">₹ per hour</span>
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        disabled={!draft.hourlyPricingEnabled}
                        value={draft.hourlyRate}
                        onChange={(event) => onChange({ ...draft, hourlyRate: event.target.value })}
                        className="mt-2 w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-primary disabled:bg-slate-100"
                      />
                    </label>
                  </div>

                  <div
                    className={`rounded-card border p-4 transition ${
                      draft.pricingMode === "SLOT_BASED" ? "border-accent bg-[#f5fffb]" : "border-slate-200 bg-slate-50"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="text-sm font-semibold text-ink">Slot Rate</p>
                        <p className="mt-1 text-sm leading-6 text-muted">
                          {formatPricingModeDescription("SLOT_BASED")}
                        </p>
                      </div>
                      <input
                        type="checkbox"
                        checked={draft.slotPricingEnabled}
                        onChange={(event) =>
                          onChange({ ...draft, slotPricingEnabled: event.target.checked })
                        }
                        className="mt-1 h-4 w-4 rounded border-slate-300 text-accent focus:ring-accent"
                      />
                    </div>
                    <label className="mt-4 block">
                      <span className="text-sm font-medium text-slate-700">₹ per slot</span>
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        disabled={!draft.slotPricingEnabled}
                        value={draft.slotRate}
                        onChange={(event) => onChange({ ...draft, slotRate: event.target.value })}
                        className="mt-2 w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-primary disabled:bg-slate-100"
                      />
                    </label>
                  </div>
                </div>

                <div className="mt-5 rounded-2xl border border-[#d7ece7] bg-[#f4fbf8] p-4">
                  <p className="text-sm font-semibold text-ink">Fixed slot definition</p>
                  <div className="mt-3 grid gap-3 md:grid-cols-3">
                    {SLOT_DEFINITIONS.map((slot) => (
                      <div key={slot.key} className="rounded-2xl bg-white px-4 py-3 text-sm text-slate-600 shadow-sm">
                        <p className="font-semibold text-ink">{slot.label}</p>
                        <p className="mt-1">
                          {slot.startHour}:00 - {slot.endHour}:00
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              <label className="block">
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

              <div className="rounded-card border border-slate-200 bg-white p-4 shadow-sm">
                <p className="text-sm font-semibold text-ink">Pricing preview</p>
                <div className="mt-3 flex flex-wrap gap-3 text-sm text-slate-600">
                  <span className="rounded-full bg-slate-100 px-3 py-1 font-medium text-slate-800">
                    {getPricingModeLabel(draft.pricingMode, draft.slotLabel)}
                  </span>
                  {draft.dayPricingEnabled && draft.dayRate ? (
                    <span className="rounded-full bg-slate-100 px-3 py-1 font-medium text-slate-800">
                      {formatCurrency(Number(draft.dayRate))} / day
                    </span>
                  ) : null}
                  {draft.hourlyPricingEnabled && draft.hourlyRate ? (
                    <span className="rounded-full bg-slate-100 px-3 py-1 font-medium text-slate-800">
                      {formatCurrency(Number(draft.hourlyRate))} / hour
                    </span>
                  ) : null}
                  {draft.slotPricingEnabled && draft.slotRate ? (
                    <span className="rounded-full bg-slate-100 px-3 py-1 font-medium text-slate-800">
                      {formatCurrency(Number(draft.slotRate))} / slot
                    </span>
                  ) : null}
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

              <div className="md:col-span-2 rounded-card border border-[#d7ece7] bg-[#f4fbf8] p-4">
                <p className="text-sm font-semibold text-ink">Exact coordinates are not required</p>
                <p className="mt-2 text-sm leading-6 text-muted">
                  BorrowBox estimates the pickup map position from the address, city, and pincode.
                  Owners do not need to enter latitude or longitude manually.
                </p>
              </div>

              <label className="md:col-span-2 flex items-center justify-between rounded-card border border-slate-200 bg-white px-4 py-4 shadow-sm">
                <div>
                  <p className="text-sm font-semibold text-ink">Submit as available</p>
                  <p className="mt-1 text-sm text-muted">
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
              {suggestionLoading && validation.uploadedImages.length === 0 ? (
                <div className="rounded-card border border-[#d6eee7] bg-[#f3fbf8] p-4">
                  <p className="text-sm font-semibold text-ink">Finding a suggested image for this listing</p>
                  <p className="mt-2 text-sm leading-6 text-muted">
                    BorrowBox is checking Unsplash for a relevant tool photo based on the listing
                    name.
                  </p>
                  <div className="mt-4 h-48 animate-pulse rounded-3xl bg-white/80" />
                </div>
              ) : null}

              {suggestedImage && validation.uploadedImages.length === 0 ? (
                <div className="rounded-card border border-[#b9eadc] bg-[#eefaf5] p-4 shadow-sm">
                  <div className="flex flex-col gap-4 xl:flex-row">
                    <div className="overflow-hidden rounded-3xl border border-[rgba(15,42,71,0.08)] bg-white xl:w-[320px]">
                      <ToolImage
                        src={suggestedImage.previewUrl || suggestedImage.imageUrl}
                        alt={suggestedImage.alt ?? "Suggested tool listing image"}
                        containerClassName="aspect-[16/10] w-full"
                        imageClassName="h-full w-full"
                      />
                    </div>

                    <div className="flex-1">
                      <p className="text-sm font-semibold text-ink">
                        We found this image for your listing. You can keep it or upload your own.
                      </p>
                      <p className="mt-2 text-sm leading-6 text-muted">
                        Keep it to add it to this listing, or dismiss it and upload your own photos
                        instead.
                      </p>
                      {suggestedImage.description ? (
                        <p className="mt-3 text-sm italic text-muted">
                          {suggestedImage.description}
                        </p>
                      ) : null}
                      <p className="mt-3 text-xs uppercase tracking-[0.12em] text-muted">
                        Unsplash suggestion by {suggestedImage.photographerName}
                      </p>

                      <div className="mt-4 flex flex-wrap gap-3">
                        <button
                          type="button"
                          onClick={onUseSuggestedImage}
                          className="inline-flex items-center rounded-xl bg-accent px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-accent-700"
                        >
                          Keep this image
                        </button>
                        <button
                          type="button"
                          onClick={onDismissSuggestedImage}
                          className="inline-flex items-center rounded-xl border border-[#8ad9c4] px-4 py-2.5 text-sm font-semibold text-primary transition hover:border-accent hover:text-accent"
                        >
                          Dismiss
                        </button>
                        <a
                          href={suggestedImage.photoPageUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center rounded-xl text-sm font-semibold text-primary transition hover:text-accent"
                        >
                          View source photo
                        </a>
                      </div>
                    </div>
                  </div>
                </div>
              ) : null}

              <div className="rounded-card border border-slate-200 bg-white p-4 shadow-sm">
                <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
                  <div>
                    <p className="text-sm font-semibold text-ink">Upload listing photos</p>
                    <p className="mt-1 text-sm leading-6 text-muted">
                      Add clear listing images. You can also generate one suggestion first, then
                      decide whether to keep it.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-3">
                    {validation.uploadedImages.length === 0 ? (
                      <button
                        type="button"
                        onClick={onGenerateSuggestedImage}
                        disabled={suggestionLoading}
                        className="inline-flex items-center justify-center gap-2 rounded-xl border border-accent px-4 py-3 text-sm font-semibold text-accent transition hover:bg-accent hover:text-white disabled:cursor-not-allowed disabled:opacity-60"
                      >
                        <ImagePlus className="h-4 w-4" />
                        {suggestionLoading ? "Generating..." : suggestedImage ? "Generate another image" : "Generate image"}
                      </button>
                    ) : null}
                    <label className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl bg-accent px-4 py-3 text-sm font-semibold text-white transition hover:bg-accent-700">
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
                </div>

                {validation.uploadedImages.length > 0 ? (
                  <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                    {validation.uploadedImages.map((imageUrl, index) => (
                      <div
                        key={`${imageUrl}-${index}`}
                        className="overflow-hidden rounded-3xl border border-slate-200 bg-slate-50 shadow-sm"
                      >
                        <ToolImage
                          src={imageUrl}
                          alt={`Listing image ${index + 1}`}
                          containerClassName="h-40 w-full"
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
                  <div className="mt-4 rounded-3xl border border-dashed border-slate-300 bg-slate-50 p-5 text-sm text-muted">
                    No listing images uploaded yet. Upload at least one clear photo, or generate a
                    suggestion and keep it before submitting.
                  </div>
                )}
              </div>

              <div className="rounded-card border border-slate-200 bg-white p-4 shadow-sm">
                <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
                  <div>
                    <p className="text-sm font-semibold text-ink">Tool Demo Video</p>
                    <p className="mt-1 text-sm leading-6 text-muted">
                      Upload a short demo video (max 60 seconds, MP4/MOV, max 50MB).
                    </p>
                  </div>
                </div>

                <label className="mt-4 flex cursor-pointer flex-col items-center justify-center gap-3 rounded-[24px] border-2 border-dashed border-[rgba(0,200,151,0.34)] bg-[rgba(0,200,151,0.04)] px-5 py-8 text-center transition hover:bg-[rgba(0,200,151,0.08)]">
                  <div className="rounded-full bg-white p-4 text-accent shadow-sm">
                    <Video className="h-5 w-5" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-ink">
                      Upload a short demo video (max 60 seconds, MP4/MOV, max 50MB)
                    </p>
                    <p className="mt-2 text-sm text-muted">
                      Show the tool powered on, what is included, and how it is handled safely.
                    </p>
                  </div>
                  <span className="inline-flex rounded-xl bg-accent px-4 py-3 text-sm font-semibold text-white transition hover:bg-accent-700">
                    {uploadingVideo ? "Uploading video..." : "Upload demo video"}
                  </span>
                  <input
                    type="file"
                    accept="video/mp4,video/quicktime,.mp4,.mov"
                    disabled={uploadingVideo}
                    onChange={(event) => {
                      onUploadVideo(event.target.files?.[0] ?? null);
                      event.currentTarget.value = "";
                    }}
                    className="hidden"
                  />
                </label>

                {draft.videoUrl.trim() ? (
                  <div className="mt-4 overflow-hidden rounded-3xl border border-slate-200 bg-slate-50 shadow-sm">
                    <div className="relative">
                      <video
                        src={draft.videoUrl}
                        controls
                        poster={validation.effectiveImages[0] ?? undefined}
                        preload="metadata"
                        className="aspect-[16/9] w-full bg-slate-950 object-cover"
                      />
                      <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                        <span className="rounded-full bg-white/92 p-3 text-primary shadow-lg">
                          <PlayCircle className="h-6 w-6" />
                        </span>
                      </div>
                    </div>
                    <div className="flex items-center justify-between gap-3 px-4 py-3">
                      <div>
                        <p className="text-sm font-semibold text-ink">Demo video uploaded</p>
                        <p className="mt-1 text-xs text-muted">
                          Renters will see this before the image gallery on the public listing.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={onRemoveVideo}
                        className="text-sm font-semibold text-rose-600 transition hover:text-rose-700"
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                ) : (
                  <p className="mt-4 text-sm leading-6 text-muted">
                    Add a short walkthrough so renters understand what the tool does before they
                    commit to the booking.
                  </p>
                )}

                {!draft.videoUrl.trim() ? (
                  <p className="mt-4 text-sm font-medium text-danger">{REQUIRED_DEMO_VIDEO_MESSAGE}</p>
                ) : null}
              </div>

              <div className="rounded-card border border-slate-200 bg-white p-4 shadow-sm">
                <p className="text-sm font-semibold text-ink">Submission checklist</p>
                <ul className="mt-3 space-y-2 text-sm text-muted">
                  <li>{validation.effectiveImages.length >= 1 ? "Done" : "Pending"} - at least one image ready</li>
                  <li>{draft.videoUrl.trim() ? "Done" : "Pending"} - demo video uploaded</li>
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
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 px-4 py-3 text-sm font-semibold text-primary transition hover:bg-white disabled:cursor-not-allowed disabled:opacity-50"
            >
              <ArrowLeft className="h-4 w-4" />
              Back
            </button>

            {step < stepDefinitions.length - 1 ? (
              <button
                type="button"
                onClick={goNext}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-accent px-4 py-3 text-sm font-semibold text-white transition hover:bg-accent-700"
              >
                Next step
                <ArrowRight className="h-4 w-4" />
              </button>
            ) : (
              <button
                type="button"
                disabled={isSubmitDisabled}
                onClick={() => onSubmit(buildPayload(draft))}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-accent px-4 py-3 text-sm font-semibold text-white transition hover:bg-accent-700 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {mode === "create" ? "Submit listing" : "Save listing"}
              </button>
            )}
          </div>
        </div>
      </section>

      <aside className="space-y-6">
        <section className="product-card border border-slate-200 p-6">
          <p className="section-kicker">
            Live summary
          </p>
          <h3 className="mt-2 text-2xl font-extrabold tracking-tight text-ink">
            {draft.name.trim() || "Your listing preview"}
          </h3>
          <p className="mt-2 text-sm leading-6 text-muted">
            {draft.description.trim() || "Add a sharp description so renters and admins understand the listing quickly."}
          </p>

          <div className="mt-6 space-y-3">
            <div className="rounded-2xl bg-slate-50 px-4 py-3">
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-muted">
                Pricing
              </p>
              <p className="mt-2 text-sm font-semibold text-ink">{summaryRate}</p>
              <div className="mt-2 flex flex-wrap gap-2">
                {draft.dayPricingEnabled ? (
                  <span className="rounded-full bg-white px-3 py-1 text-xs font-semibold text-primary shadow-sm">
                    Day
                  </span>
                ) : null}
                {draft.hourlyPricingEnabled ? (
                  <span className="rounded-full bg-white px-3 py-1 text-xs font-semibold text-primary shadow-sm">
                    Hour
                  </span>
                ) : null}
                {draft.slotPricingEnabled ? (
                  <span className="rounded-full bg-white px-3 py-1 text-xs font-semibold text-primary shadow-sm">
                    Slot
                  </span>
                ) : null}
              </div>
              <p className="mt-2 text-sm text-muted">
                {getPricingModeLabel(draft.pricingMode, draft.slotLabel)}
              </p>
            </div>

            <div className="rounded-2xl bg-slate-50 px-4 py-3">
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-muted">
                Pickup
              </p>
              <p className="mt-2 text-sm font-semibold text-ink">
                {draft.city.trim() || "City not set yet"}
              </p>
              <p className="mt-1 text-sm text-muted">
                {draft.addressText.trim() || "Address not added yet"}
              </p>
            </div>

            <div className="rounded-2xl bg-slate-50 px-4 py-3">
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-muted">
                Images
              </p>
              <p className="mt-2 text-sm font-semibold text-ink">
                {validation.effectiveImages.length} image{validation.effectiveImages.length === 1 ? "" : "s"} ready
              </p>
              <p className="mt-1 text-sm text-muted">
                Minimum required: 1
              </p>
            </div>

            <div className="rounded-2xl bg-slate-50 px-4 py-3">
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-muted">
                Demo video
              </p>
              <p className="mt-2 text-sm font-semibold text-ink">
                {draft.videoUrl.trim() ? "Uploaded" : "Required"}
              </p>
              <p className="mt-1 text-sm text-muted">
                {draft.videoUrl.trim() ? "Ready for renter playback" : "Missing from listing"}
              </p>
            </div>
          </div>
        </section>
      </aside>
    </div>
  );
}
