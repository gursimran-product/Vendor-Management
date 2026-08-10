"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Dialog } from "radix-ui";
import { cn } from "../lib/cn";
import { BUYER_NAV_ITEMS } from "./nav-items";
import { NavBadge } from "./NavBadge";
import type { NavBadgeCounts } from "@/server/nav-badges";

// ARCHITECTURE.md §20.2: "Buyer top nav → compact app bar + hamburger
// drawer" below md. Same nav item list renders in both the horizontal
// bar and the drawer — one source of truth, two layouts via CSS.
export function BuyerTopNav({ badges }: { badges: NavBadgeCounts }) {
  const pathname = usePathname();
  const [drawerOpen, setDrawerOpen] = useState(false);

  const links = BUYER_NAV_ITEMS.map((item) => {
    const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
    const count = item.badge ? badges[item.badge] : 0;
    return { ...item, active, count };
  });

  return (
    <nav
      aria-label="Primary"
      className="sticky top-0 z-40 flex items-center justify-between border-b border-[var(--hairline)] bg-[var(--surface)] px-4 py-3"
    >
      <span className="text-lg font-semibold text-[var(--text)] font-[var(--font-display)]">TrustBridge</span>

      <div className="hidden md:flex md:items-center md:gap-1">
        {links.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            aria-current={item.active ? "page" : undefined}
            className={cn(
              "flex items-center gap-1.5 rounded-[var(--radius-pill,var(--radius))] px-3 py-2 text-sm font-medium font-[var(--font-body)]",
              "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]",
              item.active ? "bg-[var(--accent-tint)] text-[var(--accent-ink)]" : "text-[var(--text)] hover:bg-[var(--bg)]",
            )}
          >
            {item.label}
            {item.count > 0 && <NavBadge count={item.count} />}
          </Link>
        ))}
      </div>

      <Dialog.Root open={drawerOpen} onOpenChange={setDrawerOpen}>
        <Dialog.Trigger asChild>
          <button
            type="button"
            aria-label="Open menu"
            className="flex size-11 items-center justify-center rounded-[var(--radius)] md:hidden focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
          >
            <svg width="20" height="14" viewBox="0 0 20 14" fill="none" aria-hidden="true">
              <path d="M0 1h20M0 7h20M0 13h20" stroke="currentColor" strokeWidth="1.5" />
            </svg>
          </button>
        </Dialog.Trigger>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-40 bg-black/40 md:hidden" />
          <Dialog.Content className="fixed inset-y-0 right-0 z-50 flex w-72 flex-col gap-1 bg-[var(--surface)] p-4 md:hidden">
            <Dialog.Title className="sr-only">Navigation menu</Dialog.Title>
            {links.map((item) => (
              <Dialog.Close asChild key={item.href}>
                <Link
                  href={item.href}
                  aria-current={item.active ? "page" : undefined}
                  className={cn(
                    "flex min-h-[44px] items-center justify-between rounded-[var(--radius)] px-3 text-base font-medium font-[var(--font-body)]",
                    item.active ? "bg-[var(--accent-tint)] text-[var(--accent-ink)]" : "text-[var(--text)]",
                  )}
                >
                  {item.label}
                  {item.count > 0 && <NavBadge count={item.count} />}
                </Link>
              </Dialog.Close>
            ))}
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </nav>
  );
}
