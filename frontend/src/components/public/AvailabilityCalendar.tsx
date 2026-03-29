import { CalendarDays } from "lucide-react";

import type { PublicToolAvailabilityBlock } from "../../services/publicTool.service";
import { buildAvailabilityGrid } from "../../utils/publicSite";

interface AvailabilityCalendarProps {
  unavailableRanges: PublicToolAvailabilityBlock[];
}

export function AvailabilityCalendar({ unavailableRanges }: AvailabilityCalendarProps) {
  const days = buildAvailabilityGrid(unavailableRanges);

  return (
    <div className="rounded-[28px] border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex items-center gap-3">
        <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-blue-100 text-primary">
          <CalendarDays className="h-5 w-5" />
        </div>
        <div>
          <h3 className="text-lg font-bold text-slate-950">Next 30 days</h3>
          <p className="text-sm text-slate-500">
            Green means open, rose means blocked by an existing booking or availability hold.
          </p>
        </div>
      </div>

      <div className="mt-5 grid grid-cols-5 gap-3 sm:grid-cols-6 lg:grid-cols-5 xl:grid-cols-6">
        {days.map((day) => (
          <div
            key={day.key}
            className={`rounded-2xl border px-3 py-3 text-center ${
              day.blocked
                ? "border-rose-200 bg-rose-50 text-rose-700"
                : "border-emerald-200 bg-emerald-50 text-emerald-700"
            }`}
          >
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em]">{day.label}</p>
            <p className="mt-1 text-lg font-bold">{day.day}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
