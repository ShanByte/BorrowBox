export const BORROWBOX_PLUS_PLAN = {
  name: "BorrowBox Plus",
  annualPrice: 5000,
  currency: "INR",
  durationDays: 365
} as const;

const DAY_IN_MS = 24 * 60 * 60 * 1000;

export function addBorrowBoxPlusDuration(baseDate: Date): Date {
  return new Date(baseDate.getTime() + BORROWBOX_PLUS_PLAN.durationDays * DAY_IN_MS);
}
