import { Card } from "@/components/ui/Card";

import type { Worker, WorkerStatus } from "@/types";

import type { GridLocation, GridTask, LocationKind } from "../types";

const KIND_SYMBOL: Record<LocationKind, string> = { storage: "S", pick_station: "P", dock: "D", charger: "C" };

const KIND_CLASS: Record<LocationKind, string> = {
  storage: "bg-blue-50 dark:bg-blue-950",
  pick_station: "bg-green-100 dark:bg-green-950",
  dock: "bg-purple-100 dark:bg-purple-950",
  charger: "bg-orange-100 dark:bg-orange-950",
};

const STATUS_CLASS: Record<WorkerStatus, string> = {
  idle: "bg-emerald-600 text-white",
  busy: "bg-amber-500 text-black",
  down: "bg-zinc-500 text-white line-through",
  offline: "bg-zinc-200 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400",
};

const STATUS_SYMBOL: Record<WorkerStatus, string> = { idle: "i", busy: "b", down: "x", offline: "o" };

function key(x: number, y: number) {
  return `${x},${y}`;
}

function group<T>(items: T[], at: (item: T) => string) {
  const map = new Map<string, T[]>();
  for (const item of items) {
    const k = at(item);
    map.set(k, [...(map.get(k) ?? []), item]);
  }
  return map;
}

export interface GridMapProps {
  locations: GridLocation[];
  workers: Worker[];
  tasks: GridTask[];
  // The walkways have no location row, so the data alone can't show the outer rows and columns once
  // workers leave them. These keep the grid from shrinking as workers move.
  minWidth?: number;
  minHeight?: number;
  // Explicit width/height for fixed grid size (e.g., warehouse dimensions).
  // If set, overrides dynamic size calculation from data.
  width?: number;
  height?: number;
}

export function GridMap({ locations, workers, tasks, minWidth = 0, minHeight = 0, width: fixedWidth, height: fixedHeight }: GridMapProps) {
  // Size comes from explicit width/height (if provided) or from data.
  let width = fixedWidth ?? 0;
  let height = fixedHeight ?? 0;

  if (!fixedWidth || !fixedHeight) {
    // Calculate from data if not explicitly provided
    const all = [...locations, ...workers, ...tasks.map((t) => t.location)];
    width = fixedWidth ?? all.reduce((m, p) => Math.max(m, p.x + 1), locations.length > 0 ? minWidth : 0);
    height = fixedHeight ?? all.reduce((m, p) => Math.max(m, p.y + 1), locations.length > 0 ? minHeight : 0);
  }

  const locationAt = new Map(locations.map((l) => [key(l.x, l.y), l]));
  const workersAt = group(workers, (w) => key(w.x, w.y));
  const tasksAt = group(tasks, (t) => key(t.location.x, t.location.y));
  const workerById = new Map(workers.map((w) => [w.worker_id, w]));

  if (width === 0) {
    return <Card title="Grid map">No locations yet.</Card>;
  }

  return (
    <Card title="Grid map">
      <div className="overflow-x-auto">
        <table className="border-collapse text-center text-[11px]">
          <thead>
            <tr>
              <th className="p-1 text-zinc-500 dark:text-zinc-400" scope="col">
                <span className="sr-only">Y \ X</span>
              </th>
              {Array.from({ length: width }, (_, x) => (
                <th key={x} scope="col" className="p-1 font-medium text-zinc-500 dark:text-zinc-400">
                  {x}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {Array.from({ length: height }, (_, y) => (
              <tr key={y}>
                <th scope="row" className="p-1 pr-2 font-medium text-zinc-500 dark:text-zinc-400">
                  {y}
                </th>
                {Array.from({ length: width }, (_, x) => {
                  const k = key(x, y);
                  const location = locationAt.get(k);
                  const cellWorkers = workersAt.get(k) ?? [];
                  const cellTasks = tasksAt.get(k) ?? [];
                  const label = [
                    `(${x}, ${y})`,
                    location ? `${location.kind.replace("_", " ")}${location.aisle ? ` ${location.aisle}` : ""}` : "walkway",
                    ...cellWorkers.map((w) => `${w.kind} ${w.name} ${w.status}`),
                    ...cellTasks.map((t) => {
                      const assignee = t.current_assignment;
                      const name = assignee && (workerById.get(assignee.worker_id)?.name ?? `#${assignee.worker_id}`);
                      return `task ${t.task_id} ${t.status}${name ? ` → ${name}` : ""}`;
                    }),
                  ].join(", ");
                  // One chip per bin, so it fits the cell: an exception if there is one, plus a count.
                  const chipTask = cellTasks.find((t) => t.status === "exception") ?? cellTasks[0];
                  return (
                    <td
                      key={x}
                      title={label}
                      aria-label={label}
                      className={`relative h-12 w-12 border border-zinc-200 align-middle dark:border-zinc-800 ${
                        location ? KIND_CLASS[location.kind] : "bg-white dark:bg-zinc-950"
                      }`}
                    >
                      {location && (
                        <span className="absolute left-0.5 top-0 text-[9px] text-zinc-400 dark:text-zinc-500" aria-hidden>
                          {KIND_SYMBOL[location.kind]}
                        </span>
                      )}
                      {chipTask && (
                        <span
                          className={`absolute right-0.5 top-0 whitespace-nowrap rounded-sm px-0.5 text-[9px] font-bold ${
                            chipTask.status === "exception"
                              ? "bg-red-600 text-white ring-2 ring-red-300 dark:ring-red-800"
                              : `border border-sky-600 text-sky-700 dark:text-sky-300 ${
                                  chipTask.status === "open" ? "border-dashed" : ""
                                }`
                          }`}
                        >
                          {chipTask.status === "exception" ? "!" : "T"}
                          {chipTask.task_id}
                          {cellTasks.length > 1 && ` +${cellTasks.length - 1}`}
                        </span>
                      )}
                      <span className="flex flex-wrap justify-center gap-0.5">
                        {cellWorkers.map((w) => (
                          <span
                            key={w.worker_id}
                            className={`inline-flex h-5 min-w-5 items-center justify-center px-0.5 text-[10px] font-bold ${
                              w.kind === "robot" ? "rounded-sm" : "rounded-full"
                            } ${STATUS_CLASS[w.status]}`}
                          >
                            {w.kind === "robot" ? "R" : "H"}
                            {STATUS_SYMBOL[w.status]}
                          </span>
                        ))}
                      </span>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-zinc-600 dark:text-zinc-400">
        <li>H round = human, R square = robot</li>
        <li>i idle (green), b busy (amber), x down (grey), o offline</li>
        <li>S storage, P pick station</li>
        <li>T# task in this bin: solid = assigned, dashed = waiting, +n = more. Hover for details</li>
        <li>
          <span className="font-bold text-red-600">!#</span> exception task
        </li>
      </ul>
    </Card>
  );
}
