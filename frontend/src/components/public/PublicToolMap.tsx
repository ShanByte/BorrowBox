import "leaflet/dist/leaflet.css";

import { divIcon } from "leaflet";
import { BadgeCheck, MapPin, Star } from "lucide-react";
import { MapContainer, Marker, Popup, TileLayer } from "react-leaflet";
import { Link } from "react-router-dom";

import type { PublicToolListItem } from "../../services/publicTool.service";
import { formatCompactCurrency, formatRating } from "../../utils/publicSite";

const defaultCenter: [number, number] = [18.5204, 73.8567];

const toolMarkerIcon = divIcon({
  className: "",
  html: '<div style="display:flex;height:34px;width:34px;align-items:center;justify-content:center;border-radius:9999px;background:#2563eb;border:4px solid #dbeafe;color:#fff;font-size:14px;font-weight:800;">BB</div>',
  iconSize: [34, 34],
  iconAnchor: [17, 17]
});

interface PublicToolMapProps {
  tools: PublicToolListItem[];
}

export function PublicToolMap({ tools }: PublicToolMapProps) {
  const mappableTools = tools.filter(
    (tool) => Number.isFinite(tool.latitude) && Number.isFinite(tool.longitude)
  );

  const center: [number, number] =
    mappableTools.length > 0
      ? [mappableTools[0].latitude, mappableTools[0].longitude]
      : defaultCenter;

  return (
    <div className="overflow-hidden rounded-[28px] border border-white/70 bg-white shadow-card">
      <div className="border-b border-slate-200 px-5 py-4">
        <h3 className="text-lg font-bold text-slate-950">Map View</h3>
        <p className="mt-1 text-sm text-slate-500">
          Compare nearby verified listings across the city.
        </p>
      </div>
      <div className="h-[440px]">
        <MapContainer center={center} zoom={12} scrollWheelZoom className="h-full w-full">
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          {mappableTools.map((tool) => (
            <Marker
              key={tool.id}
              position={[tool.latitude, tool.longitude]}
              icon={toolMarkerIcon}
            >
              <Popup>
                <div className="w-56 space-y-2">
                  <div className="flex items-start justify-between gap-3">
                    <p className="font-semibold text-slate-950">{tool.name}</p>
                    {tool.owner.kycVerified && (
                      <BadgeCheck className="mt-0.5 h-4 w-4 text-accent" />
                    )}
                  </div>
                  <p className="text-xs text-slate-500">{tool.category.name}</p>
                  <div className="flex items-center gap-3 text-xs text-slate-600">
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="h-3.5 w-3.5 text-primary" />
                      {tool.city}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                      {formatRating(tool.rating)}
                    </span>
                  </div>
                  <p className="text-sm font-semibold text-slate-950">
                    From {formatCompactCurrency(tool.pricing.startingPrice)}
                  </p>
                  <Link to={`/tools/${tool.id}`} className="text-sm font-semibold text-primary">
                    View details
                  </Link>
                </div>
              </Popup>
            </Marker>
          ))}
        </MapContainer>
      </div>
    </div>
  );
}
