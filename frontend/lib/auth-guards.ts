/**
 * Route protection and redirect helpers built on the auth context.
 *
 * These are UX only: the backend's require_supervisor / require_admin dependencies are the real gate.
 * Without Firebase config (local dev on mocks) there is no sign-in, so the guards do nothing.
 */

"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

import { FIREBASE_CONFIGURED } from "./firebase";
import { hasRole, useAuth, type UserRole } from "./auth";

/** Send signed-out users to /login. */
export function useRequireAuth() {
  const router = useRouter();
  const { user, isLoading } = useAuth();

  useEffect(() => {
    if (!FIREBASE_CONFIGURED || isLoading) return;
    if (!user) router.replace("/login");
  }, [user, isLoading, router]);
}

/** Send users without the role (admin counts as every role) to the console. */
export function useRequireRole(role: UserRole) {
  const router = useRouter();
  const { user, isLoading } = useAuth();

  useEffect(() => {
    if (!FIREBASE_CONFIGURED || isLoading) return;
    if (!user) router.replace("/login");
    else if (!hasRole(user, role)) router.replace("/console");
  }, [user, isLoading, router, role]);
}

/** True if the signed-in user is an admin; false while loading. Safe for showing or hiding admin UI. */
export function useIsAdmin() {
  const { user, isLoading } = useAuth();
  return !isLoading && user?.role === "admin";
}
