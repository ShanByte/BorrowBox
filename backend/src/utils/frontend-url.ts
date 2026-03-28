const LOCAL_FRONTEND_URL = "http://localhost:5173";

function normalizeUrl(value: string): string {
  return value.trim().replace(/\/+$/, "");
}

export function getFrontendUrls(): string[] {
  const values = [process.env.FRONTEND_URL, process.env.RENDER_EXTERNAL_URL, LOCAL_FRONTEND_URL]
    .flatMap((value) => (value ?? "").split(","))
    .map(normalizeUrl)
    .filter((value) => value.length > 0);

  return Array.from(new Set(values));
}

export function getPrimaryFrontendUrl(): string {
  const frontendUrls = getFrontendUrls();

  return (
    frontendUrls.find((value) => !value.includes("localhost")) ??
    frontendUrls[0] ??
    LOCAL_FRONTEND_URL
  );
}
