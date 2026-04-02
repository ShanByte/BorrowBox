import { ArrowUpRight, BadgeCheck, MapPin, ShieldCheck, Star } from "lucide-react";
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
    <Card className="group overflow-hidden border-[#ece2d6] bg-[rgba(255,255,255,0.92)] shadow-[0_30px_80px_-42px_rgba(15,23,42,0.26)] transition duration-300 hover:-translate-y-1.5 hover:shadow-[0_34px_90px_-38px_rgba(15,23,42,0.34)]">
      <Link to={`/tools/${tool.id}`} className="block">
        <div
          className={cn(
            "relative overflow-hidden bg-[#e8edf3]",
            featured ? "aspect-[16/10]" : "aspect-[4/3]"
          )}
        >
          {tool.primaryImage ? (
            <img
              src={tool.primaryImage}
              alt={tool.name}
              loading="lazy"
              decoding="async"
              className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.05]"
            />
          ) : (
            <div className="flex h-full items-center justify-center text-sm text-slate-500">
              Listing image coming soon
            </div>
          )}
          <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(15,23,42,0.04)_0%,rgba(15,23,42,0.15)_45%,rgba(15,23,42,0.62)_100%)]" />
          <div className="absolute left-4 top-4">
            <Badge tone="primary" className="bg-white/88 text-primary backdrop-blur-sm">
              {tool.category.name}
            </Badge>
          </div>
          {tool.owner.kycVerified && (
            <div className="absolute right-4 top-4 inline-flex items-center gap-1 rounded-full bg-white/92 px-3 py-1 text-xs font-semibold text-emerald-700 shadow-sm">
              <BadgeCheck className="h-3.5 w-3.5" />
              Verified
            </div>
          )}
          <div className="absolute bottom-4 left-4 right-4 flex items-end justify-between gap-3">
            <div className="rounded-2xl bg-white/14 px-3 py-2 text-white backdrop-blur-sm">
              <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-white/72">
                {tool.city}
              </p>
              <p className="mt-1 text-sm font-semibold text-white">
                {tool.distanceKm === null ? "Citywide access" : formatDistance(tool.distanceKm)}
              </p>
            </div>
            <div className="rounded-2xl bg-white px-3 py-2 text-right shadow-sm">
              <p className="text-lg font-black text-slate-950">{formatCompactCurrency(tool.priceDaily)}</p>
              <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-slate-500">
                per day
              </p>
            </div>
          </div>
        </div>
      </Link>

      <div className="space-y-4 p-5">
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <Link
              to={`/tools/${tool.id}`}
              className="line-clamp-2 text-xl font-black text-slate-950 transition hover:text-primary"
            >
              {tool.name}
            </Link>
            <p className="mt-1 text-sm text-slate-500">{tool.owner.name}</p>
          </div>
          <div className="rounded-full bg-[#eef4fb] px-3 py-1 text-xs font-semibold uppercase tracking-[0.18em] text-slate-600">
            {tool.condition}
          </div>
        </div>

        <p className="line-clamp-2 text-sm leading-6 text-slate-600">
          {tool.description ?? "Reliable professional-grade tool listing available through BorrowBox."}
        </p>

        <div className="flex flex-wrap items-center gap-3 text-sm text-slate-600">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#fff7e7] px-3 py-1.5">
            <Star className="h-4 w-4 fill-amber-400 text-amber-400" />
            {formatRating(tool.rating)} {tool.reviewCount > 0 ? `(${tool.reviewCount})` : ""}
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#eef4fb] px-3 py-1.5">
            <MapPin className="h-4 w-4 text-primary" />
            {tool.city}
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#edf8f3] px-3 py-1.5">
            <ShieldCheck className="h-4 w-4 text-emerald-600" />
            Deposit {formatCompactCurrency(tool.securityDeposit)}
          </span>
        </div>

        <div className="flex items-center justify-between border-t border-[#ece2d6] pt-4">
          <p className="text-sm font-medium text-slate-500">
            {tool.distanceKm === null ? "Across the city" : formatDistance(tool.distanceKm)}
          </p>
          <Link
            to={`/tools/${tool.id}`}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-950 transition group-hover:text-primary"
          >
            View listing
            <ArrowUpRight className="h-4 w-4" />
          </Link>
        </div>
      </div>
    </Card>
  );
}
