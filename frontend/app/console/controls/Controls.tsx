"use client";

import { useCallback, useEffect, useState } from "react";

import { Card } from "@/components/ui/Card";
import { apiFetch, ApiRequestError } from "@/lib/api-client";

import { useConsoleData, USE_MOCKS } from "../ConsoleData";

import { reassignMockTask } from "../live-board/mockData";

const GENERATOR_POLL_MS = 5000;

interface GeneratorStatus {
  running: boolean;
  created: number;
  rejected: number;
}

function errorCode(err: unknown): string | undefined {
  return err instanceof ApiRequestError ? err.code : undefined;
}

const btn =
  "rounded-md border border-zinc-300 px-2 py-1 text-xs font-medium hover:bg-zinc-100 disabled:cursor-not-allowed disabled:opacity-50 dark:border-zinc-700 dark:hover:bg-zinc-800";
const field =
  "rounded-md border border-zinc-300 bg-white px-2 py-1 text-sm dark:border-zinc-700 dark:bg-zinc-900";

export function Controls({ initialTaskId = "" }: { initialTaskId?: string }) {
  const { tasks, workers, loading, error, refresh } = useConsoleData();
  const [taskId, setTaskId] = useState(initialTaskId);
  const [workerId, setWorkerId] = useState("");
  const [reason, setReason] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [completeOrders, setCompleteOrders] = useState<Set<number>>(new Set());
  const [expediteId, setExpediteId] = useState("");
  const [expediting, setExpediting] = useState(false);
  const [orderMessage, setOrderMessage] = useState<string | null>(null);
  const [generator, setGenerator] = useState<GeneratorStatus | null>(null);
  const [generatorMessage, setGeneratorMessage] = useState<string | null>(null);

  const refreshGenerator = useCallback(async () => {
    if (USE_MOCKS) return;
    setGenerator(await apiFetch<GeneratorStatus>("/api/v1/generator"));
  }, []);

  // The generator's counts change on their own, so poll them while the panel is open.
  useEffect(() => {
    if (USE_MOCKS) return;
    let cancelled = false;
    async function load() {
      if (document.hidden) return;
      try {
        const status = await apiFetch<GeneratorStatus>("/api/v1/generator");
        if (!cancelled) setGenerator(status);
      } catch {
        // The console's own error message already says the backend is unreachable.
      }
    }
    void load();
    const id = setInterval(load, GENERATOR_POLL_MS);
    return () => {
      cancelled = true;
      clearInterval(id);
    };
  }, []);

  const reassignable = tasks.filter((t) => t.status !== "picked");
  const idleWorkers = workers.filter((w) => w.status === "idle" && w.is_active);
  const orderIds = [...new Set(tasks.map((t) => t.order_id))].sort((a, b) => a - b);
  const worker = idleWorkers.find((w) => String(w.worker_id) === workerId);
  const selected = reassignable.find((t) => String(t.task_id) === taskId);

  async function reassign() {
    if (!selected || !worker || error || busy) return;
    setBusy(true);
    setMessage(null);
    try {
      if (USE_MOCKS) {
        if (!reassignMockTask(selected.task_id, worker.worker_id)) {
          setMessage("The task or worker changed. Check the current selection and try again.");
          await refresh();
          return;
        }
      } else {
        await apiFetch(`/api/v1/tasks/${selected.task_id}/reassign`, {
          method: "POST",
          body: JSON.stringify({
            worker_id: Number(workerId),
            expected_version: selected.version,
            ...(reason.trim() && { reason: reason.trim() }),
          }),
        });
      }
      setMessage(`Task ${selected.task_id} reassigned to ${worker.name}.`);
      setReason("");
      setWorkerId("");
      await refresh();
    } catch (err) {
      const code = errorCode(err);
      if (code === "version_conflict") setMessage("This task changed while you were looking at it. Refreshed; try again.");
      else if (code === "worker_unavailable") setMessage("That worker isn't idle anymore. Pick another worker.");
      else if (code === "invalid_transition") setMessage("This task has already been picked. Refreshed.");
      else if (code === "assignment_conflict") setMessage("Another change happened at the same time. Refreshed; try again.");
      else setMessage("Reassign failed.");
      if (code) await refresh();
    } finally {
      setBusy(false);
    }
  }

  async function expedite(orderId: number) {
    setExpediting(true);
    setOrderMessage(null);
    try {
      if (USE_MOCKS) {
        setOrderMessage(`Mock: order ${orderId} moved to front of queue.`);
        return;
      }
      await apiFetch(`/api/v1/orders/${orderId}/expedite`, { method: "POST" });
      setOrderMessage(`Order ${orderId} moved to front of queue.`);
      await refresh();
    } catch (err) {
      const code = errorCode(err);
      if (code === "order_complete") {
        setCompleteOrders((prev) => new Set(prev).add(orderId));
        setOrderMessage(`Order ${orderId} is already complete.`);
      } else if (code === "version_conflict") {
        setOrderMessage(`Order ${orderId} changed at the same time. Try again.`);
      } else {
        setOrderMessage("Expedite failed.");
      }
    } finally {
      setExpediting(false);
    }
  }

  async function generatorAction(action: "start" | "stop") {
    setGeneratorMessage(null);
    try {
      if (USE_MOCKS) {
        setGeneratorMessage(`Mock: generator ${action}.`);
        return;
      }
      await apiFetch(`/api/v1/generator/${action}`, {
        method: "POST",
        ...(action === "start" && { body: JSON.stringify({ order_rate: 30, seed: 480 }) }),
      });
      await refreshGenerator();
    } catch {
      setGeneratorMessage(`Could not ${action} the generator.`);
    }
  }

  return (
    <Card title="Reassign and expedite">
      <div className="flex flex-col gap-4 text-sm">
        <section aria-label="Reassign a task" className="flex flex-col gap-2">
          <h3 className="font-medium">Reassign task</h3>
          <label className="flex flex-col gap-1">
            Task
            <select className={field} value={selected ? taskId : ""} onChange={(e) => setTaskId(e.target.value)}>
              <option value="">Select a task…</option>
              {reassignable.map((t) => (
                <option key={t.task_id} value={t.task_id}>
                  Task {t.task_id} · order {t.order_id} · {t.status}
                  {t.current_assignment ? ` · worker ${t.current_assignment.worker_id}` : ""}
                </option>
              ))}
            </select>
          </label>
          {taskId && !selected && !loading && !error && (
            <p role="status">Task #{taskId} is no longer in the dispatch list. Select another task to continue.</p>
          )}
          <label className="flex flex-col gap-1">
            Worker (idle only)
            <select className={field} value={worker ? workerId : ""} onChange={(e) => setWorkerId(e.target.value)}>
              <option value="">Select a worker…</option>
              {idleWorkers.map((w) => (
                <option key={w.worker_id} value={w.worker_id}>
                  {w.name} ({w.kind})
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1">
            Reason (optional)
            <input className={field} value={reason} onChange={(e) => setReason(e.target.value)} />
          </label>
          <div className="flex gap-2">
            <button className={btn} disabled={!selected || !worker || Boolean(error) || busy} onClick={reassign}>
              Reassign
            </button>
          </div>
          {message && <p role="status">{message}</p>}
          {error && <p className="text-red-600 dark:text-red-400">{error}</p>}
        </section>

        <section aria-label="Expedite orders" className="flex flex-col gap-2">
          <h3 className="font-medium">Expedite (move to front of queue)</h3>
          {orderIds.length === 0 && <p className="text-zinc-500">No orders with tasks.</p>}
          <label className="flex flex-col gap-1">
            Order to expedite
            <select className={field} value={expediteId} onChange={(e) => setExpediteId(e.target.value)}>
              <option value="">Select an order…</option>
              {orderIds.map((id) => <option key={id} value={id} disabled={completeOrders.has(id)}>Order #{id}</option>)}
            </select>
          </label>
          <button className={btn} disabled={expediting || !orderIds.includes(Number(expediteId)) || completeOrders.has(Number(expediteId))}
            onClick={() => expedite(Number(expediteId))}>Expedite order</button>
          {orderMessage && <p role="status">{orderMessage}</p>}
        </section>

        <section aria-label="Order generator" className="flex flex-col gap-2">
          <h3 className="font-medium">Order generator</h3>
          <p className="text-zinc-600 dark:text-zinc-400">
            {generator
              ? `${generator.running ? "Running" : "Stopped"} · ${generator.created} created · ${generator.rejected} rejected (out of stock)`
              : "Status unknown"}
          </p>
          <div className="flex gap-2">
            <button className={btn} disabled={generator?.running} onClick={() => generatorAction("start")}>
              Start
            </button>
            <button className={btn} disabled={generator !== null && !generator.running} onClick={() => generatorAction("stop")}>
              Stop
            </button>
          </div>
          {generatorMessage && <p role="status">{generatorMessage}</p>}
        </section>
      </div>
    </Card>
  );
}
