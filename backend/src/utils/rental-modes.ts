import { PricingMode, Prisma } from "@prisma/client";

export const ORDER_BLOCK_REASON_PREFIX = "ORDER:";

/**
 * Fixed time-of-day slot definitions for slot-based rentals.
 *
 * The evening slot ends at 22:00 (not midnight). The gap from 22:00 to 06:00
 * is intentionally unbookable for slot-based rentals — this is expected for a
 * physical tool rental platform where late-night pickups are impractical.
 * Hourly and daily rentals are not affected by these boundaries.
 */
export const SLOT_DEFINITIONS = [
  {
    key: "MORNING",
    label: "Morning",
    startHour: 6,
    endHour: 12
  },
  {
    key: "AFTERNOON",
    label: "Afternoon",
    startHour: 12,
    endHour: 18
  },
  {
    key: "EVENING",
    label: "Evening",
    startHour: 18,
    endHour: 22
  }
] as const;

export type SlotKey = (typeof SLOT_DEFINITIONS)[number]["key"];

export type AvailabilityStatus = "AVAILABLE" | "PARTIAL" | "UNAVAILABLE";

export type RentalWindow = {
  start: Date;
  end: Date;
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
    slots: typeof SLOT_DEFINITIONS;
  };
};

type ToolPricingSource = {
  pricingMode?: PricingMode | null;
  dayPricingEnabled?: boolean | null;
  hourlyPricingEnabled?: boolean | null;
  slotPricingEnabled?: boolean | null;
  dayRate?: Prisma.Decimal | number | null;
  hourlyRate?: Prisma.Decimal | number | null;
  slotRate?: Prisma.Decimal | number | null;
  priceDaily?: Prisma.Decimal | number | null;
  priceHourly?: Prisma.Decimal | number | null;
  slotLabel?: string | null;
};

type AvailabilityBlockLike = {
  startDate: Date;
  endDate: Date;
  reason: string | null;
};

function toNumber(value: Prisma.Decimal | number | null | undefined): number | null {
  if (value === null || value === undefined) {
    return null;
  }

  return Number(value);
}

function overlapWindows(left: RentalWindow, right: RentalWindow): boolean {
  return left.start < right.end && left.end > right.start;
}

function withUtcTime(date: Date, hour: number) {
  return new Date(
    Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate(), hour, 0, 0, 0)
  );
}

function startOfUtcDay(date: Date) {
  return withUtcTime(date, 0);
}

function addUtcDays(date: Date, days: number) {
  const next = new Date(date);
  next.setUTCDate(next.getUTCDate() + days);
  return next;
}

function diffHours(start: Date, end: Date) {
  return (end.getTime() - start.getTime()) / 3600000;
}

function diffMinutes(start: Date, end: Date) {
  return (end.getTime() - start.getTime()) / 60000;
}

function getOverlapMinutes(left: RentalWindow, right: RentalWindow) {
  if (!overlapWindows(left, right)) {
    return 0;
  }

  const start = Math.max(left.start.getTime(), right.start.getTime());
  const end = Math.min(left.end.getTime(), right.end.getTime());
  return Math.max((end - start) / 60000, 0);
}

function getFirstEnabledMode(pricing: ToolPricingConfig) {
  if (pricing.day.enabled) {
    return PricingMode.DAILY;
  }

  if (pricing.hour.enabled) {
    return PricingMode.HOURLY;
  }

  return PricingMode.SLOT_BASED;
}

function getSlotDefinition(slotKey: SlotKey) {
  const slot = SLOT_DEFINITIONS.find((item) => item.key === slotKey);
  if (!slot) {
    throw new Error(`Unsupported slot key: ${slotKey}`);
  }

  return slot;
}

function getOverlapModeReason(pricingMode: PricingMode | null) {
  if (pricingMode === PricingMode.DAILY) {
    return "Unavailable — booked as full day rental";
  }

  if (pricingMode === PricingMode.SLOT_BASED) {
    return "Unavailable — this slot is already booked";
  }

  if (pricingMode === PricingMode.HOURLY) {
    return "Unavailable — overlaps an hourly booking";
  }

  return "Unavailable — this window is already booked";
}

function parseLegacyBlockReason(reason: string | null) {
  if (!reason?.startsWith(ORDER_BLOCK_REASON_PREFIX)) {
    return null;
  }

  const remainder = reason.slice(ORDER_BLOCK_REASON_PREFIX.length);
  const [firstPart, orderId] = remainder.split(":");

  if (!firstPart) {
    return null;
  }

  if (firstPart === PricingMode.DAILY || firstPart === PricingMode.HOURLY || firstPart === PricingMode.SLOT_BASED) {
    return {
      pricingMode: firstPart,
      orderId: orderId ?? null
    };
  }

  return {
    pricingMode: null,
    orderId: firstPart
  };
}

export function parseDateOnlyUtc(value: string) {
  const [year, month, day] = value.split("-").map((part) => Number(part));
  if (!year || !month || !day) {
    throw new Error("Invalid date input");
  }

  return new Date(Date.UTC(year, month - 1, day, 0, 0, 0, 0));
}

export function countInclusiveUtcDays(startDate: Date, endDate: Date) {
  const start = startOfUtcDay(startDate);
  const end = startOfUtcDay(endDate);
  return Math.floor((end.getTime() - start.getTime()) / 86400000) + 1;
}

export function buildDailyRentalWindows(startDate: Date, endDate: Date): RentalWindow[] {
  const start = startOfUtcDay(startDate);
  const endExclusive = addUtcDays(startOfUtcDay(endDate), 1);

  return [
    {
      start,
      end: endExclusive
    }
  ];
}

export function buildHourlyRentalWindows(startDatetime: Date, endDatetime: Date): RentalWindow[] {
  return [{ start: startDatetime, end: endDatetime }];
}

export function buildSlotRentalWindows(
  startDate: Date,
  endDate: Date,
  slotKey: SlotKey
): RentalWindow[] {
  const slot = getSlotDefinition(slotKey);
  const totalDays = countInclusiveUtcDays(startDate, endDate);

  return Array.from({ length: totalDays }, (_, index) => {
    const currentDate = addUtcDays(startOfUtcDay(startDate), index);
    return {
      start: withUtcTime(currentDate, slot.startHour),
      end: withUtcTime(currentDate, slot.endHour)
    };
  });
}

export function getOrderBlockReason(orderId: string, pricingMode: PricingMode) {
  return `${ORDER_BLOCK_REASON_PREFIX}${pricingMode}:${orderId}`;
}

export function getSlotDefinitionByKey(slotKey: SlotKey) {
  return getSlotDefinition(slotKey);
}

export function normalizeToolPricing(source: ToolPricingSource): ToolPricingConfig {
  const dayRate = toNumber(source.dayRate) ?? toNumber(source.priceDaily);
  const hourlyRate = toNumber(source.hourlyRate) ?? toNumber(source.priceHourly);
  const slotRate =
    toNumber(source.slotRate) ??
    (source.pricingMode === PricingMode.SLOT_BASED ? toNumber(source.priceHourly) ?? dayRate : null);

  const pricing: ToolPricingConfig = {
    preferredMode: source.pricingMode ?? PricingMode.DAILY,
    startingPrice: 0,
    day: {
      enabled: source.dayPricingEnabled ?? Boolean(dayRate),
      rate: dayRate
    },
    hour: {
      enabled: source.hourlyPricingEnabled ?? (source.pricingMode === PricingMode.HOURLY || Boolean(hourlyRate)),
      rate: hourlyRate
    },
    slot: {
      enabled: source.slotPricingEnabled ?? (source.pricingMode === PricingMode.SLOT_BASED || Boolean(slotRate)),
      rate: slotRate,
      slotLabel: source.slotLabel?.trim() || "Morning / Afternoon / Evening",
      slots: SLOT_DEFINITIONS
    }
  };

  const availableRates = [pricing.day, pricing.hour, pricing.slot]
    .filter((entry) => entry.enabled && entry.rate !== null)
    .map((entry) => entry.rate as number);
  pricing.startingPrice = availableRates.length > 0 ? Math.min(...availableRates) : 0;

  if (
    pricing.preferredMode === PricingMode.DAILY &&
    !pricing.day.enabled &&
    (pricing.hour.enabled || pricing.slot.enabled)
  ) {
    pricing.preferredMode = getFirstEnabledMode(pricing);
  }

  if (
    pricing.preferredMode === PricingMode.HOURLY &&
    !pricing.hour.enabled &&
    (pricing.day.enabled || pricing.slot.enabled)
  ) {
    pricing.preferredMode = getFirstEnabledMode(pricing);
  }

  if (
    pricing.preferredMode === PricingMode.SLOT_BASED &&
    !pricing.slot.enabled &&
    (pricing.day.enabled || pricing.hour.enabled)
  ) {
    pricing.preferredMode = getFirstEnabledMode(pricing);
  }

  return pricing;
}

export function buildAvailabilityForDate(blocks: AvailabilityBlockLike[], date: Date) {
  const dayWindow = {
    start: startOfUtcDay(date),
    end: addUtcDays(startOfUtcDay(date), 1)
  };
  const overlappingBlocks = blocks.filter((block) =>
    overlapWindows(dayWindow, { start: block.startDate, end: block.endDate })
  );

  const totalBookedMinutes = overlappingBlocks.reduce((sum, block) => {
    return sum + getOverlapMinutes(dayWindow, { start: block.startDate, end: block.endDate });
  }, 0);

  const dayFullyBlocked =
    overlappingBlocks.some((block) => parseLegacyBlockReason(block.reason)?.pricingMode === PricingMode.DAILY) ||
    totalBookedMinutes >= diffMinutes(dayWindow.start, dayWindow.end);

  const dayStatus: AvailabilityStatus =
    overlappingBlocks.length === 0
      ? "AVAILABLE"
      : dayFullyBlocked
        ? "UNAVAILABLE"
        : "PARTIAL";

  return {
    date: dayWindow.start.toISOString().slice(0, 10),
    day: {
      status: dayStatus,
      reason:
        dayStatus === "AVAILABLE"
          ? null
          : dayStatus === "UNAVAILABLE"
            ? "Unavailable — booked as full day rental"
            : "Partially booked — hourly or slot rentals already exist on this date",
      bookable: dayStatus === "AVAILABLE"
    },
    hourly: Array.from({ length: 24 }, (_, hour) => {
      const hourlyWindow = {
        start: withUtcTime(dayWindow.start, hour),
        end: withUtcTime(dayWindow.start, hour + 1)
      };
      const overlapping = overlappingBlocks.find((block) =>
        overlapWindows(hourlyWindow, { start: block.startDate, end: block.endDate })
      );
      const pricingMode = parseLegacyBlockReason(overlapping?.reason ?? null)?.pricingMode ?? null;

      return {
        label: `${String(hour).padStart(2, "0")}:00`,
        startDatetime: hourlyWindow.start.toISOString(),
        endDatetime: hourlyWindow.end.toISOString(),
        status: overlapping ? "UNAVAILABLE" : "AVAILABLE",
        reason: overlapping ? getOverlapModeReason(pricingMode) : null,
        bookable: !overlapping
      };
    }),
    slots: SLOT_DEFINITIONS.map((slot) => {
      const slotWindow = {
        start: withUtcTime(dayWindow.start, slot.startHour),
        end: withUtcTime(dayWindow.start, slot.endHour)
      };
      const overlapping = overlappingBlocks.find((block) =>
        overlapWindows(slotWindow, { start: block.startDate, end: block.endDate })
      );
      const pricingMode = parseLegacyBlockReason(overlapping?.reason ?? null)?.pricingMode ?? null;

      return {
        key: slot.key,
        label: slot.label,
        startDatetime: slotWindow.start.toISOString(),
        endDatetime: slotWindow.end.toISOString(),
        status: overlapping ? "UNAVAILABLE" : "AVAILABLE",
        reason: overlapping ? getOverlapModeReason(pricingMode) : null,
        bookable: !overlapping
      };
    })
  };
}

export function getSelectedRentalDurationHours(windows: RentalWindow[]) {
  return windows.reduce((total, window) => total + diffHours(window.start, window.end), 0);
}
