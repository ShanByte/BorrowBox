export type PricingMode = "DAILY" | "HOURLY" | "SLOT_BASED";
export type SlotKey = "MORNING" | "AFTERNOON" | "EVENING";

export type SlotDefinition = {
  key: SlotKey;
  label: string;
  startHour: number;
  endHour: number;
};

export type ToolPricingConfig = {
  preferredMode: PricingMode;
  startingPrice: number;
  day: {
    enabled: boolean;
    rate: number | null;
  };
  hour: {
    enabled: boolean;
    rate: number | null;
  };
  slot: {
    enabled: boolean;
    rate: number | null;
    slotLabel: string | null;
    slots: SlotDefinition[];
  };
  legacy: {
    pricingMode: PricingMode;
    priceDaily: number;
    priceHourly: number | null;
    slotLabel: string | null;
  };
};

export type RentalOrderPayload =
  | {
      pricingMode: "DAILY";
      startDate: string;
      endDate: string;
    }
  | {
      pricingMode: "HOURLY";
      startDatetime: string;
      endDatetime: string;
    }
  | {
      pricingMode: "SLOT_BASED";
      startDate: string;
      endDate: string;
      slotKey: SlotKey;
    };

export const SLOT_DEFINITIONS: SlotDefinition[] = [
  { key: "MORNING", label: "Morning", startHour: 6, endHour: 12 },
  { key: "AFTERNOON", label: "Afternoon", startHour: 12, endHour: 18 },
  { key: "EVENING", label: "Evening", startHour: 18, endHour: 22 }
];

export function formatPricingModeLabel(mode: PricingMode) {
  if (mode === "HOURLY") {
    return "Hourly";
  }

  if (mode === "SLOT_BASED") {
    return "Slot";
  }

  return "Daily";
}

export function formatPricingModeDescription(mode: PricingMode) {
  if (mode === "HOURLY") {
    return "Pick the exact start and end time you need.";
  }

  if (mode === "SLOT_BASED") {
    return "Choose a fixed project slot across one or more days.";
  }

  return "Book full-day access across the selected dates.";
}

export function calculateInclusiveDays(startDate: string, endDate: string) {
  const start = new Date(`${startDate}T00:00:00`);
  const end = new Date(`${endDate}T00:00:00`);
  return Math.max(Math.floor((end.getTime() - start.getTime()) / 86400000) + 1, 1);
}

export function calculateHourlyDuration(startDatetime: string, endDatetime: string) {
  const start = new Date(startDatetime);
  const end = new Date(endDatetime);
  return Math.max(Number(((end.getTime() - start.getTime()) / 3600000).toFixed(2)), 0);
}

export function getModeUnitLabel(mode: PricingMode) {
  if (mode === "HOURLY") {
    return "hour";
  }

  if (mode === "SLOT_BASED") {
    return "slot";
  }

  return "day";
}

export function getSlotDefinition(slotKey: SlotKey) {
  return SLOT_DEFINITIONS.find((slot) => slot.key === slotKey) ?? SLOT_DEFINITIONS[0];
}
