import { USE_MOCKS } from "@/lib/config";
import { apiFetch } from "@/lib/api-client";
import type { TaskStatus } from "@/types";

import { mockMetrics, mockOrders, mockTasks, mockThroughput } from "./mockData";

export type OrderStatus = "new" | "in_progress" | "complete" | "late";

export type LiveTaskStatus = TaskStatus | "exception";

export type ExceptionType = "stockout" | "jam" | "worker_down" | "unknown";

export interface OrderLine {
  id: string;
  order_id: string;
  sku: string;
  quantity: number;
  location: string; // every bin the line is picked from, e.g. "A2 (4,2), B3 (7,6)" when it is split
}

export interface Order {
  id: string;
  status: OrderStatus;
  created_at: string;
  due_at: string | null;
  completed_at: string | null;
  lines: OrderLine[];
}

export interface Task {
  id: string;
  order_id: string;
  order_line_id: string;
  sku: string;
  quantity: number;
  location: string;
  status: LiveTaskStatus;
  worker_id: string | null;
  exception_type: ExceptionType | null;
  updated_at: string | null; // null with real data: the backend doesn't return it yet
}

export interface ActiveException {
  task_id: string;
  order_id: string;
  location: string;
  type: ExceptionType;
  raised_at: string;
}

export interface LiveMetrics {
  units_per_hour: number;
  tasks_per_hour: number;
  active_exception: ActiveException | null;
  as_of: string;
}

export interface ThroughputBucket {
  bucket_start: string;
  units: number;
  tasks: number;
}

export { USE_MOCKS };

type ApiTaskStatus = "open" | "assigned" | "picked" | "exception";

interface ApiLocation {
  location_id: string;
  x: number;
  y: number;
  zone: string | null;
  aisle: string | null;
}

export interface ApiTask {
  task_id: string;
  order_id: string;
  order_line_id: string;
  sku_code: string;
  qty: number;
  location: ApiLocation;
  status: ApiTaskStatus;
  created_at: string;
  current_assignment: { worker_id: string; assigned_at: string } | null;
}

export interface ApiOrder {
  order_id: string;
  status: "open" | "complete";
  due_at: string | null;
  created_at: string;
  completed_at: string | null;
  lines: {
    order_line_id: string;
    sku_code: string;
    qty_ordered: number;
    tasks: { task_id: string; status: ApiTaskStatus; location: ApiLocation }[];
  }[];
}

const locationLabel = (l: ApiLocation) => `${l.aisle ?? l.zone ?? "?"} (${l.x},${l.y})`;

const taskStatus = (s: ApiTaskStatus): LiveTaskStatus => (s === "picked" ? "complete" : s);

export function toTask(t: ApiTask): Task {
  return {
    id: t.task_id,
    order_id: t.order_id,
    order_line_id: t.order_line_id,
    sku: t.sku_code,
    quantity: t.qty,
    location: locationLabel(t.location),
    status: taskStatus(t.status),
    worker_id: t.current_assignment?.worker_id ?? null,
    exception_type: null, // the backend doesn't record the exception type yet
    updated_at: null, // the backend has updated_at but doesn't return it; assigned_at would be wrong after a pick
  };
}

export function toOrder(o: ApiOrder, now: number): Order {
  const tasks = o.lines.flatMap((line) => line.tasks);
  let status: OrderStatus;
  if (o.status === "complete") status = "complete";
  else if (o.due_at && Date.parse(o.due_at) < now) status = "late";
  else if (tasks.some((t) => t.status !== "open")) status = "in_progress";
  else status = "new";

  return {
    id: o.order_id,
    status,
    created_at: o.created_at,
    due_at: o.due_at,
    completed_at: o.completed_at,
    lines: o.lines.map((line) => ({
      id: line.order_line_id,
      order_id: o.order_id,
      sku: line.sku_code,
      quantity: line.qty_ordered,
      location: [...new Set(line.tasks.map((t) => locationLabel(t.location)))].join(", "),
    })),
  };
}

export const MAX_TASKS = 500; // the backend's limit cap, per status
export const MAX_ORDERS = 200;
export const TASK_STATUSES: ApiTaskStatus[] = ["open", "assigned", "picked", "exception"];

async function fetchTasks(): Promise<ApiTask[]> {
  const pages = await Promise.all(
    TASK_STATUSES.map((status) =>
      apiFetch<{ items: ApiTask[]; count: number }>(`/api/v1/tasks?status=${status}&limit=${MAX_TASKS}`),
    ),
  );
  return pages.flatMap((page) => page.items);
}

export async function getTasks(): Promise<Task[]> {
  return USE_MOCKS ? mockTasks() : (await fetchTasks()).map(toTask);
}

export async function getOrders(): Promise<Order[]> {
  if (USE_MOCKS) return mockOrders();
  const page = await apiFetch<{ items: ApiOrder[]; count: number }>(`/api/v1/orders?limit=${MAX_ORDERS}`);
  const now = Date.now();
  return page.items.map((o) => toOrder(o, now));
}

export function getMetrics(): Promise<LiveMetrics> {
  return USE_MOCKS ? mockMetrics() : apiFetch<LiveMetrics>("/api/v1/events/metrics");
}

export function getThroughput(minutes = 30): Promise<ThroughputBucket[]> {
  return USE_MOCKS
    ? mockThroughput(minutes)
    : apiFetch<ThroughputBucket[]>(`/api/v1/events/metrics/throughput?minutes=${minutes}`);
}
