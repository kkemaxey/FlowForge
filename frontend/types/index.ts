export type TaskStatus = "open" | "assigned" | "picked" | "complete";

export type WorkerStatus = "idle" | "busy" | "down" | "offline";

export type WorkerKind = "human" | "robot";

export interface Worker {
  worker_id: string;
  name: string;
  kind: WorkerKind;
  status: WorkerStatus;
  x: number;
  y: number;
  speed: number;
  is_active: boolean;
  version: number;
  created_at: string;
  updated_at: string;
}

export interface WorkerList {
  items: Worker[];
  count: number;
}

export type Role = "admin" | "supervisor";

export type CellType = "storage" | "aisle" | "station" | "blocked";

export interface WarehouseLocation {
  code: string;
  x: number;
  y: number;
}

export interface Warehouse {
  id: string;
  name: string;
  width: number; // 5 to 60 cells
  height: number; // 5 to 40 cells
  cell_size_m: number; // real-world size of one cell; 1.0 for MVP
  cells: CellType[];
  locations: WarehouseLocation[];
}
