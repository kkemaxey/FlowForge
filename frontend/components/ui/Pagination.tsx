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

export function Pagination({ page, pages, setPage, label }: Props) {
  if (pages <= 1) return null;
  const button = "rounded-md border border-zinc-300 px-3 py-2 disabled:opacity-40";
  return (
    <nav aria-label={label} className="mt-2 flex items-center justify-end gap-3 text-sm">
      <button type="button" className={button} disabled={page === 1} onClick={() => setPage(page - 1)}>Previous</button>
      <span aria-live="polite">Page {page} of {pages}</span>
      <button type="button" className={button} disabled={page === pages} onClick={() => setPage(page + 1)}>Next</button>
    </nav>
  );
}
