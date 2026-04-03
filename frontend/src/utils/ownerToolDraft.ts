import type { OwnedToolDetail } from "../services/member.service";

export type OwnerToolDraft = {
  name: string;
  description: string;
  categoryId: string;
  modelNumber: string;
  sizeDescription: string;
  weightKg: string;
  condition: string;
  pricingMode: "DAILY" | "HOURLY" | "SLOT_BASED";
  dayPricingEnabled: boolean;
  hourlyPricingEnabled: boolean;
  slotPricingEnabled: boolean;
  dayRate: string;
  hourlyRate: string;
  slotRate: string;
  slotLabel: string;
  priceHourly: string;
  priceDaily: string;
  securityDeposit: string;
  videoUrl: string;
  addressText: string;
  city: string;
  pincode: string;
  latitude: string;
  longitude: string;
  isAvailable: boolean;
  images: string;
};

export function buildEmptyOwnerToolDraft(): OwnerToolDraft {
  return {
    name: "",
    description: "",
    categoryId: "",
    modelNumber: "",
    sizeDescription: "",
    weightKg: "",
    condition: "GOOD",
    pricingMode: "DAILY",
    dayPricingEnabled: true,
    hourlyPricingEnabled: false,
    slotPricingEnabled: false,
    dayRate: "",
    hourlyRate: "",
    slotRate: "",
    slotLabel: "",
    priceHourly: "",
    priceDaily: "",
    securityDeposit: "",
    videoUrl: "",
    addressText: "",
    city: "",
    pincode: "",
    latitude: "",
    longitude: "",
    isAvailable: true,
    images: ""
  };
}

export function buildOwnerToolDraftFromDetail(tool: OwnedToolDetail): OwnerToolDraft {
  return {
    name: tool.name,
    description: tool.description ?? "",
    categoryId: tool.category.id,
    modelNumber: tool.modelNumber ?? "",
    sizeDescription: tool.sizeDescription ?? "",
    weightKg: tool.weightKg?.toString() ?? "",
    condition: tool.condition,
    pricingMode: tool.pricingMode,
    dayPricingEnabled: tool.pricing.day.enabled,
    hourlyPricingEnabled: tool.pricing.hour.enabled,
    slotPricingEnabled: tool.pricing.slot.enabled,
    dayRate: tool.pricing.day.rate?.toString() ?? "",
    hourlyRate: tool.pricing.hour.rate?.toString() ?? "",
    slotRate: tool.pricing.slot.rate?.toString() ?? "",
    slotLabel: tool.pricing.slot.slotLabel ?? tool.slotLabel ?? "",
    priceHourly: tool.priceHourly?.toString() ?? "",
    priceDaily: tool.priceDaily.toString(),
    securityDeposit: tool.securityDeposit.toString(),
    videoUrl: tool.videoUrl ?? "",
    addressText: tool.addressText,
    city: tool.city,
    pincode: tool.pincode,
    latitude: tool.latitude.toString(),
    longitude: tool.longitude.toString(),
    isAvailable: tool.isAvailable,
    images: tool.images.map((image) => image.url).join("\n")
  };
}
