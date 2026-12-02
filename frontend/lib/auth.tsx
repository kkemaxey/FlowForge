/**
 * Authentication context and hooks, backed by Firebase Auth and the backend's /auth endpoints.
 *
 * Sign-in: Firebase checks the email and password, then POST /auth/session provisions (or syncs) the
 * user row and returns it. On a page reload Firebase restores its session and GET /auth/me reloads
 * the user. Without the NEXT_PUBLIC_FIREBASE_* values (local dev on mocks) nobody is signed in.
 */

"use client";

import { onAuthStateChanged, signInWithEmailAndPassword, signOut } from "firebase/auth";
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";

import { apiFetch } from "@/lib/api-client";
import { FIREBASE_CONFIGURED, getFirebaseAuth } from "@/lib/firebase";

/** Roles the backend assigns. An admin can do everything a supervisor can. */
export type UserRole = "supervisor" | "admin";

/** The backend's UserOut. */
export interface AuthUser {
  id: number;
  firebase_uid: string;
  email: string | null;
  role: UserRole;
}

interface AuthContextType {
  user: AuthUser | null;
  isLoading: boolean;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  // Until Firebase reports whether a session exists, we don't know who's signed in.
  const [isLoading, setIsLoading] = useState(FIREBASE_CONFIGURED);
  // While login() runs, it loads the user itself; the listener below must not race it with /auth/me
  // (which 404s until /auth/session has created the row).
  const loggingIn = useRef(false);

  useEffect(() => {
    if (!FIREBASE_CONFIGURED) return;
    return onAuthStateChanged(getFirebaseAuth(), async (firebaseUser) => {
      if (loggingIn.current) return;
      if (!firebaseUser) {
        setUser(null);
        setIsLoading(false);
        return;
      }
      try {
        setUser(await apiFetch<AuthUser>("/auth/me"));
      } catch {
        // Firebase session but no usable app user (not provisioned, or not allowed): treat as signed out.
        setUser(null);
      } finally {
        setIsLoading(false);
      }
    });
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    loggingIn.current = true;
    setIsLoading(true);
    try {
      // 1. Firebase verifies the credentials and issues the ID token.
      await signInWithEmailAndPassword(getFirebaseAuth(), email, password);
      try {
        // 2. Provision/sync this user in our users table and record the login.
        //    apiFetch attaches the fresh Firebase token automatically.
        setUser(await apiFetch<AuthUser>("/auth/session", { method: "POST" }));
      } catch (err) {
        // The backend refused (e.g. not on the allowlist): don't leave a half-signed-in Firebase session.
        await signOut(getFirebaseAuth());
        throw err;
      }
    } finally {
      loggingIn.current = false;
      setIsLoading(false);
    }
  }, []);

  const logout = useCallback(async () => {
    if (FIREBASE_CONFIGURED) await signOut(getFirebaseAuth());
    setUser(null);
  }, []);

  return <AuthContext.Provider value={{ user, isLoading, login, logout }}>{children}</AuthContext.Provider>;
}

/** The auth context. Throws if used outside AuthProvider. */
export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error("useAuth must be used inside AuthProvider");
  }
  return context;
}

/** True once a user is signed in and provisioned. */
export function useIsAuthenticated() {
  return useAuth().user !== null;
}

/** True if the user has the role, counting admin as having every supervisor permission. */
export function hasRole(user: AuthUser | null, role: UserRole): boolean {
  if (!user) return false;
  return role === "supervisor" || user.role === "admin";
}

/** Hook form of hasRole. */
export function useHasRole(role: UserRole) {
  return hasRole(useAuth().user, role);
}
