import { USE_MOCKS } from "@/lib/config";
import type { Role } from "@/types";

export const ROLE_COOKIE = "ff_mock_role";

export const ROLE_TOGGLE_ENABLED = USE_MOCKS;

export function parseRole(value: string | undefined): Role {
  return value === "admin" ? "admin" : "supervisor";
}
