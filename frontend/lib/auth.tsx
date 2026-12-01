/**
 * Authentication context and hooks.
 * Skeleton for Firebase integration - backend team will fill in actual auth calls.
 */

"use client";

import { createContext, useContext, useState, type ReactNode } from "react";

export type UserRole = "admin" | "worker" | null;

export interface AuthUser {
  id: string;
  role: UserRole;
}

interface AuthContextType {
  user: AuthUser | null;
  isLoading: boolean;
  error: string | null;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

/**
 * AuthProvider - wraps the app to provide auth context.
 * Later: hook up Firebase Auth and self-identify endpoint.
 */
export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const login = async (email: string, password: string) => {
    setIsLoading(true);
    setError(null);

    try {
      // TODO: Backend team - integrate Firebase Auth here:
      // 1. Call signInWithEmailAndPassword(auth, email, password)
      // 2. Get ID token: await user.getIdToken()
      // 3. Call GET /api/v1/me with Bearer token
      // 4. Extract role from response and set user
      //
      // For now, placeholder that shows form is working:
      console.log("Login placeholder - email:", email);
      
      // Mock response for demo (replace with real auth)
      setUser({
        id: "demo-user-1",
        role: "admin", // This will come from /me endpoint
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Login failed");
      throw err;
    } finally {
      setIsLoading(false);
    }
  };

  const logout = async () => {
    try {
      // TODO: Backend team - call Firebase signOut() here
      setUser(null);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Logout failed");
    }
  };

  return (
    <AuthContext.Provider value={{ user, isLoading, error, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

/**
 * Hook to access auth context.
 * Throws if used outside AuthProvider.
 */
export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error("useAuth must be used inside AuthProvider");
  }
  return context;
}

/**
 * Hook to check if user is authenticated.
 */
export function useIsAuthenticated() {
  const { user } = useAuth();
  return user !== null;
}

/**
 * Hook to check if user has a specific role.
 */
export function useHasRole(requiredRole: UserRole) {
  const { user } = useAuth();
  if (requiredRole === null) return true;
  return user?.role === requiredRole;
}
