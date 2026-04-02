import type { ButtonHTMLAttributes, ReactNode } from "react";

import { cn } from "../../utils/adminUi";

type ButtonVariant = "primary" | "secondary" | "ghost" | "outline" | "danger";
type ButtonSize = "sm" | "md" | "lg";

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  leadingIcon?: ReactNode;
  trailingIcon?: ReactNode;
}

const variantClasses: Record<ButtonVariant, string> = {
  primary:
    "bg-accent text-white shadow-lg hover:bg-accent-700 active:scale-[0.98] focus-visible:ring-accent/25",
  secondary:
    "border-2 border-accent bg-transparent text-accent hover:bg-accent hover:text-white active:scale-[0.98] focus-visible:ring-accent/20",
  ghost:
    "bg-transparent text-muted hover:text-primary hover:underline underline-offset-4 focus-visible:ring-slate-200",
  outline:
    "border-2 border-[rgba(15,42,71,0.12)] bg-white text-primary hover:border-primary hover:bg-[rgba(15,42,71,0.04)] focus-visible:ring-primary/12",
  danger:
    "bg-red-500 text-white shadow-lg hover:bg-red-600 active:scale-[0.98] focus-visible:ring-red-200"
};

const sizeClasses: Record<ButtonSize, string> = {
  sm: "min-h-10 px-4 py-2.5 text-sm",
  md: "min-h-11 px-5 py-3 text-sm",
  lg: "min-h-12 px-6 py-3 text-base"
};

export function Button({
  children,
  className,
  variant = "primary",
  size = "md",
  leadingIcon,
  trailingIcon,
  type = "button",
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      className={cn(
        "inline-flex items-center justify-center gap-2 rounded-xl font-semibold transition-all duration-200 ease-out focus-visible:outline-none focus-visible:ring-4 disabled:cursor-not-allowed disabled:opacity-60",
        variantClasses[variant],
        sizeClasses[size],
        className
      )}
      {...props}
    >
      {leadingIcon}
      <span>{children}</span>
      {trailingIcon}
    </button>
  );
}
