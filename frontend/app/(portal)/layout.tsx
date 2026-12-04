import { cookies } from "next/headers";
import Link from "next/link";
import type { ReactNode } from "react";

import { AuthGate } from "@/components/portal/AuthGate";
import { PortalNav } from "@/components/portal/PortalNav";
import { RoleToggle } from "@/components/portal/RoleToggle";
import { UserMenu } from "@/components/portal/UserMenu";
import { parseRole, ROLE_COOKIE, ROLE_TOGGLE_ENABLED } from "@/lib/mockRole";
import { ConsoleDataProvider } from "@/app/console/ConsoleData";
import { USE_MOCKS } from "@/lib/config";
import { DEMO_WAREHOUSE } from "@/mocks/demoWarehouse";

export default async function PortalLayout({ children }: { children: ReactNode }) {
  const role = parseRole((await cookies()).get(ROLE_COOKIE)?.value);

  return (
    <div className="flex flex-1 flex-col">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-200 px-4 py-3 dark:border-zinc-800">
        <div className="flex items-center gap-3">
          <Link href="/console" className="flex items-center gap-2 font-semibold text-zinc-900 dark:text-zinc-100">
            <span aria-hidden className="h-4 w-4 rounded-sm bg-blue-600" />
            FlowForge
          </Link>
          {USE_MOCKS && (
            <span className="rounded border border-dashed border-orange-300 bg-orange-50 px-1.5 py-0.5 text-xs text-orange-800 dark:border-orange-800 dark:bg-orange-950 dark:text-orange-300">
              Mock data
            </span>
          )}
        </div>
        {ROLE_TOGGLE_ENABLED ? <RoleToggle role={role} /> : <UserMenu />}
      </header>
      <div className="flex flex-1 flex-col lg:flex-row">
        <aside className="border-b border-zinc-200 p-4 lg:w-56 lg:shrink-0 lg:border-r lg:border-b-0 dark:border-zinc-800">
          <PortalNav role={role} warehouseName={DEMO_WAREHOUSE.name} />
        </aside>
        <main className="min-w-0 flex-1 p-4 lg:p-6">
          <AuthGate>
            <ConsoleDataProvider>{children}</ConsoleDataProvider>
          </AuthGate>
        </main>
      </div>
    </div>
  );
}
