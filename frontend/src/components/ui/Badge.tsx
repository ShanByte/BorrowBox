import type { HTMLAttributes } from "react";

import { cn } from "../../utils/adminUi";

interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  tone?: "neutral" | "primary" | "accent" | "success" | "warning";
}

const toneClasses: Record<NonNullable<BadgeProps["tone"]>, string> = {
  neutral: "bg-slate-100 text-slate-700",
  primary: "bg-blue-100 text-primary",
  accent: "bg-emerald-100 text-accent",
  success: "bg-emerald-100 text-emerald-700",
  warning: "bg-amber-100 text-amber-800"
};

export function Badge({ className, tone = "neutral", ...props }: BadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full px-3 py-1 text-xs font-semibold tracking-[0.12em] uppercase",
        toneClasses[tone],
        className
      )}
      {...props}
    />
  );
}
