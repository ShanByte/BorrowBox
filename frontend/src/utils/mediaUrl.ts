import { getBackendBaseUrl } from "../services/baseUrl";

const MEDIA_PATH_PREFIXES = ["uploads/", "storage/v1/object/public/"];
const MEDIA_KEY_PATTERN = /(url|image)$/i;

function trimTrailingSlashes(value: string): string {
  return value.replace(/\/+$/, "");
}

function ensureTrailingSlash(value: string): string {
  return value.endsWith("/") ? value : `${value}/`;
}

function stripRelativePrefix(value: string): string {
  return value.replace(/^[./]+/, "");
}

function isMediaPath(value: string): boolean {
  const normalized = stripRelativePrefix(value);
  return MEDIA_PATH_PREFIXES.some((prefix) => normalized.startsWith(prefix));
}

function isLocalHostname(hostname: string): boolean {
  const normalized = hostname.toLowerCase();
  return normalized === "localhost" || normalized === "127.0.0.1" || normalized === "::1";
}

function getMediaBaseUrl(): string {
  const backendBaseUrl = getBackendBaseUrl();
  if (backendBaseUrl) {
    return trimTrailingSlashes(backendBaseUrl);
  }

  if (typeof window !== "undefined") {
    return trimTrailingSlashes(window.location.origin);
  }

  return "";
}

function resolveAgainstMediaBase(pathname: string): string {
  const mediaBaseUrl = getMediaBaseUrl();

  if (!mediaBaseUrl) {
    return pathname;
  }

  return new URL(pathname, ensureTrailingSlash(mediaBaseUrl)).toString();
}

export function resolveMediaUrl(value?: string | null): string | null {
  if (!value) {
    return null;
  }

  const trimmed = value.trim();

  if (!trimmed) {
    return null;
  }

  if (trimmed.startsWith("data:") || trimmed.startsWith("blob:")) {
    return trimmed;
  }

  if (trimmed.startsWith("//")) {
    const protocol = typeof window !== "undefined" ? window.location.protocol : "https:";
    return `${protocol}${trimmed}`;
  }

  if (isMediaPath(trimmed)) {
    const normalizedPath = stripRelativePrefix(trimmed);
    return resolveAgainstMediaBase(`/${normalizedPath}`);
  }

  try {
    const parsed = new URL(trimmed);
    const normalizedPath = parsed.pathname.replace(/^\/+/, "");

    if (!isMediaPath(normalizedPath)) {
      return trimmed;
    }

    const mediaBaseUrl = getMediaBaseUrl();
    if (!mediaBaseUrl) {
      return trimmed;
    }

    const parsedMediaBaseUrl = new URL(ensureTrailingSlash(mediaBaseUrl));
    const shouldRewrite =
      isLocalHostname(parsed.hostname) ||
      (parsed.hostname === parsedMediaBaseUrl.hostname &&
        parsed.protocol !== parsedMediaBaseUrl.protocol);

    if (!shouldRewrite) {
      return trimmed;
    }

    return new URL(`${parsed.pathname}${parsed.search}${parsed.hash}`, parsedMediaBaseUrl).toString();
  } catch {
    return trimmed;
  }
}

function normalizeMediaValue(value: unknown, key?: string): unknown {
  if (Array.isArray(value)) {
    return value.map((item) => normalizeMediaValue(item));
  }

  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value).map(([entryKey, entryValue]) => [
        entryKey,
        normalizeMediaValue(entryValue, entryKey)
      ])
    );
  }

  if (typeof value === "string" && key && MEDIA_KEY_PATTERN.test(key)) {
    return resolveMediaUrl(value) ?? value;
  }

  return value;
}

export function normalizeMediaUrls<T>(value: T): T {
  return normalizeMediaValue(value) as T;
}
