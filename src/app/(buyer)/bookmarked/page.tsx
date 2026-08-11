"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { EmptyState, Button, TrustBridgeLoader } from "@/ui/primitives";
import { trpc } from "@/ui/lib/trpc-client";
import { VendorCardArt } from "@/ui/VendorCardArt";
import type { VendorCategory } from "@/core/verification/requirements";

interface VendorRow {
  companyId: string;
  name: string;
  city: string | null;
  state: string | null;
  isManaged: boolean;
  categories: VendorCategory[];
}

// B4, desktop pass. Bookmark is the lower-commitment save
// (buyer:bookmarkVendor), distinct from /working-with's managed
// relationship — same distinction the mockup's tab row draws.
export default function BookmarkedPage() {
  const [vendors, setVendors] = useState<VendorRow[] | null>(null);
  const [managedCount, setManagedCount] = useState(0);
  const [busyId, setBusyId] = useState<string | null>(null);

  async function load() {
    const [bookmarked, managed] = await Promise.all([trpc.buyer.listBookmarked.query(), trpc.buyer.listManaged.query()]);
    setVendors(bookmarked as VendorRow[]);
    setManagedCount(managed.length);
  }

  useEffect(() => {
    load();
  }, []);

  async function addToManaged(companyId: string) {
    setBusyId(companyId);
    try {
      await trpc.buyer.startManagedRelationship.mutate({ companyId });
      await load();
    } finally {
      setBusyId(null);
    }
  }

  if (vendors === null) return <TrustBridgeLoader />;

  return (
    <div className="mx-auto max-w-[1020px] px-4 py-8 sm:px-12 sm:py-10">
      <h1 className="mb-5.5 [font-family:var(--font-display)] text-[32px] font-black text-[var(--text)]">Bookmarked vendors</h1>

      <div className="mb-6 flex gap-2.5">
        <span className="rounded-[var(--radius-pill)] bg-[var(--accent)] px-5 py-2.5 text-sm font-bold text-white">
          Bookmarked <span className="opacity-85">{vendors.length}</span>
        </span>
        <Link href="/working-with" className="rounded-[var(--radius-pill)] border-[1.5px] border-[var(--hairline)] bg-[var(--surface)] px-5 py-2.5 text-sm font-semibold text-[var(--text)] opacity-70">
          Manage vendors <span className="opacity-70">{managedCount}</span>
        </Link>
      </div>

      {vendors.length === 0 ? (
        <EmptyState title="No bookmarks yet" description="Bookmark a vendor from Discover to save it here." />
      ) : (
        <div className="flex flex-col gap-3">
          {vendors.map((v) => (
            <div key={v.companyId} className="flex flex-wrap items-center gap-4 rounded-[18px] bg-[var(--surface)] px-5 py-4 shadow-[0_4px_16px_rgba(23,19,15,.05)]">
              <VendorCardArt companyName={v.name} category={v.categories[0]} className="size-14 shrink-0 rounded-xl" />
              <div className="min-w-0 flex-1 basis-40">
                <div className="[font-family:var(--font-display)] text-[15.5px] font-bold text-[var(--text)]">{v.name}</div>
                <div className="text-xs text-[var(--text)] opacity-50">
                  {v.city}, {v.state}
                </div>
              </div>
              <Link
                href={`/vendors/${v.companyId}`}
                className="shrink-0 rounded-[var(--radius-pill)] border-[1.5px] border-[var(--hairline)] px-4.5 py-2.5 text-xs font-bold text-[var(--text)]"
              >
                View profile
              </Link>
              {v.isManaged ? (
                <span className="shrink-0 rounded-[var(--radius-pill)] border-[1.5px] border-[var(--success)] px-4.5 py-2.5 text-xs font-bold text-[var(--success)]">
                  Managed
                </span>
              ) : (
                <Button size="sm" className="shrink-0 px-4.5 py-2.5 text-xs" disabled={busyId === v.companyId} onClick={() => addToManaged(v.companyId)}>
                  Add to managed vendors
                </Button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
