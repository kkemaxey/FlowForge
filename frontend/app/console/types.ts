export type LocationKind = "storage" | "pick_station" | "dock" | "charger";

export interface GridLocation {
  location_id: string;
  x: number;
  y: number;
  kind: LocationKind;
  zone: string | null;
  aisle: string | null;
}

export type GridTaskStatus = "open" | "assigned" | "picked" | "exception";

export interface GridTask {
  task_id: string;
  order_id: string;
  status: GridTaskStatus;
  priority: number;
  version: number;
  location: GridLocation;
  current_assignment: { assignment_id: string; worker_id: string } | null;
}

export type ExceptionKind = "stockout" | "jam" | "worker_down";

export interface ExceptionItem {
  exception_id: string;
  type: ExceptionKind;
  task_id: string;
  order_id: string;
  assignment_id: string | null;
  qty_found: number | null;
  from_location_id: string;
  rerouted_to_location_id: string | null;
  task_status: GridTaskStatus;
  opened_at: string;
  resolved_at: string | null;
}

export interface GeneratorStatus {
  running: boolean;
  run_id: string | null;
  order_rate: number | null;
  created: number;
  rejected: number;
  errors: number;
  out_of_stock: { sku_code: string; rejected_orders: number }[];
}
