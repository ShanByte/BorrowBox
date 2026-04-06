import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";

import { cn } from "../../utils/cn";

export function WorkspaceHero({
  kicker,
  title,
  description,
  actions,
  stats,
  tone = "navy",
  statsLayout = "auto"
}: {
  kicker: string;
  title: string;
  description: string;
  actions?: ReactNode;
  stats?: Array<{ label: string; value: string; detail?: string }>;
  tone?: "navy" | "gold" | "teal";
  statsLayout?: "auto" | "row";
}) {
  const gradientClass =
    tone === "gold"
      ? "bg-[linear-gradient(135deg,#f5a623_0%,#ff7a30_100%)]"
      : tone === "teal"
        ? "bg-[linear-gradient(135deg,#0f2a47_0%,#00c897_130%)]"
        : "bg-[linear-gradient(135deg,#0f2a47_0%,#163759_55%,#00c897_140%)]";
  const hasThreeStats = stats?.length === 3;
  const statsGridClassName =
    statsLayout === "row"
      ? stats?.length === 4
        ? "grid gap-3 sm:grid-cols-2 xl:min-w-[760px] xl:grid-cols-4"
        : stats?.length === 3
          ? "grid gap-3 md:grid-cols-3 xl:min-w-[620px]"
          : stats?.length === 2
            ? "grid gap-3 sm:grid-cols-2 xl:min-w-[460px]"
            : "grid gap-3"
      : stats?.length === 1
        ? "grid gap-3 xl:min-w-[240px]"
        : stats?.length === 2
          ? "grid gap-3 sm:grid-cols-2 xl:min-w-[520px]"
          : stats?.length === 3
            ? "grid gap-3 sm:grid-cols-2 xl:min-w-[540px]"
            : "grid gap-3 sm:grid-cols-2 xl:min-w-[560px]";

  return (
    <section className={cn("overflow-hidden rounded-card p-8 text-white shadow-card-hover", gradientClass)}>
      <div className="flex flex-col gap-6 xl:flex-row xl:items-center xl:justify-between">
        <div className="max-w-3xl">
          <p className="text-xs font-semibold uppercase tracking-[0.24em] text-white/70">{kicker}</p>
          <h1 className="mt-4 text-4xl font-extrabold tracking-tight sm:text-5xl">{title}</h1>
          <p className="mt-4 max-w-2xl text-sm leading-7 text-white/80 sm:text-base">{description}</p>
          {actions ? <div className="mt-6 flex flex-wrap gap-3">{actions}</div> : null}
        </div>

        {stats?.length ? (
          <div className={statsGridClassName}>
            {stats.map((stat, index) => (
              <div
                key={`${stat.label}-${stat.value}`}
                className={cn(
                  "flex min-h-[118px] min-w-0 flex-col justify-center rounded-3xl border border-white/15 bg-white/10 px-5 py-4 backdrop-blur-sm",
                  hasThreeStats && statsLayout === "auto" && index === 2 && "sm:col-span-2"
                )}
              >
                <p className="text-xs font-semibold uppercase tracking-[0.16em] text-white/65">{stat.label}</p>
                <p className="mt-2 break-words text-lg font-bold sm:text-xl">{stat.value}</p>
                {stat.detail ? (
                  <p className="mt-1 break-words text-sm leading-6 text-white/75">{stat.detail}</p>
                ) : null}
              </div>
            ))}
          </div>
        ) : null}
      </div>
    </section>
  );
}

export function WorkspaceMetricCard({
  title,
  value,
  description,
  icon: Icon,
  accent = "accent"
}: {
  title: string;
  value: string;
  description: string;
  icon?: LucideIcon;
  accent?: "accent" | "navy" | "gold" | "success";
}) {
  const accentClass =
    accent === "gold"
      ? "border-l-gold"
      : accent === "navy"
        ? "border-l-primary"
        : accent === "success"
          ? "border-l-success"
          : "border-l-accent";

  const iconTone =
    accent === "gold"
      ? "bg-[#fff4de] text-[#b46b00]"
      : accent === "success"
        ? "bg-[#dff8ef] text-[#0f7b61]"
        : accent === "navy"
          ? "bg-primary/10 text-primary"
          : "bg-accent/10 text-accent";

  return (
    <article className={cn("product-card border border-slate-200 border-l-4 p-6", accentClass)}>
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-muted">{title}</p>
          <p className="mt-3 text-4xl font-extrabold tracking-tight text-ink">{value}</p>
          <p className="mt-3 text-sm leading-7 text-muted">{description}</p>
        </div>
        {Icon ? (
          <div className={cn("rounded-2xl p-3", iconTone)}>
            <Icon className="h-5 w-5" />
          </div>
        ) : null}
      </div>
    </article>
  );
}

export function WorkspacePanel({
  kicker,
  title,
  description,
  action,
  children,
  className
}: {
  kicker?: string;
  title: string;
  description?: string;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={cn("product-card border border-slate-200 p-6", className)}>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          {kicker ? <p className="section-kicker">{kicker}</p> : null}
          <h2 className={cn("text-2xl font-extrabold tracking-tight text-ink", kicker ? "mt-2" : "")}>{title}</h2>
          {description ? <p className="mt-2 text-sm leading-6 text-muted">{description}</p> : null}
        </div>
        {action}
      </div>
      <div className="mt-6">{children}</div>
    </section>
  );
}

export function WorkspaceEmptyState({
  title,
  description,
  action
}: {
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div className="rounded-card border border-dashed border-slate-300 bg-slate-50 p-8 text-center">
      <h3 className="text-lg font-extrabold tracking-tight text-ink">{title}</h3>
      <p className="mt-3 text-sm leading-6 text-muted">{description}</p>
      {action ? <div className="mt-5">{action}</div> : null}
    </div>
  );
}

export function WorkspaceChip({
  children,
  tone = "default"
}: {
  children: ReactNode;
  tone?: "default" | "accent" | "navy" | "gold" | "success" | "danger";
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold uppercase tracking-[0.12em]",
        tone === "accent" && "bg-accent/10 text-accent",
        tone === "navy" && "bg-primary/10 text-primary",
        tone === "gold" && "bg-[#fff4de] text-[#b46b00]",
        tone === "success" && "bg-[#dff8ef] text-[#0f7b61]",
        tone === "danger" && "bg-red-100 text-red-700",
        tone === "default" && "bg-slate-100 text-slate-700"
      )}
    >
      {children}
    </span>
  );
}
