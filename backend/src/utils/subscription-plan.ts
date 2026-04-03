export type BorrowBoxPlusPlanKey = "monthly" | "annual";

export const BORROWBOX_PLUS_PLANS = {
  monthly: {
    key: "monthly",
    name: "BorrowBox Plus Monthly",
    familyName: "BorrowBox Plus",
    billingLabel: "Monthly Plan",
    price: 500,
    currency: "INR",
    durationDays: 30
  },
  annual: {
    key: "annual",
    name: "BorrowBox Plus Annual",
    familyName: "BorrowBox Plus",
    billingLabel: "Annual Plan",
    annualPrice: 5000,
    price: 5000,
    currency: "INR",
    durationDays: 365
  }
} as const;

export const BORROWBOX_PLUS_PLAN = BORROWBOX_PLUS_PLANS.annual;
export const DEFAULT_BORROWBOX_PLUS_PLAN_KEY: BorrowBoxPlusPlanKey = "annual";

const DAY_IN_MS = 24 * 60 * 60 * 1000;

export function getBorrowBoxPlusPlan(planKey: BorrowBoxPlusPlanKey = DEFAULT_BORROWBOX_PLUS_PLAN_KEY) {
  return BORROWBOX_PLUS_PLANS[planKey];
}

export function listBorrowBoxPlusPlans() {
  return [BORROWBOX_PLUS_PLANS.monthly, BORROWBOX_PLUS_PLANS.annual];
}

export function addBorrowBoxPlusDuration(
  baseDate: Date,
  planKey: BorrowBoxPlusPlanKey = DEFAULT_BORROWBOX_PLUS_PLAN_KEY
): Date {
  const plan = getBorrowBoxPlusPlan(planKey);
  return new Date(baseDate.getTime() + plan.durationDays * DAY_IN_MS);
}
