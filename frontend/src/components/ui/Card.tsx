import type { HTMLAttributes } from "react";

import { cn } from "../../utils/adminUi";

export function Card({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        "rounded-[28px] border border-white/70 bg-white/90 shadow-card backdrop-blur-sm",
        className
      )}
      {...props}
    />
  );
}
