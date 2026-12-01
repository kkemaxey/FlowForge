"use client";

"use client";

import { useState, useSyncExternalStore } from "react";

import { Card } from "@/components/ui/Card";
import { GridMap } from "@/app/console/grid-map/GridMap";
import { DEMO_WAREHOUSE } from "@/mocks/demoWarehouse";
import {
  DEFAULT_WAREHOUSE,
  isValidWarehouseSize,
  MAX_WAREHOUSES,
  MAX_WAREHOUSE_DIMENSION,
  MIN_WAREHOUSE_DIMENSION,
  MOCK_WAREHOUSES,
  WAREHOUSE_STORAGE_KEY,
} from "@/lib/warehouse";

import type { Warehouse } from "@/lib/warehouse";
import type { GridLocation } from "@/app/console/types";

interface StoredWarehouseState {
  warehouses: Warehouse[];
  selectedWarehouseId: string;
}

const STORAGE_CHANGE_EVENT = "flowforge-warehouse-change";
const DEFAULT_STORED_STATE: StoredWarehouseState = {
  warehouses: MOCK_WAREHOUSES,
  selectedWarehouseId: DEFAULT_WAREHOUSE.id,
};
const DEFAULT_STORAGE_SNAPSHOT = JSON.stringify(DEFAULT_STORED_STATE);
const STORAGE_READ_ERROR = "flowforge-warehouse-storage-read-error";

function isWarehouse(value: unknown): value is Warehouse {
  return (
    typeof value === "object" &&
    value !== null &&
    "id" in value &&
    typeof value.id === "string" &&
    "name" in value &&
    typeof value.name === "string" &&
    value.name.trim().length > 0 &&
    "width" in value &&
    typeof value.width === "number" &&
    "height" in value &&
    typeof value.height === "number" &&
    isValidWarehouseSize(value.width, value.height).valid
  );
}

function isStoredWarehouseState(value: unknown): value is StoredWarehouseState {
  if (
    typeof value !== "object" ||
    value === null ||
    !("warehouses" in value) ||
    !Array.isArray(value.warehouses) ||
    !("selectedWarehouseId" in value) ||
    typeof value.selectedWarehouseId !== "string"
  ) {
    return false;
  }

  const warehouses: unknown[] = value.warehouses;
  if (
    warehouses.length < 1 ||
    warehouses.length > MAX_WAREHOUSES ||
    !warehouses.every(isWarehouse)
  ) {
    return false;
  }

  const validWarehouses = warehouses;
  const ids = new Set(validWarehouses.map((warehouse) => warehouse.id));
  return (
    ids.size === validWarehouses.length &&
    ids.has(DEFAULT_WAREHOUSE.id) &&
    ids.has(value.selectedWarehouseId)
  );
}

function getWarehouseSnapshot(): string {
  try {
    return window.localStorage.getItem(WAREHOUSE_STORAGE_KEY) ?? DEFAULT_STORAGE_SNAPSHOT;
  } catch {
    return STORAGE_READ_ERROR;
  }
}

function getServerWarehouseSnapshot(): string {
  return DEFAULT_STORAGE_SNAPSHOT;
}

function subscribeToWarehouseChanges(callback: () => void) {
  window.addEventListener("storage", callback);
  window.addEventListener(STORAGE_CHANGE_EVENT, callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener(STORAGE_CHANGE_EVENT, callback);
  };
}

function parseWarehouseSnapshot(snapshot: string): StoredWarehouseState & { error?: string } {
  if (snapshot === STORAGE_READ_ERROR) {
    return {
      ...DEFAULT_STORED_STATE,
      error: "Saved warehouse data could not be loaded. The demo warehouse is shown instead.",
    };
  }

  try {
    const parsed: unknown = JSON.parse(snapshot);
    if (isStoredWarehouseState(parsed)) {
      return parsed;
    }
  } catch {
    // Invalid browser-stored data is reported below and does not prevent the demo page from loading.
  }

  return {
    ...DEFAULT_STORED_STATE,
    error: "Saved warehouse data is invalid. The demo warehouse is shown instead.",
  };
}

export default function WarehousePage() {
  const [storageError, setStorageError] = useState<string | null>(null);
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [newName, setNewName] = useState("");
  const [newWidth, setNewWidth] = useState(DEFAULT_WAREHOUSE.width);
  const [newHeight, setNewHeight] = useState(DEFAULT_WAREHOUSE.height);
  const [formError, setFormError] = useState<string | null>(null);
  const snapshot = useSyncExternalStore(
    subscribeToWarehouseChanges,
    getWarehouseSnapshot,
    getServerWarehouseSnapshot,
  );
  const storedState = parseWarehouseSnapshot(snapshot);
  const { warehouses, selectedWarehouseId } = storedState;

  const selectedWarehouse = warehouses.find((warehouse) => warehouse.id === selectedWarehouseId) ?? DEFAULT_WAREHOUSE;
  const newSizeValidation = isValidWarehouseSize(newWidth, newHeight);

  function persistState(nextWarehouses: Warehouse[], nextSelectedId: string) {
    try {
      const state: StoredWarehouseState = { warehouses: nextWarehouses, selectedWarehouseId: nextSelectedId };
      window.localStorage.setItem(WAREHOUSE_STORAGE_KEY, JSON.stringify(state));
      setStorageError(null);
      window.dispatchEvent(new Event(STORAGE_CHANGE_EVENT));
    } catch {
      setStorageError("Warehouse changes could not be saved in this browser. They will be lost when you leave this page.");
    }
  }

  function selectWarehouse(id: string) {
    persistState(warehouses, id);
  }

  function createWarehouse(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const name = newName.trim();
    if (!name) {
      setFormError("Enter a warehouse name.");
      return;
    }
    if (warehouses.some((warehouse) => warehouse.name.toLowerCase() === name.toLowerCase())) {
      setFormError("A warehouse with this name already exists.");
      return;
    }
    if (!newSizeValidation.valid) {
      setFormError(newSizeValidation.error ?? "Enter valid warehouse dimensions.");
      return;
    }
    if (warehouses.length >= MAX_WAREHOUSES) {
      setFormError(`You can have up to ${MAX_WAREHOUSES} warehouses.`);
      return;
    }

    const id = `warehouse-${warehouses.length + 1}`;
    const warehouse: Warehouse = { id, name, width: newWidth, height: newHeight };
    const nextWarehouses = [...warehouses, warehouse];
    persistState(nextWarehouses, id);
    setNewName("");
    setNewWidth(DEFAULT_WAREHOUSE.width);
    setNewHeight(DEFAULT_WAREHOUSE.height);
    setFormError(null);
    setShowCreateForm(false);
  }

  // Convert WarehouseLocations to GridLocations
  const gridLocations: GridLocation[] =
    selectedWarehouse.id === DEFAULT_WAREHOUSE.id
      ? DEMO_WAREHOUSE.locations
        .filter((loc) => loc.x < selectedWarehouse.width && loc.y < selectedWarehouse.height)
        .map((loc, idx) => ({
          location_id: idx,
          x: loc.x,
          y: loc.y,
          kind: "storage",
          zone: null,
          aisle: null,
        }))
      : [];

  return (
    <main className="space-y-6 p-4 sm:p-6 lg:p-8">
      <div>
        <h1 className="text-2xl font-bold sm:text-3xl">{selectedWarehouse.name}</h1>
        <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
          {selectedWarehouse.width} × {selectedWarehouse.height} cells
        </p>
      </div>

      <Card title="Warehouses" subtitle="Frontend demo: saved in this browser only">
        <div className="flex flex-wrap items-end gap-4">
          <label className="flex flex-col gap-1 text-sm font-medium">
            Current warehouse
            <select
              aria-label="Current warehouse"
              value={selectedWarehouseId}
              onChange={(event) => selectWarehouse(event.currentTarget.value)}
              className="min-w-52 rounded-md border border-zinc-300 bg-white px-3 py-2 dark:border-zinc-700 dark:bg-zinc-900"
            >
              {warehouses.map((warehouse) => (
                <option key={warehouse.id} value={warehouse.id}>
                  {warehouse.name} ({warehouse.width}×{warehouse.height})
                </option>
              ))}
            </select>
          </label>
          <span className="text-sm text-zinc-600 dark:text-zinc-400">
            {warehouses.length} of {MAX_WAREHOUSES} warehouses
          </span>
          <button
            type="button"
            disabled={warehouses.length >= MAX_WAREHOUSES}
            onClick={() => {
              setFormError(null);
              setShowCreateForm((open) => !open);
            }}
            className="rounded-md bg-blue-700 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-blue-600 dark:hover:bg-blue-500"
          >
            {showCreateForm ? "Cancel" : "Add warehouse"}
          </button>
        </div>
        {warehouses.length >= MAX_WAREHOUSES && (
          <p className="mt-3 text-sm text-zinc-600 dark:text-zinc-400">
            Warehouse limit reached: one demo warehouse plus five additional warehouses.
          </p>
        )}
        {(storedState.error || storageError) && (
          <p role="alert" className="mt-3 text-sm text-red-600 dark:text-red-400">
            {storageError ?? storedState.error}
          </p>
        )}
        {showCreateForm && warehouses.length < MAX_WAREHOUSES && (
          <form onSubmit={createWarehouse} className="mt-5 space-y-4 border-t border-zinc-200 pt-4 dark:border-zinc-800">
            <label className="flex max-w-sm flex-col gap-1 text-sm font-medium">
              New warehouse name
              <input
                aria-label="New warehouse name"
                required
                value={newName}
                onChange={(event) => setNewName(event.currentTarget.value)}
                className="rounded-md border border-zinc-300 bg-white px-3 py-2 dark:border-zinc-700 dark:bg-zinc-900"
              />
            </label>
            <div className="flex flex-wrap gap-4">
              <label className="flex flex-col gap-1 text-sm font-medium">
                New warehouse width
                <input
                  aria-label="New warehouse width"
                  type="number"
                  min={MIN_WAREHOUSE_DIMENSION}
                  max={MAX_WAREHOUSE_DIMENSION}
                  step={1}
                  required
                  value={newWidth}
                  aria-invalid={!newSizeValidation.valid}
                  onChange={(event) => setNewWidth(event.currentTarget.valueAsNumber)}
                  className="w-28 rounded-md border border-zinc-300 bg-white px-3 py-2 dark:border-zinc-700 dark:bg-zinc-900"
                />
              </label>
              <label className="flex flex-col gap-1 text-sm font-medium">
                New warehouse height
                <input
                  aria-label="New warehouse height"
                  type="number"
                  min={MIN_WAREHOUSE_DIMENSION}
                  max={MAX_WAREHOUSE_DIMENSION}
                  step={1}
                  required
                  value={newHeight}
                  aria-invalid={!newSizeValidation.valid}
                  onChange={(event) => setNewHeight(event.currentTarget.valueAsNumber)}
                  className="w-28 rounded-md border border-zinc-300 bg-white px-3 py-2 dark:border-zinc-700 dark:bg-zinc-900"
                />
              </label>
            </div>
            {!newSizeValidation.valid && (
              <p role="alert" className="text-sm text-red-600 dark:text-red-400">{newSizeValidation.error}</p>
            )}
            {formError && <p role="alert" className="text-sm text-red-600 dark:text-red-400">{formError}</p>}
            <button
              type="submit"
              className="rounded-md bg-emerald-700 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-800 dark:bg-emerald-600 dark:hover:bg-emerald-500"
            >
              Create warehouse
            </button>
          </form>
        )}
      </Card>

      <Card title="Warehouse layout" subtitle={`${selectedWarehouse.width} × ${selectedWarehouse.height} cells`}>
        <GridMap
          locations={gridLocations}
          workers={[]}
          tasks={[]}
          width={selectedWarehouse.width}
          height={selectedWarehouse.height}
        />
        {selectedWarehouse.id !== DEFAULT_WAREHOUSE.id && (
          <p className="mt-3 text-sm text-zinc-600 dark:text-zinc-400">
            This frontend-created warehouse starts with an empty layout.
          </p>
        )}
      </Card>

      <Card title="Warehouse info" subtitle="Dimensions and configuration">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <p className="text-sm text-zinc-600 dark:text-zinc-400">Width</p>
            <p className="text-lg font-semibold">{selectedWarehouse.width} cells</p>
          </div>
          <div>
            <p className="text-sm text-zinc-600 dark:text-zinc-400">Height</p>
            <p className="text-lg font-semibold">{selectedWarehouse.height} cells</p>
          </div>
          <div>
            <p className="text-sm text-zinc-600 dark:text-zinc-400">Total Area</p>
            <p className="text-lg font-semibold">{selectedWarehouse.width * selectedWarehouse.height} cells</p>
          </div>
          <div>
            <p className="text-sm text-zinc-600 dark:text-zinc-400">Locations</p>
            <p className="text-lg font-semibold">{gridLocations.length} bins</p>
          </div>
        </div>
      </Card>
    </main>
  );
}
