import { BadgeCheck, MapPin, ShieldCheck, Star, Video } from "lucide-react";
import { Link } from "react-router-dom";

import type { PublicToolListItem } from "../../services/publicTool.service";
import { cn } from "../../utils/adminUi";
import { formatCompactCurrency, formatDistance, formatRating } from "../../utils/publicSite";
import { formatPricingModeLabel } from "../../utils/rentalModes";
import { ToolImage } from "../media/ToolImage";
import { Badge } from "../ui/Badge";

interface PublicToolCardProps {
  tool: PublicToolListItem;
  featured?: boolean;
}

export function PublicToolCard({ tool, featured = false }: PublicToolCardProps) {
  return (
    <article className="group product-card product-card--interactive overflow-hidden border border-[rgba(15,42,71,0.08)] bg-white">
      <Link to={`/tools/${tool.id}`} className="block">
        <div className={cn("relative overflow-hidden bg-[#dfe8f2]", featured ? "aspect-[16/9]" : "aspect-[16/9]")}>
          <ToolImage
            src={tool.primaryImage}
            alt={tool.name}
            categoryName={tool.category.name}
            containerClassName="h-full w-full"
            imageClassName="transition duration-500 group-hover:scale-[1.03]"
            iconClassName="h-9 w-9"
          />

          <div className="absolute inset-x-0 bottom-0 h-1/3 bg-[linear-gradient(180deg,rgba(13,27,42,0)_0%,rgba(13,27,42,0.86)_100%)]" />

          <div className="absolute right-4 top-4 rounded-full bg-white px-3 py-1.5 text-sm font-extrabold text-primary shadow-sm">
            {formatCompactCurrency(tool.pricing.startingPrice)}
          </div>

          {tool.videoUrl ? (
            <div className="absolute left-4 top-4 inline-flex items-center gap-1.5 rounded-full bg-[rgba(13,27,42,0.84)] px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-white shadow-sm">
              <Video className="h-3.5 w-3.5" />
              Video
            </div>
          ) : null}

          <div className="absolute bottom-4 left-4">
            <Badge tone="accent" className="bg-accent text-white">
              {tool.category.name}
            </Badge>
          </div>

          {tool.owner.kycVerified && (
            <div className="absolute bottom-4 right-4 inline-flex items-center gap-1 rounded-full bg-white/96 px-3 py-1.5 text-xs font-semibold uppercase tracking-[0.08em] text-success shadow-sm">
              <BadgeCheck className="h-3.5 w-3.5" />
              Verified
            </div>
          )}
        </div>
      </Link>

      <div className="space-y-4 p-6">
        <div>
          <Link
            to={`/tools/${tool.id}`}
            className="text-[18px] font-extrabold leading-6 text-ink transition hover:text-accent"
          >
            {tool.name}
          </Link>
          <div className="mt-2 flex items-center gap-2 text-sm text-muted">
            <MapPin className="h-4 w-4 text-accent" />
            <span>{`${tool.owner.name} \u00b7 ${tool.city}`}</span>
          </div>
        </div>

        <p className="line-clamp-2 text-sm text-muted">
          {tool.description ??
            "Reliable professional-grade tool listing available through BorrowBox."}
        </p>

        <div className="flex flex-wrap items-center gap-3 text-sm text-muted">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[rgba(245,166,35,0.14)] px-3 py-1.5 font-semibold text-[#9a6513]">
            <Star className="h-4 w-4 fill-gold text-gold" />
            {formatRating(tool.rating)} {tool.reviewCount > 0 ? `(${tool.reviewCount})` : ""}
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[rgba(15,42,71,0.06)] px-3 py-1.5 font-semibold text-primary">
            <ShieldCheck className="h-4 w-4 text-accent" />
            Deposit {formatCompactCurrency(tool.securityDeposit)}
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[rgba(0,200,151,0.08)] px-3 py-1.5 font-semibold text-accent">
            {tool.distanceKm === null ? "Citywide" : formatDistance(tool.distanceKm)}
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[rgba(15,42,71,0.06)] px-3 py-1.5 font-semibold text-primary">
            From {formatPricingModeLabel(tool.pricing.preferredMode)}
          </span>
        </div>

        <Link
          to={`/tools/${tool.id}`}
          className="inline-flex w-full items-center justify-center rounded-xl bg-accent px-6 py-3 text-sm font-semibold text-white shadow-lg transition-all hover:bg-accent-700 active:scale-[0.98]"
        >
          View Listing
        </Link>
      </div>
    </article>
  );
}
