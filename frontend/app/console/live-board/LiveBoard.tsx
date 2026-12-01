"use client";

import { Pagination, usePagination } from "@/components/ui/Pagination";

import Link from "next/link";
import { useState } from "react";

import { Card } from "@/components/ui/Card";

import {
  USE_MOCKS,
  type ExceptionType,
  type LiveMetrics,
  type LiveTaskStatus,
  type Order,
  type OrderStatus,
  type Task,
} from "./data";
import { collectExceptions, countTasksByStatus, sortNewestFirst } from "./boardLogic";
import { KpiStrip } from "./KpiStrip";
import { useLiveBoard } from "./useLiveBoard";

// The live board panel on the supervisor console. It's a Client Component because polling needs browser
// state and timers.

// Badge colors per order status.
const ORDER_BADGE: Record<OrderStatus, string> = {
  new: "bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300",
  in_progress: "bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300",
  complete: "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300",
  late: "bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-300",
};

// The order and colors of the task-count boxes.
const TASK_STATUSES: { status: LiveTaskStatus; label: string; className: string }[] = [
  { status: "open", label: "Open", className: "text-zinc-700 dark:text-zinc-300" },
  { status: "assigned", label: "Assigned", className: "text-blue-700 dark:text-blue-400" },
  { status: "complete", label: "Complete", className: "text-emerald-700 dark:text-emerald-400" },
  { status: "exception", label: "Exception", className: "text-red-700 dark:text-red-400" },
];

const EXCEPTION_LABEL: Record<ExceptionType, string> = {
  stockout: "Stockout",
  jam: "Jam",
  worker_down: "Worker down",
  unknown: "Exception",
};

const formatTime = (value: string | Date | null) =>
  value === null ? "—" : new Date(value).toLocaleTimeString([], { hour: "numeric", minute: "2-digit", second: "2-digit" });

export function LiveBoard() {
  const { data, error, loading } = useLiveBoard(2000);

  return (
    <Card title="Live board">
      <div className="flex flex-col gap-4">
        <StatusLine updatedAt={data?.updatedAt} error={error} />
        {loading && <p className="text-sm text-zinc-500">Loading orders and tasks…</p>}
        {!data && error && <p className="text-sm text-red-600 dark:text-red-400">Couldn&apos;t load the live board.</p>}
        {data && (
          <>
            <ExceptionBanner tasks={data.tasks} metrics={data.metrics} />
            <KpiStrip metrics={data.metrics} orders={data.orders} tasks={data.tasks} />
            <TaskSummary counts={countTasksByStatus(data.tasks)} />
            <OrdersTable orders={data.orders} />
          </>
        )}
      </div>
    </Card>
  );
}

// Small header line: green/red dot, last update time, mock-data tag, and refresh errors.
function StatusLine({ updatedAt, error }: { updatedAt?: Date; error: Error | null }) {
  return (
    <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-500">
      <span className={`h-2 w-2 rounded-full ${error ? "bg-red-500" : "bg-emerald-500"}`} aria-hidden />
      <span>{updatedAt ? `Updated ${formatTime(updatedAt)}` : "Connecting…"}</span>
      {USE_MOCKS && (
        <span className="rounded bg-zinc-100 px-1.5 py-0.5 font-medium dark:bg-zinc-800">Mock data</span>
      )}
      {error && updatedAt && <span className="text-red-600 dark:text-red-400">Refresh failed: {error.message}</span>}
    </div>
  );
}

// Red alert listing every task in exception. The grid map (Aalan) handles showing it on the map;
// this only flags it on the live board.
function ExceptionBanner({ tasks, metrics }: { tasks: Task[]; metrics: LiveMetrics | null }) {
  const alerts = collectExceptions(tasks, metrics);
  if (alerts.length === 0) return null;

  return (
    <div
      role="alert"
      className="rounded-md border border-red-300 bg-red-50 p-3 text-sm text-red-800 dark:border-red-900 dark:bg-red-950/60 dark:text-red-200"
    >
      <p className="font-semibold">
        {alerts.length === 1 ? "Exception on the floor" : `${alerts.length} exceptions on the floor`}
      </p>
      <ul className="mt-1 space-y-0.5">
        {alerts.map((a) => (
          <li key={a.taskId}>
            {EXCEPTION_LABEL[a.type]} · Task #{a.taskId} (order #{a.orderId}) at <span className="font-mono">{a.location}</span>{" "}
            <Link className="underline" href={`/dispatch?task=${a.taskId}`} aria-label={`Open task #${a.taskId} in Dispatch`}>Open in Dispatch</Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

// Task count boxes - mobile-first responsive: 2 columns on mobile, 4 on desktop
function TaskSummary({ counts }: { counts: Record<LiveTaskStatus, number> }) {
  return (
    <div>
      <h3 className="mb-3 text-sm font-medium text-zinc-700 dark:text-zinc-300">Tasks by status</h3>
      <div className="grid min-w-0 grid-cols-2 gap-2 text-center sm:grid-cols-4">
        {TASK_STATUSES.map(({ status, label, className }) => (
          <div key={status} className="rounded-md bg-zinc-50 px-2 py-3 dark:bg-zinc-900 sm:px-1 sm:py-2">
            <p className={`text-lg font-semibold tabular-nums sm:text-xl ${className}`}>{counts[status] ?? 0}</p>
            <p className="mt-1 text-xs text-zinc-600 dark:text-zinc-400 sm:text-[11px]">{label}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

// Orders table - mobile-first responsive layout
export function OrdersTable({ orders }: { orders: Order[] }) {
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("all");
  const number = query.trim().replace(/^#/, "");
  const filtered = orders.filter((order) =>
    String(order.id).includes(number) && (status === "all" || order.status === status)
  );
  const { rows, ...pagination } = usePagination(sortNewestFirst(filtered));
  const input = "rounded-md border border-zinc-300 bg-white px-3 py-2 text-xs font-medium dark:border-zinc-700 dark:bg-zinc-900 sm:text-sm";

  return (
    <div className="min-w-0">
      <h3 className="mb-3 text-sm font-medium text-zinc-700 dark:text-zinc-300">Orders</h3>
      
      {/* Filter controls - stack on mobile, inline on desktop */}
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-end">
        <label className="grid gap-1 flex-1">
          <span className="text-xs font-medium text-zinc-700 dark:text-zinc-300">Search recent orders</span>
          <input
            type="search"
            className={input}
            placeholder="Order number"
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              pagination.setPage(1);
            }}
            aria-label="Search orders by number"
          />
        </label>
        <label className="grid gap-1 sm:flex-shrink-0">
          <span className="text-xs font-medium text-zinc-700 dark:text-zinc-300">Status</span>
          <select
            className={input}
            value={status}
            onChange={(event) => {
              setStatus(event.target.value);
              pagination.setPage(1);
            }}
            aria-label="Filter orders by status"
          >
            <option value="all">All statuses</option>
            <option value="new">New</option>
            <option value="in_progress">In progress</option>
            <option value="late">Late</option>
            <option value="complete">Complete</option>
          </select>
        </label>
        {(query || status !== "all") && (
          <button
            type="button"
            className="rounded-md border border-zinc-300 px-3 py-2 text-xs font-medium text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-900 sm:py-2"
            onClick={() => {
              setQuery("");
              setStatus("all");
              pagination.setPage(1);
            }}
          >
            Clear filters
          </button>
        )}
      </div>

      {/* Results */}
      {rows.length === 0 ? (
        <p role="status" className="text-sm text-zinc-500">
          {orders.length ? "No recent orders match your filters." : "No orders yet."}
        </p>
      ) : (
        <div className="overflow-x-auto rounded-md border border-zinc-200 dark:border-zinc-800">
          <table className="w-full text-left text-xs sm:text-sm">
            <thead className="sticky top-0 bg-zinc-50 text-zinc-500 dark:bg-zinc-900 dark:text-zinc-400">
              <tr>
                <th className="px-2 py-2 font-medium sm:px-3">Order</th>
                <th className="px-2 py-2 font-medium sm:px-3">Status</th>
                <th className="hidden px-3 py-2 text-right font-medium md:table-cell">Lines</th>
                <th className="hidden px-3 py-2 font-medium lg:table-cell">Created</th>
                <th className="px-2 py-2 font-medium sm:px-3">Due</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
              {rows.map((order) => {
                const late = order.status === "late";
                return (
                  <tr key={order.id} className={late ? "bg-red-50 dark:bg-red-950/40" : undefined}>
                    <td className="px-2 py-2 font-mono text-zinc-900 dark:text-zinc-100 sm:px-3">
                      <Link href={`/orders/${order.id}`} className="underline underline-offset-2">
                        #{order.id}
                      </Link>
                    </td>
                    <td className="px-2 py-2 sm:px-3">
                      <span className={`inline-block rounded-full px-2 py-0.5 text-xs font-medium ${ORDER_BADGE[order.status]}`}>
                        {order.status.replace("_", " ")}
                      </span>
                    </td>
                    <td className="hidden px-3 py-2 text-right tabular-nums md:table-cell">{order.lines.length}</td>
                    <td className="hidden px-3 py-2 tabular-nums text-zinc-600 dark:text-zinc-400 lg:table-cell text-xs">
                      {formatTime(order.created_at)}
                    </td>
                    <td
                      className={`px-2 py-2 tabular-nums sm:px-3 ${
                        late
                          ? "font-medium text-red-700 dark:text-red-400"
                          : "text-zinc-600 dark:text-zinc-400"
                      }`}
                    >
                      <span className="text-xs">{formatTime(order.due_at)}</span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      <Pagination {...pagination} label="Order pages" />
    </div>
  );
}
