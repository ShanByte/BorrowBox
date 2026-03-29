import { isMemberRole, type MemberRole } from "./authNavigation";

export type PendingRegistration = {
  name: string;
  email: string;
  phone: string;
  roles: MemberRole[];
  delivery?: {
    sms: boolean;
    email: boolean;
  };
};

const STORAGE_KEY = "borrowbox:pending-registration";

function normalizePendingRegistration(value: unknown): PendingRegistration | null {
  if (!value || typeof value !== "object") {
    return null;
  }

  const candidate = value as {
    name?: unknown;
    email?: unknown;
    phone?: unknown;
    role?: unknown;
    roles?: unknown;
    delivery?: {
      sms?: unknown;
      email?: unknown;
    };
  };

  if (
    typeof candidate.name !== "string" ||
    typeof candidate.email !== "string" ||
    typeof candidate.phone !== "string"
  ) {
    return null;
  }

  const rolesFromArray = Array.isArray(candidate.roles)
    ? candidate.roles.filter((role): role is MemberRole => typeof role === "string" && isMemberRole(role))
    : [];
  const roles =
    rolesFromArray.length > 0
      ? rolesFromArray
      : typeof candidate.role === "string" && isMemberRole(candidate.role)
        ? [candidate.role]
        : [];

  if (roles.length === 0) {
    return null;
  }

  return {
    name: candidate.name,
    email: candidate.email,
    phone: candidate.phone,
    roles,
    delivery:
      candidate.delivery &&
      typeof candidate.delivery.sms === "boolean" &&
      typeof candidate.delivery.email === "boolean"
        ? {
            sms: candidate.delivery.sms,
            email: candidate.delivery.email
          }
        : undefined
  };
}

export function loadPendingRegistration(): PendingRegistration | null {
  if (typeof window === "undefined") {
    return null;
  }

  const raw = window.sessionStorage.getItem(STORAGE_KEY);

  if (!raw) {
    return null;
  }

  try {
    const parsed = normalizePendingRegistration(JSON.parse(raw));

    if (!parsed) {
      window.sessionStorage.removeItem(STORAGE_KEY);
    }

    return parsed;
  } catch {
    window.sessionStorage.removeItem(STORAGE_KEY);
    return null;
  }
}

export function savePendingRegistration(data: PendingRegistration): void {
  if (typeof window === "undefined") {
    return;
  }

  window.sessionStorage.setItem(
    STORAGE_KEY,
    JSON.stringify({
      ...data,
      roles: data.roles.filter(isMemberRole)
    })
  );
}

export function clearPendingRegistration(): void {
  if (typeof window === "undefined") {
    return;
  }

  window.sessionStorage.removeItem(STORAGE_KEY);
}
