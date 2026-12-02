import { USE_MOCKS } from "@/lib/config";
import { apiFetch } from "@/lib/api-client";
import type { Worker, WorkerKind, WorkerList } from "@/types";

import { mockCreateWorker, mockDeactivateWorker, mockListWorkers, mockUpdateWorker } from "./mockWorkers";

export interface CreateWorkerBody {
  name: string;
  kind: WorkerKind;
  x: number;
  y: number;
  speed?: number;
}

export type WorkerChanges = Partial<Required<CreateWorkerBody>>;

export type UpdateWorkerBody = WorkerChanges & { expected_version: number };

export { USE_MOCKS };

const LIST_LIMIT = 500;

export function listWorkers(includeInactive = false): Promise<Worker[]> {
  if (USE_MOCKS) return mockListWorkers(includeInactive);
  return apiFetch<WorkerList>(`/api/v1/workers?include_inactive=${includeInactive}&limit=${LIST_LIMIT}`).then(
    (list) => list.items,
  );
}

export function createWorker(body: CreateWorkerBody): Promise<Worker> {
  if (USE_MOCKS) return mockCreateWorker(body);
  return apiFetch<Worker>("/api/v1/workers", { method: "POST", body: JSON.stringify(body) });
}

export function updateWorker(workerId: string, body: UpdateWorkerBody): Promise<Worker> {
  if (USE_MOCKS) return mockUpdateWorker(workerId, body);
  return apiFetch<Worker>(`/api/v1/workers/${workerId}`, { method: "PUT", body: JSON.stringify(body) });
}

export function deactivateWorker(workerId: string): Promise<void> {
  if (USE_MOCKS) return mockDeactivateWorker(workerId);
  return apiFetch<void>(`/api/v1/workers/${workerId}`, { method: "DELETE" });
}
