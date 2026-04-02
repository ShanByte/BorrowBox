import { useEffect, useMemo, useState } from "react";
import { ArrowUpRight, Dot } from "lucide-react";

import { cn } from "../../utils/cn";

type LegalDocumentSection = {
  id: string;
  title: string;
  paragraphs: readonly string[];
  bullets?: readonly string[];
};

interface LegalDocumentLayoutProps {
  eyebrow: string;
  title: string;
  description: string;
  lastUpdated: string;
  sections: readonly LegalDocumentSection[];
}

export function LegalDocumentLayout({
  eyebrow,
  title,
  description,
  lastUpdated,
  sections
}: LegalDocumentLayoutProps) {
  const [activeSectionId, setActiveSectionId] = useState<string>(sections[0]?.id ?? "");

  const sectionIds = useMemo(() => sections.map((section) => section.id), [sections]);

  useEffect(() => {
    if (typeof window === "undefined" || sectionIds.length === 0) {
      return;
    }

    const sectionElements = sectionIds
      .map((id) => document.getElementById(id))
      .filter((element): element is HTMLElement => Boolean(element));

    if (!sectionElements.length) {
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        const visibleEntries = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio);

        if (visibleEntries[0]?.target.id) {
          setActiveSectionId(visibleEntries[0].target.id);
        }
      },
      {
        rootMargin: "-28% 0px -52% 0px",
        threshold: [0.2, 0.35, 0.6]
      }
    );

    sectionElements.forEach((element) => observer.observe(element));

    return () => observer.disconnect();
  }, [sectionIds]);

  return (
    <section className="bg-[radial-gradient(circle_at_top_left,rgba(0,200,151,0.12),transparent_22%),linear-gradient(180deg,#ecfbf7_0%,#f7f9fc_44%,#eef6fb_100%)]">
      <div className="mx-auto grid max-w-7xl gap-10 px-4 py-14 sm:px-6 lg:grid-cols-[270px_minmax(0,1fr)] lg:px-8 lg:py-16">
        <aside className="lg:sticky lg:top-28 lg:h-fit">
          <div className="rounded-[28px] border border-[rgba(15,42,71,0.08)] bg-white/82 p-5 shadow-[0_18px_50px_rgba(15,42,71,0.07)] backdrop-blur">
            <p className="section-kicker">Table Of Contents</p>
            <p className="mt-4 text-sm leading-6 text-muted">
              Jump between sections and BorrowBox will keep the current one highlighted as you
              read.
            </p>

            <nav className="mt-6" aria-label={`${title} table of contents`}>
              <ol className="space-y-2">
                {sections.map((section, index) => {
                  const isActive = activeSectionId === section.id;

                  return (
                    <li key={section.id}>
                      <a
                        href={`#${section.id}`}
                        aria-current={isActive ? "true" : undefined}
                        className={cn(
                          "group flex items-start gap-3 rounded-[18px] px-3 py-3 text-sm transition-all",
                          isActive
                            ? "bg-[rgba(0,200,151,0.10)] text-primary"
                            : "text-muted hover:bg-white hover:text-primary"
                        )}
                      >
                        <span
                          className={cn(
                            "mt-[2px] inline-flex h-6 min-w-6 items-center justify-center rounded-full text-[11px] font-semibold",
                            isActive
                              ? "bg-accent text-white"
                              : "bg-[rgba(15,42,71,0.06)] text-muted group-hover:text-primary"
                          )}
                        >
                          {String(index + 1).padStart(2, "0")}
                        </span>
                        <span className="flex-1 font-semibold leading-6">{section.title}</span>
                        <ArrowUpRight
                          className={cn(
                            "mt-1 h-3.5 w-3.5 shrink-0 transition",
                            isActive ? "text-accent" : "text-transparent group-hover:text-accent"
                          )}
                        />
                      </a>
                    </li>
                  );
                })}
              </ol>
            </nav>
          </div>
        </aside>

        <article className="overflow-hidden rounded-[34px] border border-[rgba(15,42,71,0.08)] bg-white shadow-[0_28px_90px_-50px_rgba(15,42,71,0.28)]">
          <div className="border-b border-[rgba(15,42,71,0.08)] bg-[linear-gradient(180deg,#ffffff_0%,#f9fcfd_100%)] px-6 py-8 sm:px-9 sm:py-10 lg:px-12 lg:py-12">
            <p className="section-kicker">{eyebrow}</p>
            <h1 className="mt-4 max-w-4xl text-4xl font-extrabold tracking-tight text-ink sm:text-5xl">
              {title}
            </h1>
            <p className="mt-4 text-sm font-semibold uppercase tracking-[0.1em] text-muted">
              Last updated: {lastUpdated}
            </p>
            <p className="mt-6 max-w-3xl text-base leading-8 text-muted">{description}</p>
          </div>

          <div className="px-6 py-8 sm:px-9 sm:py-10 lg:px-12 lg:py-12">
            {sections.map((section, index) => (
              <section
                key={section.id}
                id={section.id}
                className={cn("scroll-mt-32", index > 0 ? "border-t border-[rgba(15,42,71,0.08)] pt-10" : "")}
              >
                <div className="max-w-4xl">
                  <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-accent">
                    <Dot className="h-5 w-5" />
                    Section {String(index + 1).padStart(2, "0")}
                  </div>
                  <h2 className="mt-3 text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
                    {section.title}
                  </h2>

                  <div className="mt-5 space-y-4">
                    {section.paragraphs.map((paragraph) => (
                      <p key={paragraph} className="text-[15px] leading-8 text-muted sm:text-base">
                        {paragraph}
                      </p>
                    ))}
                  </div>

                  {section.bullets?.length ? (
                    <ul className="mt-6 space-y-3">
                      {section.bullets.map((bullet) => (
                        <li key={bullet} className="flex gap-3 text-[15px] leading-7 text-muted sm:text-base">
                          <span className="mt-2 h-2.5 w-2.5 shrink-0 rounded-full bg-accent" />
                          <span>{bullet}</span>
                        </li>
                      ))}
                    </ul>
                  ) : null}
                </div>
              </section>
            ))}
          </div>
        </article>
      </div>
    </section>
  );
}
