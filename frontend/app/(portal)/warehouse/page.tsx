"use client";

import { Card } from "@/components/ui";
import { GridMap } from "@/app/console/grid-map/GridMap";
import { DEMO_WAREHOUSE } from "@/mocks/demoWarehouse";
import { getCurrentWarehouse } from "@/lib/warehouse";

import type { GridLocation } from "@/app/console/types";

/**
 * Warehouse page - displays the warehouse layout and grid.
 * Shows a dynamic grid based on warehouse dimensions.
 * For now, displays the default 10x10 warehouse with static locations.
 * Later: warehouse selection, supervisor-only editor mode, live data integration.
 */
export default function WarehousePage() {
  const warehouse = getCurrentWarehouse();

  // Convert WarehouseLocations to GridLocations
  const gridLocations: GridLocation[] = DEMO_WAREHOUSE.locations.map((loc, idx) => ({
    location_id: idx,
    x: loc.x,
    y: loc.y,
    kind: "storage",
    zone: null,
    aisle: null,
  }));

  return (
    <main className="space-y-6 p-4 sm:p-6 lg:p-8">
      <div>
        <h1 className="text-2xl font-bold sm:text-3xl">{warehouse.name}</h1>
        <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
          {warehouse.width} × {warehouse.height} cells
        </p>
      </div>

      {/* Grid Map - showing warehouse layout */}
      <Card title="Warehouse Layout" subtitle="Locations and dimensions">
        <GridMap
          locations={gridLocations}
          workers={[]}
          tasks={[]}
          width={warehouse.width}
          height={warehouse.height}
        />
      </Card>

      {/* Stats */}
      <Card title="Warehouse Info" subtitle="Dimensions and configuration">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <p className="text-sm text-zinc-600 dark:text-zinc-400">Width</p>
            <p className="text-lg font-semibold">{warehouse.width} cells</p>
          </div>
          <div>
            <p className="text-sm text-zinc-600 dark:text-zinc-400">Height</p>
            <p className="text-lg font-semibold">{warehouse.height} cells</p>
          </div>
          <div>
            <p className="text-sm text-zinc-600 dark:text-zinc-400">Total Area</p>
            <p className="text-lg font-semibold">{warehouse.width * warehouse.height} cells</p>
          </div>
          <div>
            <p className="text-sm text-zinc-600 dark:text-zinc-400">Locations</p>
            <p className="text-lg font-semibold">{gridLocations.length} bins</p>
          </div>
        </div>
      </Card>

      {/* Future features note */}
      <Card title="Planned Features" subtitle="Coming after authentication setup">
        <ul className="space-y-2 text-sm text-zinc-600 dark:text-zinc-400">
          <li>✓ Warehouse selection from list</li>
          <li>✓ Supervisor: create new warehouse with custom dimensions (5×5 to 12×12)</li>
          <li>✓ Supervisor: edit warehouse layout (place/remove locations)</li>
          <li>✓ Warehouse-scoped views for all users</li>
          <li>✓ Live worker and task tracking</li>
        </ul>
      </Card>
    </main>
  );
}
