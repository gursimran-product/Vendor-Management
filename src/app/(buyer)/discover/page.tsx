"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { EmptyState } from "@/ui/primitives";
import { trpc } from "@/ui/lib/trpc-client";
import { CATEGORY_LABEL } from "@/core/vendor-categories";
import type { VendorCategory } from "@/core/verification/requirements";

interface Vendor {
  companyId: string;
  name: string;
  city: string;
  state: string;
  categories: VendorCategory[];
}

// B2, demo-light: a flat list of published (Demo Control-approved)
// vendors — no filters, search, or ranking (T-3.3 full scope). Proves
// the privacy boundary's shape: this query never touches a document or
// bank field, so there is nothing here to leak.
export default function DiscoverPage() {
  const [vendors, setVendors] = useState<Vendor[] | null>(null);

  useEffect(() => {
    trpc.buyer.discover.query().then((rows) => setVendors(rows as Vendor[]));
  }, []);

  if (vendors === null) return <p className="p-6 text-sm text-[var(--text)] opacity-60">Loading…</p>;

  if (vendors.length === 0) {
    return (
      <div className="p-6">
        <EmptyState title="No vendors yet" description="Verified vendors will appear here once approved." />
      </div>
    );
  }

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-4 p-6">
      <h1 className="font-[var(--font-heading)] text-2xl font-semibold text-[var(--text)]">Discover vendors</h1>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {vendors.map((v) => (
          <Link key={v.companyId} href={`/vendors/${v.companyId}`} className="rounded-[var(--radius)] border border-[var(--hairline)] p-4">
            <p className="font-medium text-[var(--text)]">{v.name}</p>
            <p className="text-sm text-[var(--text)] opacity-70">
              {v.city}, {v.state}
            </p>
            <p className="mt-2 text-xs text-[var(--text)] opacity-60">{v.categories.map((c) => CATEGORY_LABEL[c]).join(" · ")}</p>
          </Link>
        ))}
      </div>
    </div>
  );
}
