"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";

interface PaginationProps {
  page: number;
  totalItems: number;
  pageSize: number;
  onPageChange: (nextPage: number) => void;
}

export function Pagination({
  page,
  totalItems,
  pageSize,
  onPageChange,
}: PaginationProps) {
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const safePage = Math.min(Math.max(1, page), totalPages);
  const hasPrev = safePage > 1;
  const hasNext = safePage < totalPages;

  if (totalItems === 0) return null;

  return (
    <nav
      aria-label="Pagination"
      className="flex items-center justify-between gap-3 pt-1"
    >
      <button
        type="button"
        disabled={!hasPrev}
        onClick={() => onPageChange(safePage - 1)}
        className="inline-flex min-h-[48px] cursor-pointer items-center gap-1.5 rounded-md border border-outline-admin bg-surface-card px-4 text-label-md font-semibold text-on-surface transition-colors hover:bg-surface-container disabled:cursor-not-allowed disabled:opacity-50"
      >
        <ChevronLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
        <span>Previous</span>
      </button>

      <span className="text-body-sm font-medium tabular-nums text-on-surface-variant">
        Page {safePage} of {totalPages}
      </span>

      <button
        type="button"
        disabled={!hasNext}
        onClick={() => onPageChange(safePage + 1)}
        className="inline-flex min-h-[48px] cursor-pointer items-center gap-1.5 rounded-md border border-outline-admin bg-surface-card px-4 text-label-md font-semibold text-on-surface transition-colors hover:bg-surface-container disabled:cursor-not-allowed disabled:opacity-50"
      >
        <span>Next</span>
        <ChevronRight className="h-4 w-4 shrink-0" aria-hidden="true" />
      </button>
    </nav>
  );
}
