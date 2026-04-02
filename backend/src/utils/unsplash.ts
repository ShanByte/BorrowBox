import { ServiceError } from "./service-error";

const UNSPLASH_API_ROOT = "https://api.unsplash.com";

type UnsplashSearchResponse = {
  results?: Array<{
    id: string;
    alt_description?: string | null;
    description?: string | null;
    urls: {
      thumb: string;
      small: string;
      regular: string;
    };
    links: {
      html: string;
      download_location: string;
    };
    user: {
      name: string;
      username: string;
      links: {
        html: string;
      };
    };
  }>;
};

export type ToolImageSuggestion = {
  id: string;
  imageUrl: string;
  previewUrl: string;
  alt: string | null;
  description: string | null;
  source: "UNSPLASH";
  photographerName: string;
  photographerUsername: string;
  photographerProfileUrl: string;
  photoPageUrl: string;
  downloadLocation: string;
};

function getUnsplashAccessKey() {
  return process.env.UNSPLASH_ACCESS_KEY?.trim() || null;
}

function buildSearchQuery(toolName: string, categoryName?: string) {
  const primary = toolName.trim();

  if (!categoryName?.trim()) {
    return primary;
  }

  return `${primary} ${categoryName.trim()}`;
}

async function parseUnsplashResponse<T>(response: Response): Promise<T> {
  const contentType = response.headers.get("content-type") ?? "";

  if (!contentType.includes("application/json")) {
    throw new ServiceError(502, "Unsplash returned an unexpected response.");
  }

  return (await response.json()) as T;
}

export async function fetchToolImageSuggestion(
  toolName: string,
  categoryName?: string
): Promise<ToolImageSuggestion | null> {
  const trimmedToolName = toolName.trim();
  const accessKey = getUnsplashAccessKey();

  if (!accessKey || trimmedToolName.length < 2) {
    return null;
  }

  const query = buildSearchQuery(trimmedToolName, categoryName);
  const url = new URL(`${UNSPLASH_API_ROOT}/search/photos`);
  url.searchParams.set("query", query);
  url.searchParams.set("per_page", "1");
  url.searchParams.set("page", "1");
  url.searchParams.set("orientation", "landscape");
  url.searchParams.set("content_filter", "high");

  const response = await fetch(url, {
    headers: {
      Authorization: `Client-ID ${accessKey}`,
      "Accept-Version": "v1"
    }
  });

  if (!response.ok) {
    const message =
      response.status === 403 || response.status === 401
        ? "Unsplash access is not configured correctly."
        : response.status === 429
          ? "Unsplash rate limit reached. Try again shortly."
          : "Could not fetch a suggested listing image right now.";

    throw new ServiceError(response.status, message);
  }

  const payload = await parseUnsplashResponse<UnsplashSearchResponse>(response);
  const [firstResult] = payload.results ?? [];

  if (!firstResult) {
    return null;
  }

  return {
    id: firstResult.id,
    imageUrl: firstResult.urls.regular,
    previewUrl: firstResult.urls.small,
    alt: firstResult.alt_description ?? null,
    description: firstResult.description ?? null,
    source: "UNSPLASH",
    photographerName: firstResult.user.name,
    photographerUsername: firstResult.user.username,
    photographerProfileUrl: firstResult.user.links.html,
    photoPageUrl: firstResult.links.html,
    downloadLocation: firstResult.links.download_location
  };
}
