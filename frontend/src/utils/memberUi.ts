export function formatCurrency(value: number | null | undefined): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0
  }).format(value ?? 0);
}

export function formatDateTime(value: string | null | undefined): string {
  if (!value) {
    return "Not available";
  }

  return new Intl.DateTimeFormat("en-IN", {
    dateStyle: "medium",
    timeStyle: "short"
  }).format(new Date(value));
}

export function formatDate(value: string | null | undefined): string {
  if (!value) {
    return "Not available";
  }

  return new Intl.DateTimeFormat("en-IN", {
    dateStyle: "medium"
  }).format(new Date(value));
}

export function formatStatusLabel(value: string): string {
  return value
    .toLowerCase()
    .split("_")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

export function getRoleLabel(role: string): string {
  return formatStatusLabel(role);
}

export function formatRelativeTimeFromNow(value: string | null | undefined): string {
  if (!value) {
    return "Not available";
  }

  const target = new Date(value).getTime();
  const now = Date.now();
  const diffMs = target - now;
  const diffHours = Math.round(diffMs / (60 * 60 * 1000));
  const rtf = new Intl.RelativeTimeFormat("en", { numeric: "auto" });

  if (Math.abs(diffHours) < 24) {
    return rtf.format(diffHours, "hour");
  }

  const diffDays = Math.round(diffHours / 24);
  if (Math.abs(diffDays) < 30) {
    return rtf.format(diffDays, "day");
  }

  const diffMonths = Math.round(diffDays / 30);
  return rtf.format(diffMonths, "month");
}

export function getCountdownLabel(endDatetime: string | null | undefined): string {
  if (!endDatetime) {
    return "Schedule unavailable";
  }

  const diffMs = new Date(endDatetime).getTime() - Date.now();
  if (diffMs <= 0) {
    return "Due now";
  }

  const totalHours = Math.ceil(diffMs / (60 * 60 * 1000));
  if (totalHours < 24) {
    return `${totalHours} hour${totalHours === 1 ? "" : "s"} left`;
  }

  const totalDays = Math.ceil(totalHours / 24);
  return `${totalDays} day${totalDays === 1 ? "" : "s"} left`;
}

export function toDateTimeLocalValue(value: Date): string {
  const offsetMs = value.getTimezoneOffset() * 60 * 1000;
  return new Date(value.getTime() - offsetMs).toISOString().slice(0, 16);
}

export function toIsoFromLocalDateTime(value: string): string {
  return new Date(value).toISOString();
}
