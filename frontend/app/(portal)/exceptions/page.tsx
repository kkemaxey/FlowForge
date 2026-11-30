"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { PageHeader } from "@/components/portal/Wireframe";
import { Pagination, usePagination } from "@/components/ui/Pagination";
import { getTasks, USE_MOCKS } from "@/app/console/live-board/data";
import { apiFetch } from "@/lib/api-client";

interface OpenException {
  task_id: number;
  order_id: number;
  type: string;
}

async function getOpenExceptions(): Promise<OpenException[]> {
  if (USE_MOCKS) {
    return (await getTasks()).filter((task) => task.status === "exception").map((task) => ({
      task_id: task.id, order_id: task.order_id, type: task.exception_type ?? "exception",
    }));
  }
  const response = await apiFetch<{ items: OpenException[] }>("/api/v1/exceptions?open=true&limit=500");
  return response.items;
}

export default function ExceptionsPage() {
  const [items, setItems] = useState<OpenException[]>([]);
  const [state, setState] = useState<"loading" | "ready" | "error">("loading");
  const [revision, setRevision] = useState(0);
  const { rows, ...pagination } = usePagination(items);
  useEffect(() => {
    let active = true;
    getOpenExceptions().then((result) => {
      if (active) { setItems(result); setState("ready"); }
    }).catch(() => { if (active) setState("error"); });
    return () => { active = false; };
  }, [revision]);
  return (
    <div className="grid gap-4">
      <div className="flex items-center justify-between">
        <PageHeader title="Open exceptions" />
        <button className="rounded border px-3 py-2 text-sm disabled:opacity-50" disabled={state === "loading"}
          onClick={() => { setState("loading"); setRevision(revision + 1); }}>Refresh</button>
      </div>
      {state === "loading" && <p role="status">Loading exceptions…</p>}
      {state === "error" && <p role="alert">Could not refresh exceptions.</p>}
      {state === "ready" && !items.length && <p>No open exceptions.</p>}
      <ul className="divide-y divide-zinc-200">
        {rows.map((item) => (
          <li key={item.task_id} className="flex flex-wrap justify-between gap-2 py-3">
            <span className="capitalize">{item.type.replaceAll("_", " ")} · Task #{item.task_id}</span>
            <div className="flex flex-wrap items-center gap-3">
              <Link className="underline" href={`/dispatch?task=${item.task_id}`} aria-label={`Open task #${item.task_id} in Dispatch`}>
                Open in Dispatch
              </Link>
              <Link className="underline" href={`/orders/${item.order_id}`}>Order #{item.order_id}</Link>
            </div>
          </li>
        ))}
      </ul>
      <Pagination {...pagination} label="Exception pages" />
    </div>
  );
}
