import type { HTMLAttributes } from "react";

import { cn } from "../../utils/adminUi";

export function Card({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        "product-card rounded-card border border-[rgba(15,42,71,0.08)] bg-white p-0",
        className
      )}
      {...props}
    />
  );
}
