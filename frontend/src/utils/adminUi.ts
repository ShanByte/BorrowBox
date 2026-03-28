export const currencyFormatter = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 2
});

export function cn(...values: Array<string | false | null | undefined>) {
  return values.filter(Boolean).join(" ");
}

export function maskPhone(phone: string) {
  const digits = phone.replace(/\D/g, "");
  const suffix = digits.slice(-4);
  return suffix ? `****${suffix}` : phone;
}

export function maskDocument(value: string | null | undefined) {
  if (!value) {
    return "Not available";
  }

  const clean = value.trim();
  if (clean.length <= 4) {
    return clean;
  }

  return `${"*".repeat(Math.max(clean.length - 4, 0))}${clean.slice(-4)}`;
}

export function truncateId(value: string, start = 8, end = 4) {
  if (value.length <= start + end + 1) {
    return value;
  }

  return `${value.slice(0, start)}...${value.slice(-end)}`;
}

export function downloadCsv(filename: string, rows: Array<Record<string, unknown>>) {
  if (rows.length === 0) {
    return;
  }

  const headers = Object.keys(rows[0]);
  const csv = [
    headers.join(","),
    ...rows.map((row) =>
      headers
        .map((header) => {
          const value = row[header];
          const stringValue =
            value === null || value === undefined ? "" : String(value).replace(/"/g, '""');
          return `"${stringValue}"`;
        })
        .join(",")
    )
  ].join("\n");

  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");

  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}

export const orderStatusClasses: Record<string, string> = {
  PENDING: "bg-yellow-100 text-yellow-800 dark:bg-yellow-500/15 dark:text-yellow-300",
  CONFIRMED: "bg-blue-100 text-blue-800 dark:bg-blue-500/15 dark:text-blue-300",
  ACTIVE: "bg-sky-100 text-sky-800 dark:bg-sky-500/15 dark:text-sky-300",
  COMPLETED: "bg-emerald-100 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300",
  CANCELLED: "bg-red-100 text-red-800 dark:bg-red-500/15 dark:text-red-300",
  DISPUTED: "bg-orange-100 text-orange-800 dark:bg-orange-500/15 dark:text-orange-300"
};

export const approvalStatusClasses: Record<string, string> = {
  PENDING: "bg-yellow-100 text-yellow-800 dark:bg-yellow-500/15 dark:text-yellow-300",
  APPROVED: "bg-emerald-100 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300",
  REJECTED: "bg-red-100 text-red-800 dark:bg-red-500/15 dark:text-red-300"
};

export const kycStatusClasses: Record<string, string> = {
  PENDING: "bg-yellow-100 text-yellow-800 dark:bg-yellow-500/15 dark:text-yellow-300",
  APPROVED: "bg-emerald-100 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300",
  REJECTED: "bg-red-100 text-red-800 dark:bg-red-500/15 dark:text-red-300",
  NOT_SUBMITTED: "bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300"
};

export const deliveryStatusClasses: Record<string, string> = {
  UNASSIGNED: "bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300",
  ASSIGNED: "bg-indigo-100 text-indigo-800 dark:bg-indigo-500/15 dark:text-indigo-300",
  PICKED_UP: "bg-blue-100 text-blue-800 dark:bg-blue-500/15 dark:text-blue-300",
  IN_TRANSIT: "bg-sky-100 text-sky-800 dark:bg-sky-500/15 dark:text-sky-300",
  DELIVERED: "bg-emerald-100 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300",
  RETURN_PICKED: "bg-orange-100 text-orange-800 dark:bg-orange-500/15 dark:text-orange-300",
  RETURNED: "bg-teal-100 text-teal-800 dark:bg-teal-500/15 dark:text-teal-300"
};

export const paymentStatusClasses: Record<string, string> = {
  SUCCESS: "bg-emerald-100 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300",
  FAILED: "bg-red-100 text-red-800 dark:bg-red-500/15 dark:text-red-300",
  PENDING: "bg-yellow-100 text-yellow-800 dark:bg-yellow-500/15 dark:text-yellow-300",
  REFUNDED: "bg-blue-100 text-blue-800 dark:bg-blue-500/15 dark:text-blue-300"
};

export const paymentTypeClasses: Record<string, string> = {
  ADVANCE: "bg-blue-100 text-blue-800 dark:bg-blue-500/15 dark:text-blue-300",
  DEPOSIT: "bg-indigo-100 text-indigo-800 dark:bg-indigo-500/15 dark:text-indigo-300",
  PENALTY: "bg-orange-100 text-orange-800 dark:bg-orange-500/15 dark:text-orange-300",
  REFUND: "bg-red-100 text-red-800 dark:bg-red-500/15 dark:text-red-300",
  SUBSCRIPTION: "bg-violet-100 text-violet-800 dark:bg-violet-500/15 dark:text-violet-300"
};

export const subscriptionStatusClasses: Record<string, string> = {
  ACTIVE: "bg-emerald-100 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300",
  EXPIRED: "bg-red-100 text-red-800 dark:bg-red-500/15 dark:text-red-300",
  CANCELLED: "bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300"
};
