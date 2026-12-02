import { DEMO_STOCK, DEMO_WORKERS } from "@/mocks/demoWarehouse";

import type { ActiveException, LiveMetrics, Order, Task, ThroughputBucket } from "./data";
import { mockId } from "@/mocks/mockId";

const TICK_MS = 1500; // real time per simulation step
const MAX_CATCH_UP_TICKS = 20; // cap on steps after the tab was in the background
const THROUGHPUT_WINDOW_MS = 5 * 60_000; // throughput is measured over the last 5 minutes
const HISTORY_WINDOW_MS = 30 * 60_000; // completions kept for the metrics page chart
const EXCEPTION_TICKS = 4; // how long a stockout lasts before the task is reassigned
const MAX_ORDERS = 14; // older completed orders are dropped to keep the table short

const WORKER_IDS = DEMO_WORKERS.map((w) => mockId(w.id));
const skuCode = (id: number) => `SKU-${String(id).padStart(2, "0")}`;

interface SimState {
  orders: Order[];
  tasks: Task[];
  completions: { at: number; units: number }[];
  exceptionAge: Map<string, number>;
  lastTick: number;
  nextOrderId: number;
  nextLineId: number;
  nextTaskId: number;
}

let sim: SimState | null = null;

const iso = (ms: number) => new Date(ms).toISOString();
const pick = <T>(items: T[]) => items[Math.floor(Math.random() * items.length)];
const randInt = (min: number, max: number) => min + Math.floor(Math.random() * (max - min + 1));

function addOrder(s: SimState, now: number, dueInMs: number, createdAt = now) {
  const orderId = mockId(s.nextOrderId++);
  const order: Order = {
    id: orderId,
    status: "new",
    created_at: iso(createdAt),
    due_at: iso(createdAt + dueInMs),
    completed_at: null,
    lines: [],
  };
  for (let i = randInt(1, 4); i > 0; i--) {
    const bin = pick(DEMO_STOCK);
    const quantity = randInt(1, Math.min(5, bin.pairs));
    const line = { id: mockId(s.nextLineId++), order_id: orderId, sku: skuCode(bin.skuId), quantity, location: bin.code };
    order.lines.push(line);
    s.tasks.push({
      id: mockId(s.nextTaskId++),
      order_id: orderId,
      order_line_id: line.id,
      sku: line.sku,
      quantity: line.quantity,
      location: line.location,
      status: "open",
      worker_id: null,
      exception_type: null,
      updated_at: iso(createdAt),
    });
  }
  s.orders.push(order);
  return order;
}

function seed(now: number): SimState {
  const s: SimState = {
    orders: [],
    tasks: [],
    completions: [],
    exceptionAge: new Map(),
    lastTick: now,
    nextOrderId: 1001,
    nextLineId: 1,
    nextTaskId: 1,
  };

  const done = addOrder(s, now, 10 * 60_000, now - 4 * 60_000);
  addOrder(s, now, 60_000, now - 3 * 60_000);
  addOrder(s, now, 4 * 60_000, now - 2 * 60_000);
  addOrder(s, now, 3 * 60_000, now - 60_000);
  addOrder(s, now, 2 * 60_000, now - 20_000);

  for (const task of s.tasks) {
    if (task.order_id === done.id) {
      task.status = "complete";
      task.worker_id = pick(WORKER_IDS);
    }
  }
  done.status = "complete";
  done.completed_at = iso(now - 90_000);

  for (let at = now - 5_000; at > now - HISTORY_WINDOW_MS; ) {
    s.completions.push({ at, units: randInt(1, 5) });
    const minutesAgo = (now - at) / 60_000;
    at -= 60_000 / (11 + 5 * Math.sin(minutesAgo / 4));
  }

  for (let i = 0; i < 4; i++) tick(s, now);
  return s;
}

function tick(s: SimState, now: number) {
  const busy = new Set(s.tasks.filter((t) => t.worker_id !== null && t.status !== "complete" && t.status !== "open").map((t) => t.worker_id));

  for (const task of [...s.tasks]) {
    const prev = task.status;
    switch (task.status) {
      case "exception": {
        const age = (s.exceptionAge.get(task.id) ?? 0) + 1;
        if (age >= EXCEPTION_TICKS) {
          s.exceptionAge.delete(task.id);
          task.status = "open";
          task.worker_id = null;
          task.exception_type = null;
        } else {
          s.exceptionAge.set(task.id, age);
        }
        break;
      }
      case "picked":
        if (Math.random() < 0.5) {
          task.status = "complete";
          s.completions.push({ at: now, units: task.quantity });
        }
        break;
      case "assigned":
        if (s.exceptionAge.size === 0 && Math.random() < 0.04) {
          task.status = "exception";
          task.exception_type = "stockout";
          s.exceptionAge.set(task.id, 0);
        } else if (Math.random() < 0.5) {
          task.status = "picked";
        }
        break;
      case "open": {
        const worker = WORKER_IDS.find((id) => !busy.has(id));
        if (worker !== undefined && Math.random() < 0.7) {
          busy.add(worker);
          task.status = "assigned";
          task.worker_id = worker;
        }
        break;
      }
    }
    if (task.status !== prev) task.updated_at = iso(now);
  }

  const openOrders = s.orders.filter((o) => o.status !== "complete").length;
  if (openOrders < 3 || Math.random() < 0.2) {
    const dueInSeconds = Math.random() < 0.25 ? randInt(6, 12) : randInt(30, 120);
    addOrder(s, now, dueInSeconds * 1000);
  }

  updateOrderStatuses(s, now);

  while (s.orders.length > MAX_ORDERS) {
    const oldest = s.orders.find((o) => o.status === "complete");
    if (!oldest) break;
    s.orders = s.orders.filter((o) => o !== oldest);
    s.tasks = s.tasks.filter((t) => t.order_id !== oldest.id);
  }
  s.completions = s.completions.filter((c) => now - c.at <= HISTORY_WINDOW_MS);
}

function updateOrderStatuses(s: SimState, now: number) {
  for (const order of s.orders) {
    const tasks = s.tasks.filter((t) => t.order_id === order.id);
    if (tasks.every((t) => t.status === "complete")) {
      if (order.status !== "complete") {
        order.status = "complete";
        order.completed_at = iso(now);
      }
    } else if (order.due_at && Date.parse(order.due_at) < now) {
      order.status = "late";
    } else if (tasks.some((t) => t.status !== "open")) {
      order.status = "in_progress";
    } else {
      order.status = "new";
    }
  }
}

function advance(): SimState {
  const now = Date.now();
  if (!sim) sim = seed(now);
  const steps = Math.floor((now - sim.lastTick) / TICK_MS);
  for (let i = 0; i < Math.min(steps, MAX_CATCH_UP_TICKS); i++) {
    tick(sim, now);
  }
  if (steps > 0) sim.lastTick = now;
  return sim;
}

export async function mockOrders(): Promise<Order[]> {
  return structuredClone(advance().orders);
}

export async function mockTasks(): Promise<Task[]> {
  return structuredClone(advance().tasks);
}

export async function mockThroughput(minutes: number): Promise<ThroughputBucket[]> {
  const s = advance();
  const currentMinute = Math.floor(Date.now() / 60_000) * 60_000;
  const buckets: ThroughputBucket[] = [];
  for (let i = minutes - 1; i >= 0; i--) {
    const start = currentMinute - i * 60_000;
    const inBucket = s.completions.filter((c) => c.at >= start && c.at < start + 60_000);
    buckets.push({
      bucket_start: iso(start),
      units: inBucket.reduce((sum, c) => sum + c.units, 0),
      tasks: inBucket.length,
    });
  }
  return buckets;
}

export async function mockMetrics(): Promise<LiveMetrics> {
  const s = advance();
  const now = Date.now();
  const perHour = 3_600_000 / THROUGHPUT_WINDOW_MS;
  const recent = s.completions.filter((c) => now - c.at <= THROUGHPUT_WINDOW_MS);

  const exceptionTask = s.tasks.find((t) => t.status === "exception");
  const active_exception: ActiveException | null = exceptionTask
    ? {
        task_id: exceptionTask.id,
        order_id: exceptionTask.order_id,
        location: exceptionTask.location,
        type: exceptionTask.exception_type ?? "stockout",
        raised_at: exceptionTask.updated_at ?? iso(now),
      }
    : null;

  return {
    units_per_hour: Math.round(recent.reduce((sum, c) => sum + c.units, 0) * perHour),
    tasks_per_hour: Math.round(recent.length * perHour),
    active_exception,
    as_of: iso(now),
  };
}
