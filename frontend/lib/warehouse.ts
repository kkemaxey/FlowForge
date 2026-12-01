/**
 * Warehouse context and hooks for managing the current warehouse.
 * For now, uses a mock default warehouse (10x10).
 * Later: integrate with backend and auth (supervisor-only warehouse creation).
 */

export interface Warehouse {
  id: string;
  name: string;
  width: number;
  height: number;
}

export const MIN_WAREHOUSE_DIMENSION = 2;
export const MAX_WAREHOUSE_DIMENSION = 12;
export const MAX_WAREHOUSES = 6;
export const WAREHOUSE_STORAGE_KEY = "flowforge.warehouses.v1";

// Mock default warehouse (10x10)
export const DEFAULT_WAREHOUSE: Warehouse = {
  id: "default-wh-1",
  name: "Main Warehouse",
  width: 10,
  height: 10,
};

// Frontend-only warehouse list starts with the demo warehouse.
export const MOCK_WAREHOUSES: Warehouse[] = [DEFAULT_WAREHOUSE];

/**
 * The initial warehouse before browser-stored selections are loaded.
 */
export function getCurrentWarehouse(): Warehouse {
  return DEFAULT_WAREHOUSE;
}

/**
 * Validation for warehouse dimensions.
 * Width and height must each be between 2 and 12 cells.
 */
export function isValidWarehouseSize(width: number, height: number): { valid: boolean; error?: string } {
  if (width < MIN_WAREHOUSE_DIMENSION || height < MIN_WAREHOUSE_DIMENSION) {
    return { valid: false, error: `Minimum warehouse dimension is ${MIN_WAREHOUSE_DIMENSION} cells` };
  }
  if (width > MAX_WAREHOUSE_DIMENSION || height > MAX_WAREHOUSE_DIMENSION) {
    return { valid: false, error: `Maximum warehouse dimension is ${MAX_WAREHOUSE_DIMENSION} cells` };
  }
  if (!Number.isInteger(width) || !Number.isInteger(height)) {
    return { valid: false, error: "Width and height must be whole numbers" };
  }
  return { valid: true };
}
