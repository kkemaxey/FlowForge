"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { useState, type ReactNode } from "react";

import type { Role } from "@/types";
import { useIsAdmin } from "@/lib/auth-guards";
import {
  LiveBoardIcon,
  WarehouseIcon,
  FloorMapIcon,
  DispatchIcon,
  ExceptionsIcon,
  MetricsIcon,
  WorkforceIcon,
} from "@/components/icons";

interface NavItem {
  href: string;
  label: string;
  icon?: ReactNode;
}

// Close the mobile menu when a new route opens.
export function PortalNav({ role, warehouseName }: { role: Role; warehouseName: string }) {
  const pathname = usePathname();

  return <Menu key={pathname} pathname={pathname} role={role} warehouseName={warehouseName} />;
}

const operations: NavItem[] = [
  { href: "/console", label: "Live board", icon: <LiveBoardIcon /> },
  { href: "/warehouse", label: "Warehouse", icon: <WarehouseIcon /> },
  { href: "/floor", label: "Floor map", icon: <FloorMapIcon /> },
  { href: "/dispatch", label: "Dispatch", icon: <DispatchIcon /> },
  { href: "/exceptions", label: "Exceptions", icon: <ExceptionsIcon /> },
  { href: "/metrics", label: "Metrics", icon: <MetricsIcon /> },
];

function Menu({ pathname, role, warehouseName }: { pathname: string; role: Role; warehouseName: string }) {
  const [open, setOpen] = useState(false);
  // TODO: When auth is integrated, use auth context instead of role prop
  const isAuthAdmin = useIsAdmin();
  const isAdmin = isAuthAdmin || role === "admin";
  
  const items: NavItem[] = [
    ...operations,
    {
      href: isAdmin ? "/admin/workforce" : "/workforce",
      label: "Workforce",
      icon: <WorkforceIcon />,
    },
  ];

  return (
    <nav aria-label="Portal" className="text-sm">
      <button
        type="button"
        aria-expanded={open}
        aria-controls="portal-links"
        onClick={() => setOpen(!open)}
        className="inline-flex items-center gap-2 rounded-md border border-zinc-300 dark:border-zinc-700 px-3 py-2 font-medium text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800"
      >
        <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
        </svg>
        Menu
      </button>
      <div id="portal-links" className={open ? "mt-3 lg:mt-0" : "hidden lg:block"}>
        <NavSection title={warehouseName} items={items} pathname={pathname} />
      </div>
    </nav>
  );
}

function NavSection({ title, items, pathname }: { title?: string; items: NavItem[]; pathname: string }) {
  return (
    <div>
      {title && <p className="mb-2 px-2 text-xs font-semibold uppercase tracking-wide text-zinc-500 dark:text-zinc-400">{title}</p>}
      <ul className="flex flex-col gap-1">
        {items.map(({ href, label, icon }) => {
          const active = pathname === href;
          return (
            <li key={href}>
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={`inline-flex items-center gap-2 rounded-md px-2 py-1.5 w-full transition-colors ${
                  active
                    ? "bg-blue-100 font-medium text-blue-700 dark:bg-blue-950 dark:text-blue-300"
                    : "text-zinc-700 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-800"
                }`}
              >
                {icon && <span className="h-5 w-5 shrink-0">{icon}</span>}
                <span>{label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
