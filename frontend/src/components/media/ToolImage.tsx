import { useEffect, useState } from "react";
import {
  Bolt,
  HardHat,
  Hammer,
  Leaf,
  Wrench,
  type LucideIcon
} from "lucide-react";

import { cn } from "../../utils/adminUi";
import { resolveMediaUrl } from "../../utils/mediaUrl";
import { Skeleton } from "../ui/Skeleton";

type ToolImageProps = {
  src?: string | null;
  alt: string;
  categoryName?: string | null;
  containerClassName?: string;
  imageClassName?: string;
  fallbackClassName?: string;
  iconClassName?: string;
  loading?: "lazy" | "eager";
  decoding?: "async" | "sync" | "auto";
};

function getToolImageFallback(categoryName?: string | null): {
  Icon: LucideIcon;
  className: string;
} {
  const normalized = (categoryName ?? "").toLowerCase();

  if (normalized.includes("garden")) {
    return {
      Icon: Leaf,
      className: "bg-[linear-gradient(145deg,#e7fbf1_0%,#d4f5e6_100%)] text-[#1e8c68]"
    };
  }

  if (normalized.includes("construction")) {
    return {
      Icon: HardHat,
      className: "bg-[linear-gradient(145deg,#fff6df_0%,#ffe8bf_100%)] text-[#a36a09]"
    };
  }

  if (normalized.includes("hand")) {
    return {
      Icon: Hammer,
      className: "bg-[linear-gradient(145deg,#eef2f8_0%,#dde7f3_100%)] text-[#37506b]"
    };
  }

  if (normalized.includes("power")) {
    return {
      Icon: Bolt,
      className: "bg-[linear-gradient(145deg,#ecf8ff_0%,#d4ecff_100%)] text-[#245d91]"
    };
  }

  return {
    Icon: Wrench,
    className: "bg-[linear-gradient(145deg,#fff1e6_0%,#ffe1c6_100%)] text-[#a35c15]"
  };
}

export function ToolImage({
  src,
  alt,
  categoryName,
  containerClassName,
  imageClassName,
  fallbackClassName,
  iconClassName,
  loading = "lazy",
  decoding = "async"
}: ToolImageProps) {
  const resolvedSrc = resolveMediaUrl(src);
  const [status, setStatus] = useState<"loading" | "loaded" | "error">(
    resolvedSrc ? "loading" : "error"
  );

  useEffect(() => {
    setStatus(resolvedSrc ? "loading" : "error");
  }, [resolvedSrc]);

  const { Icon, className } = getToolImageFallback(categoryName);
  const showFallback = !resolvedSrc || status === "error";

  return (
    <div className={cn("relative overflow-hidden bg-slate-100", containerClassName)}>
      {resolvedSrc && !showFallback ? (
        <>
          {status !== "loaded" ? <Skeleton className="absolute inset-0 rounded-none" /> : null}
          <img
            src={resolvedSrc}
            alt={alt}
            loading={loading}
            decoding={decoding}
            onLoad={() => setStatus("loaded")}
            onError={() => setStatus("error")}
            className={cn(
              "h-full w-full object-cover transition-opacity duration-300",
              status === "loaded" ? "opacity-100" : "opacity-0",
              imageClassName
            )}
          />
        </>
      ) : null}

      {showFallback ? (
        <div
          className={cn(
            "flex h-full w-full items-center justify-center",
            className,
            fallbackClassName
          )}
        >
          <Icon className={cn("h-10 w-10", iconClassName)} aria-hidden="true" />
        </div>
      ) : null}
    </div>
  );
}
