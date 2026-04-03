import { ChevronLeft, ChevronRight } from "lucide-react";

import { cn } from "../../utils/cn";

interface PaginationProps {
  page: number;
  totalPages: number;
  onPageChange: (page: number) => void;
  totalItems?: number;
  pageSize?: number;
  className?: string;
}

type PageToken = number | "...";

function buildPageTokens(page: number, totalPages: number): PageToken[] {
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, index) => index + 1);
  }

  const tokens: PageToken[] = [1];
  const start = Math.max(2, page - 1);
  const end = Math.min(totalPages - 1, page + 1);

  if (start > 2) {
    tokens.push("...");
  }

  for (let current = start; current <= end; current += 1) {
    tokens.push(current);
  }

  if (end < totalPages - 1) {
    tokens.push("...");
  }

  tokens.push(totalPages);
  return tokens;
}

export function Pagination({
  page,
  totalPages,
  onPageChange,
  totalItems,
  pageSize = 12,
  className
}: PaginationProps) {
  if (totalPages <= 1) {
    return null;
  }

  const tokens = buildPageTokens(page, totalPages);
  const startItem = totalItems !== undefined ? (page - 1) * pageSize + 1 : null;
  const endItem =
    totalItems !== undefined ? Math.min(page * pageSize, totalItems) : null;

  return (
    <div
      className={cn(
        "flex flex-col gap-4 rounded-[20px] border border-[rgba(15,42,71,0.08)] bg-white px-4 py-4 shadow-card sm:flex-row sm:items-center sm:justify-between",
        className
      )}
    >
      <div className="text-sm text-muted">
        {totalItems !== undefined && startItem !== null && endItem !== null ? (
          <span>
            Showing <span className="font-semibold text-ink">{startItem}</span>-
            <span className="font-semibold text-ink">{endItem}</span> of{" "}
            <span className="font-semibold text-ink">{totalItems}</span> tools
          </span>
        ) : (
          <span>
            Page <span className="font-semibold text-ink">{page}</span> of{" "}
            <span className="font-semibold text-ink">{totalPages}</span>
          </span>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => onPageChange(page - 1)}
          disabled={page <= 1}
          className="inline-flex items-center gap-1 rounded-xl border border-[rgba(15,42,71,0.08)] px-3 py-2 text-sm font-semibold text-primary transition hover:border-accent hover:text-accent disabled:cursor-not-allowed disabled:opacity-40"
        >
          <ChevronLeft className="h-4 w-4" />
          Previous
        </button>

        {tokens.map((token, index) =>
          token === "..." ? (
            <span
              key={`ellipsis-${index}`}
              className="px-2 text-sm font-semibold text-muted"
            >
              ...
            </span>
          ) : (
            <button
              key={token}
              type="button"
              onClick={() => onPageChange(token)}
              aria-current={page === token ? "page" : undefined}
              className={cn(
                "inline-flex h-10 min-w-10 items-center justify-center rounded-xl border px-3 text-sm font-semibold transition",
                page === token
                  ? "border-accent bg-accent text-white shadow-sm"
                  : "border-[rgba(15,42,71,0.08)] bg-white text-primary hover:border-accent hover:text-accent"
              )}
            >
              {token}
            </button>
          )
        )}

        <button
          type="button"
          onClick={() => onPageChange(page + 1)}
          disabled={page >= totalPages}
          className="inline-flex items-center gap-1 rounded-xl border border-[rgba(15,42,71,0.08)] px-3 py-2 text-sm font-semibold text-primary transition hover:border-accent hover:text-accent disabled:cursor-not-allowed disabled:opacity-40"
        >
          Next
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
