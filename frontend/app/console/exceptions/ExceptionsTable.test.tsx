import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { ExceptionItem } from "../types";
import { ExceptionsTable } from "./ExceptionsTable";

const live = vi.hoisted(() => ({ value: {} as Record<string, unknown> }));
vi.mock("../ConsoleData", () => ({ useLiveData: () => live.value }));

const ID = (n: number) => `00000000-0000-7000-8000-${String(n).padStart(12, "0")}`;

function exception(n: number, overrides: Partial<ExceptionItem> = {}): ExceptionItem {
  return {
    exception_id: ID(100 + n),
    type: "jam",
    task_id: ID(200 + n),
    order_id: ID(300 + n),
    assignment_id: null,
    qty_found: null,
    from_location_id: ID(1),
    rerouted_to_location_id: null,
    task_status: "open",
    opened_at: "2026-12-01T12:00:00Z",
    resolved_at: null,
    ...overrides,
  };
}

const locations = [
  { location_id: ID(1), x: 1, y: 3, kind: "storage", zone: "A", aisle: "A1" },
  { location_id: ID(2), x: 4, y: 6, kind: "storage", zone: "B", aisle: "B2" },
];

function given(exceptions: ExceptionItem[] | null, extra: Record<string, unknown> = {}) {
  live.value = { exceptions, locations, loading: false, error: null, ...extra };
}

describe("ExceptionsTable", () => {
  beforeEach(() => given([]));

  it("shows open exceptions by default, with the bin and where the task went", () => {
    given([
      exception(1, { type: "stockout", qty_found: 0, rerouted_to_location_id: ID(2) }),
      exception(2, { resolved_at: "2026-12-01T12:01:00Z" }),
    ]);
    render(<ExceptionsTable />);

    expect(screen.getByText("Stockout")).toBeInTheDocument();
    expect(screen.getByText("A1 (1,3) → B2 (4,6)")).toBeInTheDocument();
    expect(screen.getByText("Rerouted")).toBeInTheDocument();
    expect(screen.queryByText("Jam")).not.toBeInTheDocument(); // resolved, so hidden under "open"
  });

  it("switches between open, resolved and all", async () => {
    given([exception(1), exception(2, { type: "worker_down", resolved_at: "2026-12-01T12:01:00Z" })]);
    render(<ExceptionsTable />);

    await userEvent.click(screen.getByRole("button", { name: "resolved (1)" }));
    expect(screen.getByText("Worker down")).toBeInTheDocument();
    expect(screen.queryByText("Jam")).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "all (2)" }));
    expect(screen.getByText("Jam")).toBeInTheDocument();
  });

  it("says when a task is stuck waiting for a supervisor", () => {
    given([exception(1, { task_status: "exception" })]);
    render(<ExceptionsTable />);

    expect(screen.getByText("Waiting for a supervisor")).toBeInTheDocument();
  });

  it("feed mode shows at most 5 open ones and links to the full page", () => {
    given(Array.from({ length: 7 }, (_, i) => exception(i)));
    render(<ExceptionsTable feed />);

    expect(screen.getAllByRole("row")).toHaveLength(1 + 5); // header + 5
    expect(screen.getByRole("link", { name: "All exceptions (7 open)" })).toHaveAttribute("href", "/exceptions");
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });

  it("says so when there are none", () => {
    render(<ExceptionsTable />);

    expect(screen.getByText("No open exceptions.")).toBeInTheDocument();
  });

  it("shows the poll's error before any data arrives", () => {
    given(null, { error: "Your sign-in has expired. Sign out and sign in again." });
    render(<ExceptionsTable />);

    expect(screen.getByText("Your sign-in has expired. Sign out and sign in again.")).toBeInTheDocument();
  });
});
