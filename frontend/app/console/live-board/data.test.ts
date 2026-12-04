import { describe, expect, it } from "vitest";

import { toOrder, toTask, type ApiOrder, type ApiTask } from "./data";

const location = { location_id: "l1", x: 4, y: 2, zone: "A", aisle: "A2" };
const NOW = Date.parse("2026-12-01T12:00:00Z");

function apiOrder(overrides: Partial<ApiOrder> = {}, taskStatuses: ApiTask["status"][] = ["open"]): ApiOrder {
  return {
    order_id: "o1",
    status: "open",
    due_at: "2026-12-01T13:00:00Z",
    created_at: "2026-12-01T11:00:00Z",
    completed_at: null,
    lines: [
      {
        order_line_id: "line1",
        sku_code: "SKU-0001",
        qty_ordered: 3,
        tasks: taskStatuses.map((status, i) => ({ task_id: `t${i}`, status, location })),
      },
    ],
    ...overrides,
  };
}

describe("toOrder", () => {
  it("is new while no task has started", () => {
    expect(toOrder(apiOrder(), NOW).status).toBe("new");
  });

  it("is in progress once any task has moved on", () => {
    expect(toOrder(apiOrder({}, ["open", "assigned"]), NOW).status).toBe("in_progress");
  });

  it("is late once past due and not complete", () => {
    expect(toOrder(apiOrder({ due_at: "2026-12-01T11:30:00Z" }, ["assigned"]), NOW).status).toBe("late");
  });

  it("is complete when the backend says so, even if it finished late", () => {
    expect(toOrder(apiOrder({ status: "complete", due_at: "2026-12-01T11:30:00Z" }), NOW).status).toBe("complete");
  });

  it("labels a line by aisle and cell", () => {
    expect(toOrder(apiOrder(), NOW).lines[0]).toMatchObject({ sku: "SKU-0001", quantity: 3, location: "A2 (4,2)" });
  });
});

describe("toTask", () => {
  const task: ApiTask = {
    task_id: "t1",
    order_id: "o1",
    order_line_id: "line1",
    sku_code: "SKU-0001",
    qty: 2,
    location,
    status: "picked",
    created_at: "2026-12-01T11:00:00Z",
    current_assignment: null,
  };

  it("calls the backend's final picked state complete", () => {
    expect(toTask(task).status).toBe("complete");
  });

  it("carries the assigned worker", () => {
    expect(toTask({ ...task, status: "assigned", current_assignment: { worker_id: "w1", assigned_at: "x" } }).worker_id).toBe("w1");
  });
});
