import type { OwnedToolDetail, OwnedToolListItem } from "../services/member.service";
import { formatCurrency } from "./memberUi";
import { formatPricingModeLabel } from "./rentalModes";

type OwnerToolLike = Pick<
  OwnedToolListItem,
  "approvalStatus" | "isAvailable" | "pricingMode" | "slotLabel" | "priceHourly" | "priceDaily" | "pricing"
> &
  Partial<Pick<OwnedToolDetail, "slotLabel">>;

export type OwnerListingVisualStatus = "ACTIVE" | "PAUSED" | "PENDING" | "REJECTED";

export function getOwnerListingVisualStatus(tool: OwnerToolLike): OwnerListingVisualStatus {
  if (tool.approvalStatus === "REJECTED") {
    return "REJECTED";
  }

  if (tool.approvalStatus === "PENDING") {
    return "PENDING";
  }

  return tool.isAvailable ? "ACTIVE" : "PAUSED";
}

export function getOwnerListingStatusClasses(status: OwnerListingVisualStatus): string {
  switch (status) {
    case "ACTIVE":
      return "bg-emerald-50 text-emerald-700 ring-emerald-200";
    case "PAUSED":
      return "bg-slate-100 text-slate-700 ring-slate-200";
    case "REJECTED":
      return "bg-rose-50 text-rose-700 ring-rose-200";
    case "PENDING":
    default:
      return "bg-amber-50 text-amber-700 ring-amber-200";
  }
}

export function getPricingModeLabel(
  pricingMode: "DAILY" | "HOURLY" | "SLOT_BASED",
  slotLabel?: string | null
): string {
  if (pricingMode === "SLOT_BASED") {
    return slotLabel?.trim() ? `${formatPricingModeLabel(pricingMode)} (${slotLabel.trim()})` : formatPricingModeLabel(pricingMode);
  }

  return `${formatPricingModeLabel(pricingMode)} pricing`;
}

export function getPrimaryRateCopy(tool: OwnerToolLike): string {
  if (tool.pricing.slot.enabled && tool.pricing.slot.rate !== null && tool.pricingMode === "SLOT_BASED") {
    return `${formatCurrency(tool.pricing.slot.rate)} / slot`;
  }

  if (tool.pricing.hour.enabled && tool.pricing.hour.rate !== null && tool.pricingMode === "HOURLY") {
    return `${formatCurrency(tool.pricing.hour.rate)} / hour`;
  }

  return `${formatCurrency(tool.pricing.day.rate ?? tool.priceDaily)} / day`;
}
