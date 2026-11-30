"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { useState } from "react";

import type { Role } from "@/types";

interface NavItem {
  href: string;
  label: string;
}

// Close the mobile menu when a new route opens.
export function PortalNav({ role, warehouseName }: { role: Role; warehouseName: string }) {
  const pathname = usePathname();

  return <Menu key={pathname} pathname={pathname} role={role} warehouseName={warehouseName} />;
}

const operations = [
  { href: "/console", label: "Live board" },
  { href: "/floor", label: "Floor map" },
  { href: "/dispatch", label: "Dispatch" },
  { href: "/exceptions", label: "Exceptions" },
  { href: "/metrics", label: "Metrics" },
];

function Menu({ pathname, role, warehouseName }: { pathname: string; role: Role; warehouseName: string }) {
  const [open, setOpen] = useState(false);
  const items = [...operations, { href: role === "admin" ? "/admin/workforce" : "/workforce", label: "Workforce" }];
  return (
    <nav aria-label="Portal" className="text-sm">
      <button type="button" aria-expanded={open} aria-controls="portal-links"
        onClick={() => setOpen(!open)}
        className="rounded-md border border-zinc-300 px-3 py-2 font-medium lg:hidden">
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
      {title && <p className="mb-1 px-2 text-xs font-semibold uppercase tracking-wide text-zinc-500">{title}</p>}
      <ul className="flex flex-col gap-0.5">
        {items.map(({ href, label }) => {
          const active = pathname === href;
          return (
            <li key={href}>
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={`block rounded-md px-2 py-1.5 ${
                  active
                    ? "bg-blue-50 font-medium text-blue-700 dark:bg-blue-950 dark:text-blue-300"
                    : "text-zinc-600 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-900"
                }`}
              >
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
