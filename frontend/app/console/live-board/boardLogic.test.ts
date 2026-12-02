import { describe, expect, it } from "vitest";

import { collectExceptions, onTimeRate, workInProgress } from "./boardLogic";
import type { Order, Task } from "./data";

const order = (id: string, status: Order["status"], due: string | null, completed: string | null = null): Order => ({
  id,
  status,
  created_at: "2026-12-01T10:00:00Z",
  due_at: due,
  completed_at: completed,
  lines: [],
});

const task = (id: string, status: Task["status"], orderId = "o1"): Task => ({
  id,
  order_id: orderId,
  order_line_id: "l",
  sku: "SKU-0001",
  quantity: 1,
  location: "A1 (1,1)",
  status,
  worker_id: null,
  exception_type: null,
  updated_at: null,
});

describe("onTimeRate", () => {
  it("is null until an order completes", () => {
    expect(onTimeRate([order("o1", "new", "2026-12-01T12:00:00Z")])).toBeNull();
  });

  it("counts completed orders finished by their due time", () => {
    const orders = [
      order("o1", "complete", "2026-12-01T12:00:00Z", "2026-12-01T11:00:00Z"),
      order("o2", "complete", "2026-12-01T12:00:00Z", "2026-12-01T13:00:00Z"),
    ];
    expect(onTimeRate(orders)).toBe(50);
  });
});

describe("workInProgress", () => {
  it("counts orders in progress and tasks assigned", () => {
    const wip = workInProgress([order("o1", "in_progress", null), order("o2", "new", null)], [task("t1", "assigned"), task("t2", "open")]);
    expect(wip.ordersInProgress).toBe(1);
    expect(wip.tasksAssigned).toBe(1);
  });
});

describe("collectExceptions", () => {
  it("flags each task in exception once, adding the metrics' active exception if it's new", () => {
    const alerts = collectExceptions([task("t1", "exception")], {
      units_per_hour: 0,
      tasks_per_hour: 0,
      as_of: "x",
      active_exception: { task_id: "t2", order_id: "o2", location: "B1 (2,5)", type: "stockout", raised_at: "x" },
    });
    expect(alerts.map((a) => a.taskId)).toEqual(["t1", "t2"]);
  });
});
