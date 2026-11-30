import type { GridLocation, GridTask } from "@/app/console/types";
import { mockTasks } from "@/app/console/live-board/mockData";
import type { Worker } from "@/types";

import { buildDemoWarehouse, DEMO_WORKERS } from "./demoWarehouse";

// Mocks for the grid map and controls, shaped like GET /locations, /workers and /tasks.

const warehouse = buildDemoWarehouse(1);
const MOCK_TIME = "2026-11-03T12:00:00.000Z";

export const MOCK_LOCATIONS: GridLocation[] = [
  ...warehouse.locations.map((l, i) => ({
    location_id: i + 1,
    x: l.x,
    y: l.y,
    kind: "storage" as const,
    zone: l.code[0],
    aisle: l.code.slice(0, 2),
  })),
  { location_id: 100, x: 3, y: 0, kind: "pick_station", zone: null, aisle: null },
  { location_id: 101, x: 6, y: 0, kind: "pick_station", zone: null, aisle: null },
];

export const MOCK_WORKERS: Worker[] = DEMO_WORKERS.map((w) => ({
  worker_id: w.id,
  name: w.name,
  kind: w.kind,
  x: w.x,
  y: w.y,
  status: w.id === 1 || w.id === 6 ? "busy" : w.id === 5 ? "down" : "idle",
  speed: 1,
  is_active: true,
  version: 0,
  created_at: MOCK_TIME,
  updated_at: MOCK_TIME,
}));

const locationByCode = new Map(warehouse.locations.map((location, index) => [location.code, MOCK_LOCATIONS[index]]));

// The board, exceptions, map and dispatch all refer to the same simulated task IDs.
export async function getMockDispatchData() {
  const simulation = await mockTasks();
  const tasks: GridTask[] = [];
  for (const task of simulation) {
    if (task.status === "complete" || task.status === "picked") continue;
    const location = locationByCode.get(task.location);
    if (!location) continue;
    tasks.push({
      task_id: task.id, order_id: task.order_id, status: task.status, location,
      priority: 0, version: 0,
      current_assignment: task.worker_id === null ? null : { assignment_id: task.id, worker_id: task.worker_id },
    });
  }
  const busy = new Set(simulation.filter((task) => task.status !== "complete").map((task) => task.worker_id));
  const workers: Worker[] = MOCK_WORKERS.map((worker) => ({
    ...worker, status: busy.has(worker.worker_id) ? "busy" : "idle",
  }));
  return { tasks, workers };
}
