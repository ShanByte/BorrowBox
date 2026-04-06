import { cn } from "../utils/adminUi";

interface LogoProps {
  className?: string;
  compact?: boolean;
  light?: boolean;
}

function BorrowBoxMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 96 96" aria-hidden="true" className={cn("h-9 w-9", className)}>
      <path
        d="M46 12 70 26v32L46 74 22 58V26L46 12Z"
        fill="none"
        stroke="#102A63"
        strokeWidth="5"
        strokeLinejoin="round"
      />
      <path
        d="M22 26 46 40l24-14M46 40v34"
        fill="none"
        stroke="#102A63"
        strokeWidth="5"
        strokeLinejoin="round"
        strokeLinecap="round"
      />
      <path
        d="m56 10 7 1c5 1 9 4 11 8l-6 6-4-1-7 7-6-6 7-7-2-4Z"
        fill="#FF6A00"
      />
      <path
        d="M53 19 26 62"
        stroke="#FF6A00"
        strokeWidth="8"
        strokeLinecap="round"
      />
      <path
        d="M57 21 30 64"
        stroke="#FFF7ED"
        strokeWidth="2.8"
        strokeLinecap="round"
      />
      <path
        d="M63 46a16 16 0 0 1 11 11M68 42l4 4M74 48l5 1M77 56h5M76 64l4 2M71 71l2 5M63 74a12 12 0 1 1 12-12"
        fill="none"
        stroke="#102A63"
        strokeWidth="4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function Logo({ className, compact = false, light = false }: LogoProps) {
  return (
    <div className={cn("inline-flex items-center gap-3", className)}>
      <div
        className={cn(
          "flex h-12 w-12 items-center justify-center rounded-[18px] border shadow-soft",
          light ? "border-white/20 bg-white/95" : "border-[#d7e3f4] bg-white"
        )}
      >
        <BorrowBoxMark />
      </div>
      {!compact && (
        <div className="min-w-0">
          <p
            className={cn(
              "text-[1.7rem] font-extrabold tracking-[-0.05em] leading-none",
              light ? "text-white" : "text-[#102A63]"
            )}
          >
            <span>Borrow</span>
            <span className="text-[#FF6A00]">Box</span>
          </p>
          <p
            className={cn(
              "mt-1 text-[0.68rem] font-semibold uppercase tracking-[0.28em]",
              light ? "text-white/72" : "text-[#102A63]/72"
            )}
          >
            Tool Rental Marketplace
          </p>
        </div>
      )}
    </div>
  );
}
