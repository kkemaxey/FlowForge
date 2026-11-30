"use client";

import { useEffect, useState } from "react";
import { getOrder, type Order } from "@/app/console/live-board/data";
import { ApiRequestError } from "@/lib/api-client";
import { Card } from "@/components/ui/Card";
import { Pagination, usePagination } from "@/components/ui/Pagination";

export function OrderDetails({ id }: { id: string }) {
  const [order, setOrder] = useState<Order | null>(null);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const { rows, ...pagination } = usePagination(order?.lines ?? []);
  useEffect(() => {
    let active = true;
    getOrder(id).then((result) => {
      if (!active) return;
      if (result) setOrder(result);
      else setError("Order not found.");
    }).catch((err) => {
      if (active) setError(err instanceof ApiRequestError && err.status === 404 ? "Order not found." : "Could not load this order.");
    });
    return () => { active = false; };
  }, [id, attempt]);

  if (error) return <div role="alert">{error} <button className="underline" onClick={() => { setError(""); setAttempt(attempt + 1); }}>Retry</button></div>;
  if (!order) return <p role="status">Loading order…</p>;
  return (
    <Card title="Order lines">
      <p className="mb-4 text-sm">Status: {order.status.replace("_", " ")} · Due: {order.due_at ? new Date(order.due_at).toLocaleString() : "No deadline"}</p>
      {rows.length ? (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead><tr><th scope="col">SKU</th><th scope="col">Quantity</th><th scope="col">Pick locations</th></tr></thead>
            <tbody>{rows.map((line) => (
              <tr key={line.id} className="border-t border-zinc-200">
                <td className="py-2">{line.sku}</td><td>{line.quantity}</td><td>{line.location || "Unassigned"}</td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      ) : <p>This order has no lines.</p>}
      <Pagination {...pagination} label="Order line pages" />
    </Card>
  );
}
