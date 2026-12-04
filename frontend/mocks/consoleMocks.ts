import type { GridLocation, GridTask } from "@/app/console/types";
import type { Worker } from "@/types";

import { buildDemoWarehouse, DEMO_WORKERS } from "./demoWarehouse";
import { mockId } from "./mockId";

const warehouse = buildDemoWarehouse(1);
const MOCK_TIME = "2026-11-03T12:00:00.000Z";

export const MOCK_LOCATIONS: GridLocation[] = [
  ...warehouse.locations.map((l, i) => ({
    location_id: mockId(i + 1),
    x: l.x,
    y: l.y,
    kind: "storage" as const,
    zone: l.code[0],
    aisle: l.code.slice(0, 2),
  })),
  { location_id: mockId(100), x: 3, y: 0, kind: "pick_station", zone: null, aisle: null },
  { location_id: mockId(101), x: 6, y: 0, kind: "pick_station", zone: null, aisle: null },
];

export const MOCK_WORKERS: Worker[] = DEMO_WORKERS.map((w) => ({
  worker_id: mockId(w.id),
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

const loc = (id: number) => MOCK_LOCATIONS[id - 1];

export const MOCK_TASKS: GridTask[] = [
  { task_id: mockId(4), order_id: mockId(2), status: "exception", priority: 0, version: 3, location: loc(40), current_assignment: null },
  { task_id: mockId(1), order_id: mockId(1), status: "assigned", priority: 0, version: 2, location: loc(5), current_assignment: { assignment_id: mockId(1), worker_id: mockId(1) } },
  { task_id: mockId(2), order_id: mockId(1), status: "assigned", priority: 0, version: 2, location: loc(20), current_assignment: { assignment_id: mockId(2), worker_id: mockId(6) } },
  { task_id: mockId(3), order_id: mockId(2), status: "open", priority: 0, version: 1, location: loc(30), current_assignment: null },
];
