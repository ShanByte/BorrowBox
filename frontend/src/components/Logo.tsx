import { cn } from "../utils/adminUi";

interface LogoProps {
  className?: string;
  compact?: boolean;
  light?: boolean;
}

export function Logo({ className, compact = false, light = false }: LogoProps) {
  return (
    <div className={cn("inline-flex items-center gap-3", className)}>
      <div className="relative flex h-11 w-11 items-center justify-center overflow-hidden rounded-2xl bg-[linear-gradient(145deg,#0f172a_0%,#1d4ed8_62%,#0f766e_100%)] text-white shadow-soft">
        <svg viewBox="0 0 64 64" aria-hidden="true" className="h-7 w-7">
          <path
            d="M32 6 50 16.5v21L32 58 14 37.5v-21L32 6Z"
            fill="none"
            stroke="currentColor"
            strokeWidth="4"
            strokeLinejoin="round"
          />
          <path d="M14 16.5 32 27l18-10.5" fill="none" stroke="currentColor" strokeWidth="4" strokeLinejoin="round" />
          <path d="M32 27v31" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" />
        </svg>
        <div className="absolute -right-1 -top-1 h-4 w-4 rounded-full border-2 border-white/80 bg-amber-300" />
      </div>
      {!compact && (
        <div className="min-w-0">
          <p className={cn("text-lg font-bold", light ? "text-white" : "text-slate-950")}>
            BorrowBox
          </p>
          <p
            className={cn(
              "text-xs uppercase tracking-[0.22em]",
              light ? "text-white/70" : "text-slate-500"
            )}
          >
            Tool Rentals
          </p>
        </div>
      )}
    </div>
  );
}
