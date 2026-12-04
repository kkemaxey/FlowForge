"use client";

import type { ReactNode } from "react";

import { useAuth } from "@/lib/auth";
import { useRequireAuth } from "@/lib/auth-guards";
import { USE_MOCKS } from "@/lib/config";
import { FIREBASE_CONFIGURED } from "@/lib/firebase";

export function AuthGate({ children }: { children: ReactNode }) {
  const { user, isLoading } = useAuth();
  useRequireAuth(!USE_MOCKS); // redirects to /login once we know nobody is signed in

  if (USE_MOCKS) return <>{children}</>;

  if (!FIREBASE_CONFIGURED) {
    return (
      <Notice title="Sign-in isn't configured">
        The live API needs a signed-in user, but the NEXT_PUBLIC_FIREBASE_* values are missing. Fill them in
        frontend/.env.local (see .env.example) and restart the dev server, or set NEXT_PUBLIC_USE_MOCKS=true to
        use mock data.
      </Notice>
    );
  }

  if (isLoading || !user) return <Notice title="Checking sign-in…" />;

  return <>{children}</>;
}

function Notice({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div role="status" className="mx-auto mt-16 max-w-lg rounded-lg border border-zinc-200 p-6 text-sm dark:border-zinc-800">
      <h2 className="font-semibold text-zinc-900 dark:text-zinc-100">{title}</h2>
      {children && <p className="mt-2 text-zinc-600 dark:text-zinc-400">{children}</p>}
    </div>
  );
}
