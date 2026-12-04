"use client";

import Link from "next/link";
import { useState } from "react";

import { shortId } from "@/lib/shortId";

import { useLiveData } from "../ConsoleData";
import type { ExceptionItem, ExceptionKind, GridLocation } from "../types";

const KIND_LABEL: Record<ExceptionKind, string> = { stockout: "Stockout", jam: "Jam", worker_down: "Worker down" };

type Filter = "open" | "resolved" | "all";

const time = (iso: string) => new Date(iso).toLocaleTimeString([], { hour: "numeric", minute: "2-digit", second: "2-digit" });

export function locationLabel(id: string | null, byId: Map<string, GridLocation>): string {
  if (!id) return "—";
  const location = byId.get(id);
  return location ? `${location.aisle ?? location.zone ?? "?"} (${location.x},${location.y})` : `#${shortId(id)}`;
}

export function outcome(e: ExceptionItem): string {
  if (e.rerouted_to_location_id) return "Rerouted";
  if (e.task_status === "exception") return "Waiting for a supervisor";
  if (e.type === "worker_down") return "Back in the queue";
  return e.resolved_at ? "Resolved" : "Open";
}

export function ExceptionsTable({ feed = false }: { feed?: boolean }) {
  const { exceptions, locations, loading, error } = useLiveData();
  const [filter, setFilter] = useState<Filter>("open");
  const byId = new Map(locations.map((l) => [l.location_id, l]));

  if (!exceptions) {
    return <p className="text-sm text-zinc-500">{loading ? "Loading exceptions…" : error ?? "Couldn't load exceptions."}</p>;
  }

  const open = exceptions.filter((e) => !e.resolved_at);
  const shownFilter: Filter = feed ? "open" : filter;
  const rows =
    shownFilter === "open" ? open : shownFilter === "resolved" ? exceptions.filter((e) => e.resolved_at) : exceptions;
  const visible = feed ? rows.slice(0, 5) : rows;

  return (
    <div className="flex flex-col gap-2 text-sm">
      {!feed && (
        <div role="group" aria-label="Show" className="flex gap-1">
          {(["open", "resolved", "all"] as const).map((f) => (
            <button
              key={f}
              type="button"
              aria-pressed={filter === f}
              onClick={() => setFilter(f)}
              className={`rounded-md border px-2 py-1 text-xs capitalize ${
                filter === f
                  ? "border-blue-600 bg-blue-50 font-medium text-blue-700 dark:bg-blue-950 dark:text-blue-300"
                  : "border-zinc-300 dark:border-zinc-700"
              }`}
            >
              {f} ({f === "open" ? open.length : f === "resolved" ? exceptions.length - open.length : exceptions.length})
            </button>
          ))}
        </div>
      )}
      {visible.length === 0 ? (
        <p className="text-zinc-500">{shownFilter === "open" ? "No open exceptions." : "No exceptions yet."}</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-lg text-left text-xs">
            <thead>
              <tr className="border-b border-zinc-200 dark:border-zinc-800">
                <th className="py-1 pr-3 font-medium">Type</th>
                <th className="py-1 pr-3 font-medium">Task</th>
                <th className="py-1 pr-3 font-medium">Order</th>
                <th className="py-1 pr-3 font-medium">Bin</th>
                <th className="py-1 pr-3 font-medium">Outcome</th>
                <th className="py-1 font-medium">Raised</th>
              </tr>
            </thead>
            <tbody>
              {visible.map((e) => (
                <tr key={e.exception_id} className="border-b border-zinc-100 dark:border-zinc-900">
                  <td className="py-1 pr-3 font-medium">
                    {KIND_LABEL[e.type]}
                    {e.type === "stockout" && e.qty_found !== null && (
                      <span className="font-normal text-zinc-500"> · {e.qty_found} found</span>
                    )}
                  </td>
                  <td className="py-1 pr-3 font-mono">{shortId(e.task_id)}</td>
                  <td className="py-1 pr-3">
                    <Link href={`/orders/${e.order_id}`} className="font-mono underline underline-offset-2">
                      {shortId(e.order_id)}
                    </Link>
                  </td>
                  <td className="py-1 pr-3 font-mono">
                    {locationLabel(e.from_location_id, byId)}
                    {e.rerouted_to_location_id && ` → ${locationLabel(e.rerouted_to_location_id, byId)}`}
                  </td>
                  <td className="py-1 pr-3">{outcome(e)}</td>
                  <td className="py-1 tabular-nums">{time(e.opened_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {feed && (
        <Link href="/exceptions" className="self-start text-xs underline underline-offset-2">
          All exceptions{open.length > visible.length ? ` (${open.length} open)` : ""}
        </Link>
      )}
    </div>
  );
}
