"use client";

import { useState } from "react";

const PAGE_SIZE = 8;

export function usePagination<T>(items: T[]) {
  const [requested, setPage] = useState(1);
  const pages = Math.max(1, Math.ceil(items.length / PAGE_SIZE));
  const page = Math.min(requested, pages);
  const start = (page - 1) * PAGE_SIZE;
  return { rows: items.slice(start, start + PAGE_SIZE), page, pages, setPage };
}

interface Props {
  page: number;
  pages: number;
  setPage: (value: number) => void;
  label: string;
}

/**
 * Pagination controls - mobile-friendly with responsive layout.
 * Stacks on mobile, inline on desktop.
 */
export function Pagination({ page, pages, setPage, label }: Props) {
  if (pages <= 1) return null;
  
  const button = "rounded-md border border-zinc-300 px-2 py-1 text-xs font-medium hover:bg-zinc-100 disabled:cursor-not-allowed disabled:opacity-50 dark:border-zinc-700 dark:hover:bg-zinc-800 sm:px-3 sm:py-2 sm:text-sm";
  
  return (
    <nav aria-label={label} className="mt-4 flex flex-col items-start justify-between gap-3 text-sm sm:flex-row sm:items-center sm:justify-end">
      <span aria-live="polite" className="text-xs text-zinc-600 dark:text-zinc-400 sm:text-sm">
        Page {page} of {pages}
      </span>
      <div className="flex gap-2">
        <button
          type="button"
          className={button}
          disabled={page === 1}
          onClick={() => setPage(page - 1)}
          aria-label="Previous"
        >
          ← Previous
        </button>
        <button
          type="button"
          className={button}
          disabled={page === pages}
          onClick={() => setPage(page + 1)}
          aria-label="Next"
        >
          Next →
        </button>
      </div>
    </nav>
  );
}
