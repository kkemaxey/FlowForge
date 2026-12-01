/**
 * Skeleton loader placeholder component.
 * Used to show loading states while content is fetching.
 * Mobile-first: responsive sizing.
 */
export function SkeletonLoader({ count = 1, type = "line", className = "" }: { count?: number; type?: "line" | "card"; className?: string }) {
  if (type === "card") {
    return (
      <div className={`rounded-lg border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-950 sm:p-6 ${className}`}>
        <div className="mb-4 h-6 w-1/3 animate-pulse rounded-md bg-zinc-200 dark:bg-zinc-800" />
        <div className="space-y-3">
          {Array.from({ length: count }).map((_, i) => (
            <div key={i} className="h-4 animate-pulse rounded-md bg-zinc-200 dark:bg-zinc-800" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className={`space-y-2 ${className}`}>
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="h-4 animate-pulse rounded-md bg-zinc-200 dark:bg-zinc-800" />
      ))}
    </div>
  );
}
