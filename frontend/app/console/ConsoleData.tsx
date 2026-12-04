"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";

import { apiFetch, ApiRequestError } from "@/lib/api-client";
import { USE_MOCKS } from "@/lib/config";
import { MOCK_LOCATIONS, MOCK_TASKS, MOCK_WORKERS } from "@/mocks/consoleMocks";
import type { Worker, WorkerList } from "@/types";

import {
  MAX_ORDERS,
  MAX_TASKS,
  TASK_STATUSES,
  toOrder,
  toTask,
  type ApiOrder,
  type ApiTask,
  type LiveMetrics,
  type Order,
  type Task,
  type ThroughputBucket,
} from "./live-board/data";
import { mockMetrics, mockOrders, mockTasks, mockThroughput } from "./live-board/mockData";
import type { ExceptionItem, GeneratorStatus, GridLocation, GridTask } from "./types";

export { USE_MOCKS };

export const POLL_MS = 5000;
export const THROUGHPUT_MINUTES = 30;
const EXCEPTION_LIMIT = 100;

type FullTask = GridTask & ApiTask;

export interface BoardData {
  orders: Order[];
  tasks: Task[];
  metrics: LiveMetrics | null; // null if only the metrics call failed
  updatedAt: Date;
}

export interface LiveData {
  locations: GridLocation[];
  workers: Worker[];
  tasks: GridTask[]; // unfinished tasks, for the grid map and the controls
  board: BoardData | null; // orders, all tasks and KPIs, for the live board
  throughput: ThroughputBucket[] | null;
  generator: GeneratorStatus | null;
  exceptions: ExceptionItem[] | null; // newest first, open and resolved
  loading: boolean; // true until the first poll answers
  error: string | null; // the last poll failed; the last good data stays on screen
  refresh: () => Promise<void>; // poll now, e.g. right after a reassign
}

const LiveDataContext = createContext<LiveData | null>(null);

export function useLiveData(): LiveData {
  const data = useContext(LiveDataContext);
  if (!data) throw new Error("useLiveData must be used inside ConsoleDataProvider");
  return data;
}

export const useConsoleData = useLiveData;

export function describeFailure(err: unknown): string {
  if (err instanceof ApiRequestError && err.status === 401) return "Your sign-in has expired. Sign out and sign in again.";
  if (err instanceof ApiRequestError && err.status === 403) return "This account no longer has access to FlowForge.";
  return "Could not reach the backend. Showing the last good data.";
}

async function fetchTasks(): Promise<FullTask[]> {
  const pages = await Promise.all(
    TASK_STATUSES.map((status) => apiFetch<{ items: FullTask[] }>(`/api/v1/tasks?status=${status}&limit=${MAX_TASKS}`)),
  );
  return pages.flatMap((page) => page.items);
}

interface Snapshot {
  core: { workers: Worker[]; tasks: GridTask[]; orders: Order[]; boardTasks: Task[]; locations: GridLocation[] | null };
  metrics: LiveMetrics | null;
  throughput: ThroughputBucket[] | null;
  generator: GeneratorStatus | null;
  exceptions: ExceptionItem[] | null;
}

async function fetchSnapshot(needLocations: boolean): Promise<Snapshot> {
  if (USE_MOCKS) {
    const [orders, boardTasks, metrics, throughput] = await Promise.all([
      mockOrders(),
      mockTasks(),
      mockMetrics(),
      mockThroughput(THROUGHPUT_MINUTES),
    ]);
    return {
      core: { workers: MOCK_WORKERS, tasks: MOCK_TASKS, orders, boardTasks, locations: MOCK_LOCATIONS },
      metrics,
      throughput,
      generator: null,
      exceptions: [],
    };
  }

  const core = Promise.all([
    apiFetch<WorkerList>("/api/v1/workers?limit=500"),
    fetchTasks(),
    apiFetch<{ items: ApiOrder[] }>(`/api/v1/orders?limit=${MAX_ORDERS}`),
    needLocations ? apiFetch<{ items: GridLocation[] }>("/api/v1/locations") : null,
  ]);
  const [coreResult, metrics, throughput, generator, exceptions] = await Promise.allSettled([
    core,
    apiFetch<LiveMetrics>("/api/v1/events/metrics"),
    apiFetch<ThroughputBucket[]>(`/api/v1/events/metrics/throughput?minutes=${THROUGHPUT_MINUTES}`),
    apiFetch<GeneratorStatus>("/api/v1/generator"),
    apiFetch<{ items: ExceptionItem[] }>(`/api/v1/exceptions?limit=${EXCEPTION_LIMIT}`),
  ]);
  if (coreResult.status === "rejected") throw coreResult.reason;

  const [workerList, tasks, orderList, locationList] = coreResult.value;
  const now = Date.now();
  const value = <T,>(r: PromiseSettledResult<T>) => (r.status === "fulfilled" ? r.value : null);
  return {
    core: {
      workers: workerList.items,
      tasks: tasks.filter((t) => t.status !== "picked"),
      orders: orderList.items.map((o) => toOrder(o, now)),
      boardTasks: tasks.map(toTask),
      locations: locationList?.items ?? null,
    },
    metrics: value(metrics),
    throughput: value(throughput),
    generator: value(generator),
    exceptions: value(exceptions)?.items ?? null,
  };
}

export function ConsoleDataProvider({ children }: { children: ReactNode }) {
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null);
  const [locations, setLocations] = useState<GridLocation[]>([]);
  const [updatedAt, setUpdatedAt] = useState<Date | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [answered, setAnswered] = useState(false);
  const latestRequest = useRef(0); // only the newest request may update state
  const locationsLoaded = useRef(false); // the warehouse layout doesn't change, so it loads once

  const refresh = useCallback(async () => {
    const request = ++latestRequest.current;
    try {
      const next = await fetchSnapshot(!locationsLoaded.current);
      if (next.core.locations) {
        locationsLoaded.current = true;
        setLocations(next.core.locations);
      }
      if (request !== latestRequest.current) return;
      setSnapshot(next);
      setUpdatedAt(new Date());
      setError(null);
    } catch (err) {
      if (request === latestRequest.current) setError(describeFailure(err));
    } finally {
      if (request === latestRequest.current) setAnswered(true);
    }
  }, []);

  useEffect(() => {
    let inFlight = false;
    async function poll() {
      if (inFlight || document.visibilityState === "hidden") return;
      inFlight = true;
      try {
        await refresh();
      } finally {
        inFlight = false;
      }
    }
    const onVisible = () => {
      if (document.visibilityState === "visible") void poll();
    };
    void poll();
    const id = setInterval(poll, POLL_MS);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", onVisible);
      latestRequest.current += 1; // ignore responses that arrive after unmount
    };
  }, [refresh]);

  const value = useMemo<LiveData>(
    () => ({
      locations,
      workers: snapshot?.core.workers ?? [],
      tasks: snapshot?.core.tasks ?? [],
      board:
        snapshot && updatedAt
          ? { orders: snapshot.core.orders, tasks: snapshot.core.boardTasks, metrics: snapshot.metrics, updatedAt }
          : null,
      throughput: snapshot?.throughput ?? null,
      generator: snapshot?.generator ?? null,
      exceptions: snapshot?.exceptions ?? null,
      loading: !answered,
      error,
      refresh,
    }),
    [locations, snapshot, updatedAt, answered, error, refresh],
  );
  return <LiveDataContext.Provider value={value}>{children}</LiveDataContext.Provider>;
}
