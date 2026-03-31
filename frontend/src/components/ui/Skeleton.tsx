import type { HTMLAttributes } from "react";

import { cn } from "../../utils/adminUi";

export function Skeleton({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        "animate-pulse rounded-2xl bg-slate-200/80 dark:bg-slate-800/80",
        className
      )}
      aria-hidden="true"
      {...props}
    />
  );
}

