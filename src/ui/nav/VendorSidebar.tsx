"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "../lib/cn";
import { VENDOR_NAV_ITEMS } from "./nav-items";
import { NavBadge } from "./NavBadge";
import { UserMenu } from "./UserMenu";
import type { NavBadgeCounts } from "@/server/nav-badges";

// ARCHITECTURE.md §20.2: "216px vendor sidebar → fixed bottom tab bar
// below md." Both are rendered and toggled by Tailwind breakpoint
// visibility, not JS — avoids a hydration-mismatch flash between two
// conditionally-rendered trees.
export function VendorSidebar({ badges, email }: { badges: NavBadgeCounts; email: string | null }) {
  const pathname = usePathname();

  return (
    <>
      <nav
        aria-label="Primary"
        className="hidden md:flex md:fixed md:inset-y-0 md:left-0 md:w-[216px] md:flex-col md:border-r md:border-[var(--hairline)] md:bg-[var(--surface)]"
      >
        <div className="flex flex-1 flex-col gap-1 p-3">
          {VENDOR_NAV_ITEMS.map((item) => {
            const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
            const count = item.badge ? badges[item.badge] : 0;
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex items-center justify-between rounded-[var(--radius)] px-3 py-2.5 text-sm font-medium [font-family:var(--font-body)]",
                  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]",
                  active ? "bg-[var(--accent-tint,var(--bg))] text-[var(--accent-deep,var(--accent-ink))]" : "text-[var(--text)] hover:bg-[var(--bg)]",
                )}
              >
                <span>{item.label}</span>
                {count > 0 && <NavBadge count={count} />}
              </Link>
            );
          })}
        </div>
        <div className="border-t border-[var(--hairline)] p-3">
          <UserMenu
            email={email}
            trigger={
              <button
                type="button"
                className="flex w-full items-center justify-between rounded-[var(--radius)] px-3 py-2.5 text-left text-sm font-medium text-[var(--text)] hover:bg-[var(--bg)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
              >
                <span className="truncate">{email ?? "Account"}</span>
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="shrink-0 opacity-60">
                  <path d="m18 15-6-6-6 6" />
                </svg>
              </button>
            }
          />
        </div>
      </nav>

      <nav
        aria-label="Primary"
        className="fixed inset-x-0 bottom-0 z-40 flex items-stretch justify-around border-t border-[var(--hairline)] bg-[var(--surface)] pb-[env(safe-area-inset-bottom)] md:hidden"
      >
        {VENDOR_NAV_ITEMS.map((item) => {
          const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
          const count = item.badge ? badges[item.badge] : 0;
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "relative flex min-h-[44px] flex-1 flex-col items-center justify-center gap-0.5 py-2 text-xs font-medium [font-family:var(--font-body)]",
                active ? "text-[var(--accent-ink)]" : "text-[var(--text)] opacity-70",
              )}
            >
              {count > 0 && (
                <span className="absolute right-3 top-1">
                  <NavBadge count={count} />
                </span>
              )}
              {item.label}
            </Link>
          );
        })}
      </nav>
    </>
  );
}
