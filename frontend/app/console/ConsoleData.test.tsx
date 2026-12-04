import { act, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const api = vi.hoisted(() => ({ fetch: vi.fn() }));

vi.mock("@/lib/config", () => ({ USE_MOCKS: false }));
vi.mock("@/lib/api-client", async () => {
  class ApiRequestError extends Error {
    constructor(
      message: string,
      readonly status: number,
    ) {
      super(message);
    }
  }
  return { apiFetch: api.fetch, ApiRequestError };
});

import { ApiRequestError } from "@/lib/api-client";

import { ConsoleDataProvider, POLL_MS, useLiveData } from "./ConsoleData";

function backend(path: string) {
  if (path.startsWith("/api/v1/events/metrics/throughput")) return Promise.resolve([]);
  if (path.startsWith("/api/v1/events/metrics")) return Promise.resolve({ units_per_hour: 5, tasks_per_hour: 3, active_exception: null, as_of: "x" });
  if (path.startsWith("/api/v1/generator")) return Promise.resolve({ running: false, created: 0, rejected: 0, errors: 0, out_of_stock: [] });
  return Promise.resolve({ items: [] });
}

function Probe() {
  const { loading, error, board } = useLiveData();
  return <p>{loading ? "loading" : error ?? `units ${board?.metrics?.units_per_hour}`}</p>;
}

const polls = () => api.fetch.mock.calls.filter(([path]) => path === "/api/v1/workers?limit=500").length;

function setVisibility(state: "visible" | "hidden") {
  Object.defineProperty(document, "visibilityState", { configurable: true, get: () => state });
  document.dispatchEvent(new Event("visibilitychange"));
}

describe("ConsoleDataProvider (the shared poll)", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    api.fetch.mockReset();
    api.fetch.mockImplementation(backend);
    setVisibility("visible");
  });
  afterEach(() => vi.useRealTimers());

  it("polls once on mount and then every 5 seconds", async () => {
    render(
      <ConsoleDataProvider>
        <Probe />
      </ConsoleDataProvider>,
    );
    await act(async () => {});
    expect(polls()).toBe(1);
    expect(screen.getByText("units 5")).toBeInTheDocument();

    await act(async () => vi.advanceTimersByTime(POLL_MS));
    expect(polls()).toBe(2);
    expect(POLL_MS).toBe(5000);
  });

  it("one poll serves every panel: one request per endpoint, locations only the first time", async () => {
    render(
      <ConsoleDataProvider>
        <Probe />
        <Probe />
      </ConsoleDataProvider>,
    );
    await act(async () => {});
    await act(async () => vi.advanceTimersByTime(POLL_MS));

    const paths = api.fetch.mock.calls.map(([path]) => path as string);
    expect(paths.filter((p) => p === "/api/v1/locations")).toHaveLength(1);
    expect(paths.filter((p) => p.startsWith("/api/v1/orders"))).toHaveLength(2);
  });

  it("doesn't poll a hidden tab, and catches up when it's shown again", async () => {
    render(
      <ConsoleDataProvider>
        <Probe />
      </ConsoleDataProvider>,
    );
    await act(async () => {});
    setVisibility("hidden");
    await act(async () => vi.advanceTimersByTime(POLL_MS * 3));
    expect(polls()).toBe(1);

    await act(async () => setVisibility("visible"));
    expect(polls()).toBe(2);
  });

  it("explains a 401 as an expired sign-in", async () => {
    api.fetch.mockImplementation(() => Promise.reject(new ApiRequestError("nope", 401)));
    render(
      <ConsoleDataProvider>
        <Probe />
      </ConsoleDataProvider>,
    );
    await act(async () => {});

    expect(screen.getByText("Your sign-in has expired. Sign out and sign in again.")).toBeInTheDocument();
  });
});
