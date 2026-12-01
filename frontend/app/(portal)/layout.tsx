import { cookies } from "next/headers";
import Link from "next/link";
import Image from "next/image";
import type { ReactNode } from "react";

import { PortalNav } from "@/components/portal/PortalNav";
import { RoleToggle } from "@/components/portal/RoleToggle";
import { parseRole, ROLE_COOKIE, ROLE_TOGGLE_ENABLED } from "@/lib/mockRole";
import { USE_MOCKS } from "@/app/console/live-board/data";
import { DEMO_WAREHOUSE } from "@/mocks/demoWarehouse";

// The one nav shell every portal page shares.
// Mobile-first responsive layout: stacked on mobile, sidebar on desktop.
export default async function PortalLayout({ children }: { children: ReactNode }) {
  const role = parseRole((await cookies()).get(ROLE_COOKIE)?.value);

  return (
    <div className="flex min-h-screen flex-1 flex-col bg-white dark:bg-zinc-950">
      {/* Header */}
      <header className="border-b border-zinc-200 bg-gradient-to-r from-blue-50 to-blue-100 dark:from-zinc-900 dark:to-blue-900/40 dark:border-zinc-800 px-4 py-3 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <Link href="/console" className="flex items-center gap-3 font-semibold text-blue-900 hover:text-blue-700 dark:text-blue-100 dark:hover:text-blue-200 transition-colors">
            <Image
              src="/logo.png"
              alt="FlowForge"
              width={32}
              height={32}
              className="h-8 w-8 object-contain"
              priority
            />
            <span className="text-lg">FlowForge</span>
          </Link>
          <div className="flex flex-wrap items-center gap-2 sm:gap-3">
            <span className="rounded border border-dashed border-orange-300 bg-orange-50 dark:bg-orange-950/40 dark:border-orange-800 px-2 py-1 text-xs text-orange-800 dark:text-orange-300">
              {USE_MOCKS ? "Mock data" : "Live API"}
            </span>
            {ROLE_TOGGLE_ENABLED ? (
              <RoleToggle role={role} />
            ) : (
              <span className="text-xs text-zinc-500 dark:text-zinc-400">Role: {role}</span>
            )}
          </div>
        </div>
      </header>

      {/* Main content area */}
      <div className="flex flex-1 flex-col lg:flex-row">
        {/* Sidebar navigation - collapsible on mobile */}
        <aside className="border-b border-zinc-200 dark:border-zinc-800 lg:w-56 lg:shrink-0 lg:border-b-0 lg:border-r bg-zinc-50 dark:bg-zinc-900">
          <PortalNav role={role} warehouseName={DEMO_WAREHOUSE.name} />
        </aside>

        {/* Main content */}
        <main className="min-w-0 flex-1 p-4 sm:p-6 lg:p-8 text-zinc-900 dark:text-zinc-50">{children}</main>
      </div>
    </div>
  );
}
