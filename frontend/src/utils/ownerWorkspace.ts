import type { OwnedToolDetail, OwnedToolListItem } from "../services/member.service";
import { formatCurrency } from "./memberUi";

type OwnerToolLike = Pick<
  OwnedToolListItem,
  "approvalStatus" | "isAvailable" | "pricingMode" | "slotLabel" | "priceHourly" | "priceDaily"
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
    return slotLabel?.trim() ? `Slot based (${slotLabel.trim()})` : "Slot based";
  }

  if (pricingMode === "HOURLY") {
    return "Hourly first";
  }

  return "Daily first";
}

export function getPrimaryRateCopy(tool: OwnerToolLike): string {
  if (tool.pricingMode === "SLOT_BASED" && tool.priceHourly !== null) {
    return `${formatCurrency(tool.priceHourly)} / ${tool.slotLabel?.trim() || "slot"}`;
  }

  if (tool.pricingMode === "HOURLY" && tool.priceHourly !== null) {
    return `${formatCurrency(tool.priceHourly)} / hour`;
  }

  return `${formatCurrency(tool.priceDaily)} / day`;
}
