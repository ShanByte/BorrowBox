import { useEffect } from "react";

const DEFAULT_TITLE = "BorrowBox | Verified tool rentals across your city";
const DEFAULT_DESCRIPTION =
  "BorrowBox helps renters, owners, and delivery teams coordinate verified tool rentals with clear pricing and citywide discovery.";

type PageMetaOptions = {
  title?: string;
  description?: string;
  noIndex?: boolean;
  path?: string;
};

function upsertMeta(selector: string, attributes: Record<string, string>) {
  let element = document.head.querySelector(selector) as HTMLMetaElement | null;

  if (!element) {
    element = document.createElement("meta");
    document.head.appendChild(element);
  }

  Object.entries(attributes).forEach(([key, value]) => {
    element?.setAttribute(key, value);
  });
}

function upsertLink(selector: string, attributes: Record<string, string>) {
  let element = document.head.querySelector(selector) as HTMLLinkElement | null;

  if (!element) {
    element = document.createElement("link");
    document.head.appendChild(element);
  }

  Object.entries(attributes).forEach(([key, value]) => {
    element?.setAttribute(key, value);
  });
}

export function usePageMeta({
  title,
  description = DEFAULT_DESCRIPTION,
  noIndex = false,
  path
}: PageMetaOptions) {
  useEffect(() => {
    const resolvedTitle = title ? `${title} | BorrowBox` : DEFAULT_TITLE;
    const resolvedDescription = description || DEFAULT_DESCRIPTION;
    const resolvedPath = path ?? window.location.pathname;
    const canonicalUrl = new URL(resolvedPath, window.location.origin).toString();

    document.title = resolvedTitle;

    upsertMeta('meta[name="description"]', {
      name: "description",
      content: resolvedDescription
    });
    upsertMeta('meta[property="og:title"]', {
      property: "og:title",
      content: resolvedTitle
    });
    upsertMeta('meta[property="og:description"]', {
      property: "og:description",
      content: resolvedDescription
    });
    upsertMeta('meta[property="og:url"]', {
      property: "og:url",
      content: canonicalUrl
    });
    upsertMeta('meta[name="twitter:title"]', {
      name: "twitter:title",
      content: resolvedTitle
    });
    upsertMeta('meta[name="twitter:description"]', {
      name: "twitter:description",
      content: resolvedDescription
    });
    upsertMeta('meta[name="robots"]', {
      name: "robots",
      content: noIndex ? "noindex, nofollow" : "index, follow"
    });
    upsertLink('link[rel="canonical"]', {
      rel: "canonical",
      href: canonicalUrl
    });
  }, [description, noIndex, path, title]);
}

