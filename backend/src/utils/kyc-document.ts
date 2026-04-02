import { createHash } from "crypto";

const PROTECTED_KYC_PREFIX = "kyc_hash_v1";

function normalizeKycDocumentNumber(value: string): string {
  return value.trim().replace(/\s+/g, "").toUpperCase();
}

function parseProtectedKycDocumentNumber(value: string) {
  const [prefix, lengthPart, last4Part, digest] = value.split(":");

  if (prefix !== PROTECTED_KYC_PREFIX || !lengthPart || !last4Part || !digest) {
    return null;
  }

  const normalizedLength = Number.parseInt(lengthPart, 10);
  if (!Number.isInteger(normalizedLength) || normalizedLength <= 0) {
    return null;
  }

  return {
    normalizedLength,
    last4: decodeURIComponent(last4Part),
    digest
  };
}

export function isProtectedKycDocumentNumber(value: string | null | undefined): boolean {
  if (!value) {
    return false;
  }

  return parseProtectedKycDocumentNumber(value) !== null;
}

export function protectKycDocumentNumber(value: string): string {
  const normalized = normalizeKycDocumentNumber(value);
  const digest = createHash("sha256").update(normalized).digest("hex");
  const last4 = normalized.slice(-4);

  return `${PROTECTED_KYC_PREFIX}:${normalized.length}:${encodeURIComponent(last4)}:${digest}`;
}

export function maskKycDocumentNumber(value: string | null | undefined): string | null {
  if (!value) {
    return null;
  }

  const protectedValue = parseProtectedKycDocumentNumber(value);
  if (protectedValue) {
    const hiddenLength = Math.max(protectedValue.normalizedLength - protectedValue.last4.length, 0);
    return `${"*".repeat(hiddenLength)}${protectedValue.last4}`;
  }

  const normalized = normalizeKycDocumentNumber(value);
  if (!normalized) {
    return null;
  }

  const visible = normalized.slice(-4);
  const hiddenLength = Math.max(normalized.length - visible.length, 0);
  return `${"*".repeat(hiddenLength)}${visible}`;
}
