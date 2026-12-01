/**
 * Route protection and redirection helpers.
 * Skeleton for auth-based routing - backend team will enable when auth is ready.
 */

"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth, type UserRole } from "./auth";

/**
 * Hook to protect routes that require authentication.
 * Redirects to login if not authenticated.
 * Currently disabled (logs to console) - backend team will enable.
 */
export function useRequireAuth() {
  const router = useRouter();
  const { user, isLoading } = useAuth();

  useEffect(() => {
    if (isLoading) return; // Wait for auth to load

    // TODO: Enable this check when backend auth is ready
    // if (!user) {
    //   console.log("Redirecting to login: not authenticated");
    //   router.push("/login");
    // }

    // For now, just log
    if (!user) {
      console.log("[Auth Skeleton] User not authenticated - would redirect to /login when enabled");
    }
  }, [user, isLoading, router]);
}

/**
 * Hook to protect routes that require a specific role.
 * Redirects to dashboard if user doesn't have the role.
 * Currently disabled - backend team will enable.
 */
export function useRequireRole(requiredRole: UserRole) {
  const router = useRouter();
  const { user, isLoading } = useAuth();

  useEffect(() => {
    if (isLoading) return; // Wait for auth to load

    // TODO: Enable this check when backend auth is ready
    // if (!user || user.role !== requiredRole) {
    //   console.log("Redirecting to dashboard: insufficient permissions");
    //   router.push("/console");
    // }

    // For now, just log
    if (!user || user.role !== requiredRole) {
      console.log(`[Auth Skeleton] User role ${user?.role} does not match required role ${requiredRole} - would redirect when enabled`);
    }
  }, [user, isLoading, router, requiredRole]);
}

/**
 * Hook to conditionally show admin UI.
 * Returns true if user is an admin, false otherwise (or during loading).
 * Safe to use in components without worrying about redirects.
 */
export function useIsAdmin() {
  const { user, isLoading } = useAuth();
  if (isLoading) return false; // Assume not admin while loading
  return user?.role === "admin";
}

/**
 * Hook to conditionally show worker UI.
 * Returns true if user is a worker or admin.
 */
export function useIsWorker() {
  const { user, isLoading } = useAuth();
  if (isLoading) return false; // Assume not worker while loading
  return user?.role === "worker" || user?.role === "admin";
}
