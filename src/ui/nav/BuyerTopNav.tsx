"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Dialog } from "radix-ui";
import { signOut } from "next-auth/react";
import { cn } from "../lib/cn";
import { BUYER_NAV_ITEMS } from "./nav-items";
import { NavBadge } from "./NavBadge";
import { UserMenu } from "./UserMenu";
import type { NavBadgeCounts } from "@/server/nav-badges";

// ARCHITECTURE.md §20.2: "Buyer top nav → compact app bar + hamburger
// drawer" below md. Same nav item list renders in both the horizontal
// bar and the drawer — one source of truth, two layouts via CSS. Dark
// bar (B2–B8 mockups all show it as `#17130F`, editorial.css's
// `--dark-surface`) rather than the light `--surface` — the one visual
// miss the first pass at this component had.
export function BuyerTopNav({ badges, initials, email }: { badges: NavBadgeCounts; initials: string; email: string | null }) {
  const pathname = usePathname();
  const router = useRouter();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [search, setSearch] = useState("");

  const links = BUYER_NAV_ITEMS.map((item) => {
    const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
    const count = item.badge ? badges[item.badge] : 0;
    return { ...item, active, count };
  });

  function handleSearchSubmit(event: React.FormEvent) {
    event.preventDefault();
    router.push(search.trim() ? `/discover?q=${encodeURIComponent(search.trim())}` : "/discover");
  }

  return (
    <nav
      aria-label="Primary"
      className="sticky top-0 z-40 flex items-center gap-7 bg-[var(--dark-surface)] px-6 py-3.5 text-[var(--bg)]"
    >
      <Link
        href="/discover"
        className="shrink-0 text-lg font-black [font-family:var(--font-display)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
      >
        TrustBridge
      </Link>

      <div className="hidden md:flex md:items-center md:gap-6">
        {links.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            aria-current={item.active ? "page" : undefined}
            className={cn(
              "flex items-center gap-1.5 text-sm font-semibold [font-family:var(--font-body)]",
              "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]",
              item.active ? "text-[var(--bg)]" : "text-[var(--bg)]/55 hover:text-[var(--bg)]/80",
            )}
          >
            {item.label}
            {item.count > 0 && <NavBadge count={item.count} />}
          </Link>
        ))}
      </div>

      <form onSubmit={handleSearchSubmit} className="ml-auto hidden max-w-sm flex-1 items-center gap-2 rounded-[var(--radius-pill)] bg-white/10 px-4 py-2 md:flex">
        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="shrink-0 opacity-60">
          <circle cx="11" cy="11" r="8" />
          <path d="m21 21-4.3-4.3" />
        </svg>
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search vendors by name or capability"
          className="w-full bg-transparent text-xs text-[var(--bg)] placeholder:text-[var(--bg)]/50 focus:outline-none"
        />
      </form>

      <Link href="/settings" className="hidden shrink-0 text-sm text-[var(--bg)]/55 hover:text-[var(--bg)]/80 md:block">
        Settings
      </Link>
      <div className="hidden md:block">
        <UserMenu
          email={email}
          trigger={
            <button
              type="button"
              aria-label="Account menu"
              className="flex size-8 shrink-0 items-center justify-center rounded-full bg-[var(--accent)] text-xs font-bold text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
            >
              {initials}
            </button>
          }
        />
      </div>

      <Dialog.Root open={drawerOpen} onOpenChange={setDrawerOpen}>
        <Dialog.Trigger asChild>
          <button
            type="button"
            aria-label="Open menu"
            className="ml-auto flex size-11 items-center justify-center rounded-[var(--radius)] md:hidden focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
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
                    "flex min-h-[44px] items-center justify-between rounded-[var(--radius)] px-3 text-base font-medium [font-family:var(--font-body)]",
                    item.active ? "bg-[var(--accent-tint)] text-[var(--accent-ink)]" : "text-[var(--text)]",
                  )}
                >
                  {item.label}
                  {item.count > 0 && <NavBadge count={item.count} />}
                </Link>
              </Dialog.Close>
            ))}
            <Dialog.Close asChild>
              <Link href="/settings" className="flex min-h-[44px] items-center px-3 text-base font-medium text-[var(--text)]">
                Settings
              </Link>
            </Dialog.Close>
            <button
              type="button"
              onClick={() => signOut({ callbackUrl: "/login" })}
              className="flex min-h-[44px] items-center px-3 text-left text-base font-medium text-[var(--text)]"
            >
              Sign out
            </button>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </nav>
  );
}
