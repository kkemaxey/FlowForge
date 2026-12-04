"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

import { FIREBASE_CONFIGURED } from "./firebase";
import { hasRole, useAuth, type UserRole } from "./auth";

export function useRequireAuth(enabled = true) {
  const router = useRouter();
  const { user, isLoading } = useAuth();

  useEffect(() => {
    if (!enabled || !FIREBASE_CONFIGURED || isLoading) return;
    if (!user) router.replace("/login");
  }, [enabled, user, isLoading, router]);
}

export function useRequireRole(role: UserRole) {
  const router = useRouter();
  const { user, isLoading } = useAuth();

  useEffect(() => {
    if (!FIREBASE_CONFIGURED || isLoading) return;
    if (!user) router.replace("/login");
    else if (!hasRole(user, role)) router.replace("/console");
  }, [user, isLoading, router, role]);
}

export function useIsAdmin() {
  const { user, isLoading } = useAuth();
  return !isLoading && user?.role === "admin";
}
