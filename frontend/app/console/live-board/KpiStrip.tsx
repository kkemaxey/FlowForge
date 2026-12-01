import type { LiveMetrics, Order, Task } from "./data";
import { onTimeRate, workInProgress } from "./boardLogic";

/**
 * Key Performance Indicator strip - three headline numbers: throughput, WIP, and on-time %.
 * Mobile-first responsive: stacks on small screens, 3-column on desktop.
 */
export function KpiStrip({ metrics, orders, tasks }: { metrics: LiveMetrics | null; orders: Order[]; tasks: Task[] }) {
  const onTime = onTimeRate(orders);
  const wip = workInProgress(orders, tasks);

  return (
    <div className="grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
      <Tile
        label="Throughput"
        value={metrics ? metrics.units_per_hour.toLocaleString() : "—"}
        unit={metrics ? "units/hr" : undefined}
        accent="border-l-blue-600"
        detail={metrics ? `${metrics.tasks_per_hour.toLocaleString()} tasks/hr · last 5 min` : "Waiting on the metrics endpoint"}
      />
      <Tile
        label="WIP"
        value={wip.total.toLocaleString()}
        accent="border-l-orange-500"
        detail={`${wip.ordersInProgress} orders · ${wip.tasksAssigned} tasks`}
      />
      <Tile
        label="On-time"
        value={onTime === null ? "—" : String(onTime)}
        unit={onTime === null ? undefined : "%"}
        accent="border-l-emerald-500"
        detail="Completed on time"
      />
    </div>
  );
}

/**
 * A single metric box with a colored left edge for visual separation.
 * Responsive: scales text size for mobile readability.
 */
function Tile({
  label,
  value,
  unit,
  detail,
  accent,
}: {
  label: string;
  value: string;
  unit?: string;
  detail: string;
  accent: string;
}) {
  return (
    <div className={`rounded-md border border-l-4 border-zinc-200 bg-zinc-50 p-3 dark:border-zinc-800 dark:bg-zinc-900 sm:p-4 ${accent}`}>
      <p className="text-xs font-medium text-zinc-600 dark:text-zinc-400">{label}</p>
      <p className="mt-2 text-xl font-semibold tabular-nums text-zinc-900 dark:text-zinc-100 sm:text-2xl">
        {value}
        {unit && <span className="ml-1 text-xs font-normal text-zinc-500 sm:text-sm">{unit}</span>}
      </p>
      <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">{detail}</p>
    </div>
  );
}
