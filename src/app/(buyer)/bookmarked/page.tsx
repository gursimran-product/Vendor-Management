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

// Light list — bookmark is the lower-commitment save (§ bookmarkVendor),
// distinct from /working-with's managed relationship.
export default function BookmarkedPage() {
  const [vendors, setVendors] = useState<VendorRow[] | null>(null);

  useEffect(() => {
    trpc.buyer.listBookmarked.query().then((rows) => setVendors(rows as VendorRow[]));
  }, []);

  if (vendors === null) return <p className="p-6 text-sm text-[var(--text)] opacity-60">Loading…</p>;

  if (vendors.length === 0) {
    return (
      <div className="p-6">
        <EmptyState title="No bookmarks yet" description="Bookmark a vendor from Discover to save it here." />
      </div>
    );
  }

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-4 p-6">
      <h1 className="font-[var(--font-heading)] text-2xl font-semibold text-[var(--text)]">Bookmarked</h1>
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
