import { differenceInCalendarDays, eachDayOfInterval, endOfDay, format, isWithinInterval, startOfDay } from "date-fns";
import {
  BriefcaseBusiness,
  Camera,
  Drill,
  Hammer,
  PackageCheck,
  Paintbrush,
  ShieldCheck,
  Sparkles,
  Truck,
  Wrench,
  type LucideIcon
} from "lucide-react";

import type { PublicToolAvailabilityBlock, PublicToolCategory } from "../services/publicTool.service";

export function formatCompactCurrency(value: number) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0
  }).format(value);
}

export function formatRating(value: number) {
  return value > 0 ? value.toFixed(1) : "New";
}

export function formatDistance(distanceKm: number | null) {
  if (distanceKm === null) {
    return "Across the city";
  }

  return `${distanceKm.toFixed(1)} km away`;
}

export function calculateDeliveryFee(distanceKm: number) {
  if (distanceKm <= 7) {
    return 50;
  }

  return 50 + Math.ceil(distanceKm - 7) * 5;
}

export function calculateBookingDays(startDate: string, endDate: string) {
  const start = startOfDay(new Date(startDate));
  const end = startOfDay(new Date(endDate));
  return Math.max(differenceInCalendarDays(end, start) + 1, 1);
}

export function buildAvailabilityGrid(unavailableRanges: PublicToolAvailabilityBlock[]) {
  const start = startOfDay(new Date());
  const end = endOfDay(new Date(Date.now() + 29 * 24 * 60 * 60 * 1000));

  return eachDayOfInterval({ start, end }).map((date) => {
    const blocked = unavailableRanges.some((range) =>
      isWithinInterval(date, {
        start: startOfDay(new Date(range.startDate)),
        end: endOfDay(new Date(range.endDate))
      })
    );

    return {
      key: format(date, "yyyy-MM-dd"),
      label: format(date, "EEE"),
      day: format(date, "d"),
      blocked
    };
  });
}

const categoryIconMatchers: Array<{ match: RegExp; icon: LucideIcon }> = [
  { match: /camera|photo|video/i, icon: Camera },
  { match: /paint|finish/i, icon: Paintbrush },
  { match: /delivery|transport/i, icon: Truck },
  { match: /safety|secure/i, icon: ShieldCheck },
  { match: /drill|machine/i, icon: Drill },
  { match: /construction|tool|repair/i, icon: Wrench },
  { match: /professional|business/i, icon: BriefcaseBusiness }
];

export function getCategoryIcon(category: Pick<PublicToolCategory, "name" | "description">): LucideIcon {
  const haystack = `${category.name} ${category.description ?? ""}`;
  const matched = categoryIconMatchers.find((entry) => entry.match.test(haystack));
  return matched?.icon ?? Hammer;
}

export const howItWorksSteps = [
  {
    title: "Browse tools instantly",
    description: "Search by city, price, condition, and live availability before you commit.",
    icon: Sparkles
  },
  {
    title: "Confirm verified listings",
    description: "Check owner verification, ratings, and upfront delivery pricing before booking.",
    icon: ShieldCheck
  },
  {
    title: "Coordinate pickup or delivery",
    description: "Choose the schedule that fits your project and keep every update in one place.",
    icon: PackageCheck
  }
];

export const testimonials = [
  {
    name: "Rohit Kulkarni",
    role: "Interior Contractor",
    quote: "BorrowBox lets us source one-off equipment in minutes instead of buying tools that sit idle."
  },
  {
    name: "Ayesha Merchant",
    role: "Studio Founder",
    quote: "The platform feels trustworthy because you can compare verified owners, prices, and recent reviews at a glance."
  },
  {
    name: "Nikhil Patil",
    role: "Rental Owner",
    quote: "Listing equipment is straightforward, and the demand from nearby renters is exactly what we needed."
  }
];
