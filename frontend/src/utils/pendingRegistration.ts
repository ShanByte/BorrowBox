export type PendingRegistration = {
  name: string;
  email: string;
  phone: string;
  role: "OWNER" | "RENTER" | "DELIVERY_AGENT";
};

const STORAGE_KEY = "borrowbox:pending-registration";

export function loadPendingRegistration(): PendingRegistration | null {
  if (typeof window === "undefined") {
    return null;
  }

  const raw = window.sessionStorage.getItem(STORAGE_KEY);

  if (!raw) {
    return null;
  }

  try {
    return JSON.parse(raw) as PendingRegistration;
  } catch {
    window.sessionStorage.removeItem(STORAGE_KEY);
    return null;
  }
}

export function savePendingRegistration(data: PendingRegistration): void {
  if (typeof window === "undefined") {
    return;
  }

  window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(data));
}

export function clearPendingRegistration(): void {
  if (typeof window === "undefined") {
    return;
  }

  window.sessionStorage.removeItem(STORAGE_KEY);
}
