import { cn } from "../utils/adminUi";

interface LogoProps {
  className?: string;
  compact?: boolean;
}

export function Logo({ className, compact = false }: LogoProps) {
  return (
    <div className={cn("inline-flex items-center gap-3", className)}>
      <div className="relative flex h-11 w-11 items-center justify-center overflow-hidden rounded-2xl bg-[linear-gradient(135deg,#2563eb_0%,#1d4ed8_45%,#10b981_100%)] text-white shadow-soft">
        <span className="text-sm font-black tracking-[0.2em]">BB</span>
        <div className="absolute -right-1 -top-1 h-4 w-4 rounded-full border-2 border-white/80 bg-amber-300" />
      </div>
      {!compact && (
        <div className="min-w-0">
          <p className="text-lg font-bold text-slate-950">BorrowBox</p>
          <p className="text-xs uppercase tracking-[0.22em] text-slate-500">
            Rent Better
          </p>
        </div>
      )}
    </div>
  );
}
