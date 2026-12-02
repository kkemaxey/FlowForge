import type { ExceptionType, LiveMetrics, LiveTaskStatus, Order, Task, ThroughputBucket } from "./data";

export interface ExceptionAlert {
  taskId: string;
  orderId: string;
  location: string;
  type: ExceptionType;
}

export function collectExceptions(tasks: Task[], metrics: LiveMetrics | null): ExceptionAlert[] {
  const alerts = new Map<string, ExceptionAlert>();
  for (const task of tasks) {
    if (task.status === "exception") {
      alerts.set(task.id, {
        taskId: task.id,
        orderId: task.order_id,
        location: task.location,
        type: task.exception_type ?? "unknown",
      });
    }
  }
  const active = metrics?.active_exception;
  if (active && !alerts.has(active.task_id)) {
    alerts.set(active.task_id, {
      taskId: active.task_id,
      orderId: active.order_id,
      location: active.location,
      type: active.type,
    });
  }
  return [...alerts.values()];
}

export function countTasksByStatus(tasks: Task[]): Record<LiveTaskStatus, number> {
  const counts: Record<LiveTaskStatus, number> = { open: 0, assigned: 0, picked: 0, complete: 0, exception: 0 };
  for (const task of tasks) counts[task.status === "picked" ? "complete" : task.status]++;
  return counts;
}

export interface Wip {
  total: number;
  ordersInProgress: number;
  tasksAssigned: number;
}

export function workInProgress(orders: Order[], tasks: Task[]): Wip {
  const ordersInProgress = orders.filter((o) => o.status === "in_progress" || o.status === "late").length;
  const tasksAssigned = tasks.filter((t) => t.status === "assigned").length;
  return { total: ordersInProgress + tasksAssigned, ordersInProgress, tasksAssigned };
}

export function sortNewestFirst(orders: Order[]): Order[] {
  return [...orders].sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at));
}

export function onTimeRate(orders: Order[]): number | null {
  const completed = orders.filter((o) => o.status === "complete" && o.completed_at !== null);
  if (completed.length === 0) return null;
  const onTime = completed.filter((o) => o.due_at === null || Date.parse(o.completed_at!) <= Date.parse(o.due_at)).length;
  return Math.round((onTime / completed.length) * 100);
}

export interface ThroughputSummary {
  totalUnits: number;
  unitsPerHour: number;
  peak: ThroughputBucket | null;
}

export function summarizeThroughput(buckets: ThroughputBucket[]): ThroughputSummary {
  const totalUnits = buckets.reduce((sum, b) => sum + b.units, 0);
  const unitsPerHour = buckets.length === 0 ? 0 : Math.round((totalUnits / buckets.length) * 60);
  const peak = buckets.reduce<ThroughputBucket | null>((best, b) => (best === null || b.units > best.units ? b : best), null);
  return { totalUnits, unitsPerHour, peak };
}
