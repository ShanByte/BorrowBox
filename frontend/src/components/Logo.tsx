import { cn } from "../utils/adminUi";

interface LogoProps {
  className?: string;
  compact?: boolean;
  light?: boolean;
}

export function Logo({ className, compact = false, light = false }: LogoProps) {
  return (
    <div className={cn("inline-flex items-center gap-3", className)}>
      <div className="relative flex h-11 w-11 items-center justify-center overflow-hidden rounded-[16px] bg-[linear-gradient(145deg,#0f2a47_0%,#163759_56%,#00c897_100%)] text-white shadow-soft">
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
        <div className="absolute -right-1 -top-1 h-4 w-4 rounded-full border-2 border-white/85 bg-gold" />
      </div>
      {!compact && (
        <div className="min-w-0">
          <p className={cn("text-[1.65rem] font-extrabold tracking-[-0.04em]", light ? "text-white" : "text-ink")}>
            BorrowBox
          </p>
          <p
            className={cn(
              "text-[0.72rem] font-semibold uppercase tracking-[0.32em]",
              light ? "text-white/70" : "text-muted"
            )}
          >
            Tool Rentals
          </p>
        </div>
      )}
    </div>
  );
}
