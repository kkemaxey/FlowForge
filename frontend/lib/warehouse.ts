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

// Mock default warehouse (10x10)
export const DEFAULT_WAREHOUSE: Warehouse = {
  id: "default-wh-1",
  name: "Main Warehouse",
  width: 10,
  height: 10,
};

// Mock warehouse list (for future use with multiple warehouses)
export const MOCK_WAREHOUSES: Warehouse[] = [DEFAULT_WAREHOUSE];

/**
 * Get the current warehouse (for now, always returns the default).
 * Later: check localStorage/sessionStorage for user's selected warehouse,
 * or fetch from backend based on auth.
 */
export function getCurrentWarehouse(): Warehouse {
  // TODO: When auth is ready, get user's selected warehouse from localStorage
  // or backend based on supervisor/worker role
  return DEFAULT_WAREHOUSE;
}

/**
 * Validation for warehouse dimensions.
 * Min: 5x5, Max: 12x12
 */
export function isValidWarehouseSize(width: number, height: number): { valid: boolean; error?: string } {
  if (width < 5 || height < 5) {
    return { valid: false, error: "Minimum warehouse size is 5×5" };
  }
  if (width > 12 || height > 12) {
    return { valid: false, error: "Maximum warehouse size is 12×12" };
  }
  if (!Number.isInteger(width) || !Number.isInteger(height)) {
    return { valid: false, error: "Width and height must be whole numbers" };
  }
  return { valid: true };
}
