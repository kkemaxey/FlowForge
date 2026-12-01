import type { ReactNode } from "react";

interface CardProps {
  title: string;
  subtitle?: string;
  children?: ReactNode;
  className?: string;
}

/**
 * Reusable card component - responsive and mobile-friendly.
 * Mobile-first: single column, full width. Add columns with parent grid.
 */
export function Card({ title, subtitle, children, className = "" }: CardProps) {
  return (
    <section className={`rounded-lg border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-950 sm:p-6 ${className}`}>
      <header className="mb-4">
        <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-100 sm:text-lg">{title}</h2>
        {subtitle && <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400 sm:text-sm">{subtitle}</p>}
      </header>
      {children && <div className="min-w-0">{children}</div>}
    </section>
  );
}
