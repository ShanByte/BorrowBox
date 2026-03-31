import { BadgeCheck, MapPin, Star } from "lucide-react";
import { Link } from "react-router-dom";

import type { PublicToolListItem } from "../../services/publicTool.service";
import { cn } from "../../utils/adminUi";
import { formatCompactCurrency, formatDistance, formatRating } from "../../utils/publicSite";
import { Badge } from "../ui/Badge";
import { Card } from "../ui/Card";

interface PublicToolCardProps {
  tool: PublicToolListItem;
  featured?: boolean;
}

export function PublicToolCard({ tool, featured = false }: PublicToolCardProps) {
  return (
    <Card className="overflow-hidden">
      <Link to={`/tools/${tool.id}`} className="block">
        <div
          className={cn(
            "relative overflow-hidden bg-slate-100",
            featured ? "aspect-[16/10]" : "aspect-[4/3]"
          )}
        >
          {tool.primaryImage ? (
            <img
              src={tool.primaryImage}
              alt={tool.name}
              loading="lazy"
              decoding="async"
              className="h-full w-full object-cover transition duration-300 hover:scale-[1.03]"
            />
          ) : (
            <div className="flex h-full items-center justify-center text-sm text-slate-500">
              Listing image coming soon
            </div>
          )}
          <div className="absolute left-4 top-4">
            <Badge tone="primary">{tool.category.name}</Badge>
          </div>
          {tool.owner.kycVerified && (
            <div className="absolute right-4 top-4 inline-flex items-center gap-1 rounded-full bg-white/92 px-3 py-1 text-xs font-semibold text-accent shadow-sm">
              <BadgeCheck className="h-3.5 w-3.5" />
              Verified
            </div>
          )}
        </div>
      </Link>

      <div className="space-y-4 p-5">
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <Link
              to={`/tools/${tool.id}`}
              className="line-clamp-2 text-lg font-bold text-slate-950 transition hover:text-primary"
            >
              {tool.name}
            </Link>
            <p className="mt-1 text-sm text-slate-500">{tool.owner.name}</p>
          </div>
          <div className="text-right">
            <p className="text-lg font-black text-slate-950">{formatCompactCurrency(tool.priceDaily)}</p>
            <p className="text-xs font-medium uppercase tracking-[0.16em] text-slate-500">
              per day
            </p>
          </div>
        </div>

        <p className="line-clamp-2 text-sm leading-6 text-slate-600">
          {tool.description ?? "Reliable professional-grade tool listing available through BorrowBox."}
        </p>

        <div className="flex flex-wrap items-center gap-3 text-sm text-slate-600">
          <span className="inline-flex items-center gap-1.5">
            <Star className="h-4 w-4 fill-amber-400 text-amber-400" />
            {formatRating(tool.rating)} {tool.reviewCount > 0 ? `(${tool.reviewCount})` : ""}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <MapPin className="h-4 w-4 text-primary" />
            {tool.city}
          </span>
          <span>{formatDistance(tool.distanceKm)}</span>
        </div>
      </div>
    </Card>
  );
}
