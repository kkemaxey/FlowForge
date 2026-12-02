"use client";

import { onAuthStateChanged, signInWithEmailAndPassword, signOut } from "firebase/auth";
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";

import { apiFetch } from "@/lib/api-client";
import { FIREBASE_CONFIGURED, getFirebaseAuth } from "@/lib/firebase";

export type UserRole = "supervisor" | "admin";

export interface AuthUser {
  id: string;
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
  const [isLoading, setIsLoading] = useState(FIREBASE_CONFIGURED);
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
      await signInWithEmailAndPassword(getFirebaseAuth(), email, password);
      try {
        setUser(await apiFetch<AuthUser>("/auth/session", { method: "POST" }));
      } catch (err) {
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

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error("useAuth must be used inside AuthProvider");
  }
  return context;
}

export function useIsAuthenticated() {
  return useAuth().user !== null;
}

export function hasRole(user: AuthUser | null, role: UserRole): boolean {
  if (!user) return false;
  return role === "supervisor" || user.role === "admin";
}

export function useHasRole(role: UserRole) {
  return hasRole(useAuth().user, role);
}
