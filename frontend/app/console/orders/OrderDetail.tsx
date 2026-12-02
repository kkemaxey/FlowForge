"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import { Card } from "@/components/ui/Card";
import { apiFetch, ApiRequestError } from "@/lib/api-client";
import { USE_MOCKS } from "@/lib/config";
import { shortId } from "@/lib/shortId";

import { describeFailure, useLiveData } from "../ConsoleData";

interface OrderTask {
  task_id: string;
  qty: number;
  status: "open" | "assigned" | "picked" | "exception";
  location: { x: number; y: number; zone: string | null; aisle: string | null };
}

interface OrderDetailData {
  order_id: string;
  external_ref: string;
  status: "open" | "complete";
  priority: number;
  expedited: boolean;
  due_at: string | null;
  created_at: string;
  completed_at: string | null;
  lines: { order_line_id: string; sku_code: string; qty_ordered: number; tasks: OrderTask[] }[];
}

const when = (iso: string | null) => (iso ? new Date(iso).toLocaleString() : "—");
const bin = (l: OrderTask["location"]) => `${l.aisle ?? l.zone ?? "?"} (${l.x},${l.y})`;

export function OrderDetail({ orderId }: { orderId: string }) {
  const { refresh } = useLiveData();
  const [order, setOrder] = useState<OrderDetailData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [loadedAt, setLoadedAt] = useState(0); // when the order was fetched, for "late"

  useEffect(() => {
    if (USE_MOCKS) return;
    let cancelled = false;
    apiFetch<OrderDetailData>(`/api/v1/orders/${orderId}`)
      .then((loaded) => {
        if (cancelled) return;
        setOrder(loaded);
        setLoadedAt(Date.now());
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        const status = err instanceof ApiRequestError ? err.status : 0;
        setError(status === 404 || status === 422 ? "No order with this id." : describeFailure(err));
      });
    return () => {
      cancelled = true;
    };
  }, [orderId]);

  async function expedite() {
    setBusy(true);
    setMessage(null);
    try {
      const updated = await apiFetch<OrderDetailData>(`/api/v1/orders/${orderId}/expedite`, { method: "POST" });
      setOrder(updated);
      setLoadedAt(Date.now());
      setMessage(updated.status === "complete" ? "This order is already complete." : "Moved to the front of the queue.");
      await refresh();
    } catch (err) {
      const code = err instanceof ApiRequestError ? err.code : undefined;
      setMessage(code === "version_conflict" ? "The order changed at the same time. Try again." : "Expedite failed.");
    } finally {
      setBusy(false);
    }
  }

  if (USE_MOCKS) return <p className="text-sm text-zinc-500">Order details need the live API (NEXT_PUBLIC_USE_MOCKS=false).</p>;
  if (error) return <p className="text-sm text-red-600 dark:text-red-400">{error}</p>;
  if (!order) return <p className="text-sm text-zinc-500">Loading order…</p>;

  const late = order.status !== "complete" && order.due_at !== null && Date.parse(order.due_at) < loadedAt;

  return (
    <div className="flex flex-col gap-4 text-sm">
      <Card title={`Order ${order.external_ref}`}>
        <dl className="grid grid-cols-2 gap-x-4 gap-y-1 sm:grid-cols-4">
          <dt className="text-zinc-500">Status</dt>
          <dd>
            {order.status}
            {late && <span className="font-medium text-red-600 dark:text-red-400"> · late</span>}
            {order.expedited && <span className="font-medium text-blue-700 dark:text-blue-300"> · expedited</span>}
          </dd>
          <dt className="text-zinc-500">Priority</dt>
          <dd>{order.priority}</dd>
          <dt className="text-zinc-500">Created</dt>
          <dd>{when(order.created_at)}</dd>
          <dt className="text-zinc-500">Due</dt>
          <dd>{when(order.due_at)}</dd>
          <dt className="text-zinc-500">Completed</dt>
          <dd>{when(order.completed_at)}</dd>
          <dt className="text-zinc-500">Id</dt>
          <dd className="font-mono">{shortId(order.order_id)}</dd>
        </dl>
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={expedite}
            disabled={busy || order.status === "complete" || order.expedited}
            className="rounded-md border border-zinc-300 px-2 py-1 text-xs font-medium hover:bg-zinc-100 disabled:cursor-not-allowed disabled:opacity-50 dark:border-zinc-700 dark:hover:bg-zinc-800"
          >
            Expedite
          </button>
          {message && <span role="status">{message}</span>}
        </div>
      </Card>
      <Card title="Lines and pick tasks">
        <div className="overflow-x-auto">
          <table className="w-full min-w-md text-left text-xs">
            <thead>
              <tr className="border-b border-zinc-200 dark:border-zinc-800">
                <th className="py-1 pr-3 font-medium">SKU</th>
                <th className="py-1 pr-3 text-right font-medium">Qty</th>
                <th className="py-1 pr-3 font-medium">Task</th>
                <th className="py-1 pr-3 font-medium">Bin</th>
                <th className="py-1 font-medium">Status</th>
              </tr>
            </thead>
            <tbody>
              {order.lines.flatMap((line) =>
                line.tasks.map((task, i) => (
                  <tr key={task.task_id} className="border-b border-zinc-100 dark:border-zinc-900">
                    <td className="py-1 pr-3">{i === 0 ? `${line.sku_code} ×${line.qty_ordered}` : ""}</td>
                    <td className="py-1 pr-3 text-right tabular-nums">{task.qty}</td>
                    <td className="py-1 pr-3 font-mono">{shortId(task.task_id)}</td>
                    <td className="py-1 pr-3 font-mono">{bin(task.location)}</td>
                    <td className="py-1">{task.status}</td>
                  </tr>
                )),
              )}
            </tbody>
          </table>
        </div>
      </Card>
      <Link href="/console" className="self-start text-xs underline underline-offset-2">
        Back to the console
      </Link>
    </div>
  );
}
