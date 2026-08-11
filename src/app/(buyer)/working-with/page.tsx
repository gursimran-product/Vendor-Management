"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { EmptyState } from "@/ui/primitives";
import { trpc } from "@/ui/lib/trpc-client";

interface VendorRow {
  companyId: string;
  name: string;
  city: string | null;
  state: string | null;
}

// Deliberately /working-with, not /manage-vendors (Docs/CLAUDE.md's
// traps table) — the managed relationship, distinct from a bookmark.
// Later phases (messaging, disputes) gate on this table existing.
export default function WorkingWithPage() {
  const [vendors, setVendors] = useState<VendorRow[] | null>(null);

  useEffect(() => {
    trpc.buyer.listManaged.query().then((rows) => setVendors(rows as VendorRow[]));
  }, []);

  if (vendors === null) return <p className="p-6 text-sm text-[var(--text)] opacity-60">Loading…</p>;

  if (vendors.length === 0) {
    return (
      <div className="p-6">
        <EmptyState title="Not working with any vendors yet" description="Start working with a vendor from their profile to see them here." />
      </div>
    );
  }

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-4 p-6">
      <h1 className="font-[var(--font-heading)] text-2xl font-semibold text-[var(--text)]">Working with</h1>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {vendors.map((v) => (
          <Link key={v.companyId} href={`/vendors/${v.companyId}`} className="rounded-[var(--radius)] border border-[var(--hairline)] p-4">
            <p className="font-medium text-[var(--text)]">{v.name}</p>
            <p className="text-sm text-[var(--text)] opacity-70">
              {v.city}, {v.state}
            </p>
          </Link>
        ))}
      </div>
    </div>
  );
}
