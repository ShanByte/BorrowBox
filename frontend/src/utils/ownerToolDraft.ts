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
    slotLabel: tool.slotLabel ?? "",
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
