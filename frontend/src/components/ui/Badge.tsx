import type { HTMLAttributes } from "react";

import { cn } from "../../utils/adminUi";

interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  tone?: "neutral" | "primary" | "accent" | "success" | "warning";
}

const toneClasses: Record<NonNullable<BadgeProps["tone"]>, string> = {
  neutral: "bg-[rgba(15,42,71,0.08)] text-muted",
  primary: "bg-[rgba(15,42,71,0.08)] text-primary",
  accent: "bg-[rgba(0,200,151,0.16)] text-accent",
  success: "bg-[rgba(56,161,105,0.14)] text-success",
  warning: "bg-[rgba(245,166,35,0.2)] text-[#9a6513]"
};

export function Badge({ className, tone = "neutral", ...props }: BadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full px-3 py-1 text-[11px] font-semibold tracking-[0.14em] uppercase",
        toneClasses[tone],
        className
      )}
      {...props}
    />
  );
}
