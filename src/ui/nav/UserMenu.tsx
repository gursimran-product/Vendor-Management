"use client";

import Link from "next/link";
import { signOut } from "next-auth/react";
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator } from "@/ui/primitives";

// The one account-level control every screen needs and none had —
// neither VendorSidebar nor BuyerTopNav exposed a way to sign out
// before this. A dropdown off the existing avatar/trigger rather than
// a new nav row, so it doesn't compete with VENDOR_NAV_ITEMS/
// BUYER_NAV_ITEMS for space. Settings also carries a Sign out button
// (src/app/settings/page.tsx) as the always-reachable fallback.
export function UserMenu({ trigger, email }: { trigger: React.ReactNode; email: string | null }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>{trigger}</DropdownMenuTrigger>
      <DropdownMenuContent>
        {email && <DropdownMenuLabel>{email}</DropdownMenuLabel>}
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <Link href="/settings">Settings</Link>
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={() => signOut({ callbackUrl: "/login" })}>Sign out</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
