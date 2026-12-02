"use client";

import { useRouter } from "next/navigation";

import { useAuth } from "@/lib/auth";

export function UserMenu() {
  const router = useRouter();
  const { user, logout } = useAuth();
  if (!user) return null;

  async function signOut() {
    await logout();
    router.replace("/login");
  }

  return (
    <div className="flex items-center gap-3 text-xs text-zinc-500">
      <span>
        Signed in as {user.email ?? "unknown"} ({user.role})
      </span>
      <button
        type="button"
        onClick={signOut}
        className="rounded border border-zinc-300 px-2 py-1 text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
      >
        Sign out
      </button>
    </div>
  );
}
