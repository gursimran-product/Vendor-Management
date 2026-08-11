"use client";

import { useEffect, useMemo, useState, Suspense } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { EmptyState, TrustBridgeLoader } from "@/ui/primitives";
import { trpc } from "@/ui/lib/trpc-client";
import { VENDOR_CATEGORIES, CATEGORY_LABEL } from "@/core/vendor-categories";
import { CategoryIcon } from "@/ui/icons/CategoryIcon";
import { VendorCardArt } from "@/ui/VendorCardArt";
import type { VendorCategory } from "@/core/verification/requirements";

interface Vendor {
  companyId: string;
  name: string;
  city: string;
  state: string;
  categories: VendorCategory[];
  moqQty: number | null;
  moqUnit: string | null;
  leadTimeMinDays: number | null;
  leadTimeMaxDays: number | null;
}

function leadTimeLabel(v: Vendor): string | null {
  if (v.leadTimeMinDays === null) return null;
  return v.leadTimeMaxDays && v.leadTimeMaxDays !== v.leadTimeMinDays
    ? `${v.leadTimeMinDays}–${v.leadTimeMaxDays}d lead`
    : `${v.leadTimeMinDays}d lead`;
}

function moqLabel(v: Vendor): string | null {
  if (v.moqQty === null) return null;
  return `MOQ ${v.moqQty.toLocaleString()} ${v.moqUnit}`;
}

// B2, desktop pass. Real filtering (search + one category chip) over
// the real discover query — no ranking algorithm (OI-5's weighted
// formula is Phase-3-full scope) and no fabricated "640+ vendors"
// header stats (mockup marketing copy); the counts shown are the real
// seeded numbers, which is more honest for a demo than a bigger fake one.
function DiscoverInner() {
  const searchParams = useSearchParams();
  const [vendors, setVendors] = useState<Vendor[] | null>(null);
  const [query, setQuery] = useState(searchParams.get("q") ?? "");
  const [category, setCategory] = useState<VendorCategory | "all">("all");

  useEffect(() => {
    trpc.buyer.discover.query().then((rows) => setVendors(rows as Vendor[]));
  }, []);

  const popularCategories = VENDOR_CATEGORIES.slice(0, 6);

  const filtered = useMemo(() => {
    if (!vendors) return [];
    const q = query.trim().toLowerCase();
    return vendors.filter((v) => {
      if (category !== "all" && !v.categories.includes(category)) return false;
      if (!q) return true;
      return v.name.toLowerCase().includes(q) || v.categories.some((c) => CATEGORY_LABEL[c].toLowerCase().includes(q));
    });
  }, [vendors, query, category]);

  return (
    <div className="flex flex-col">
      <div className="bg-[var(--dark-surface)] px-6 py-10 sm:px-12 sm:py-14">
        <h1 className="mb-3 max-w-2xl [font-family:var(--font-display)] text-4xl font-black leading-tight text-[var(--bg)] sm:text-5xl">
          Discover verified apparel vendors.
        </h1>
        <p className="mb-7 max-w-lg text-sm text-[var(--bg)]/65">Every listing here has already cleared GST, PAN, incorporation and bank checks.</p>
        <div className="flex flex-wrap gap-3.5">
          <div className="rounded-[var(--radius-pill)] bg-[var(--accent)] px-5 py-2.5 text-[var(--bg)]">
            <span className="[font-family:var(--font-display)] text-xl font-black">{vendors?.length ?? "…"}</span>{" "}
            <span className="text-xs opacity-85">verified vendors</span>
          </div>
          <div className="rounded-[var(--radius-pill)] bg-white/10 px-5 py-2.5 text-[var(--bg)]">
            <span className="[font-family:var(--font-display)] text-xl font-black">
              {new Set(vendors?.flatMap((v) => v.categories)).size || "…"}
            </span>{" "}
            <span className="text-xs opacity-70">categories</span>
          </div>
          <div className="rounded-[var(--radius-pill)] bg-white/10 px-5 py-2.5 text-[var(--bg)]">
            <span className="[font-family:var(--font-display)] text-xl font-black">0</span> <span className="text-xs opacity-70">documents you chase</span>
          </div>
        </div>
      </div>

      <div className="px-6 pt-9 sm:px-12">
        <div className="mb-8">
          <div className="mb-4 [font-family:var(--font-display)] text-lg font-bold text-[var(--text)]">Popular categories</div>
          <div className="grid grid-cols-3 gap-4 sm:grid-cols-6">
            {popularCategories.map((c) => (
              <button
                key={c.value}
                type="button"
                onClick={() => setCategory(c.value)}
                className="flex flex-col items-center gap-2.5 rounded-[18px] bg-[var(--surface)] p-5 shadow-[0_4px_14px_rgba(23,19,15,.06)]"
              >
                <div className="flex size-14 items-center justify-center rounded-full border-[3px] border-[var(--accent-tint)] bg-[var(--accent-tint)]/20 text-[var(--accent)]">
                  <CategoryIcon category={c.value} size={26} />
                </div>
                <span className="text-center text-xs font-bold text-[var(--text)]">{c.label}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="mb-7 flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={() => setCategory("all")}
            className={`rounded-[var(--radius-pill)] px-4.5 py-2 text-xs font-bold ${
              category === "all" ? "bg-[var(--accent)] text-white" : "border-[1.5px] border-[var(--hairline)] bg-[var(--surface)] text-[var(--text)]"
            }`}
          >
            All categories
          </button>
          {VENDOR_CATEGORIES.map((c) => (
            <button
              key={c.value}
              type="button"
              onClick={() => setCategory(c.value)}
              className={`rounded-[var(--radius-pill)] px-4.5 py-2 text-xs font-semibold ${
                category === c.value ? "bg-[var(--accent)] text-white" : "border-[1.5px] border-[var(--hairline)] bg-[var(--surface)] text-[var(--text)]"
              }`}
            >
              {c.label}
            </button>
          ))}
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter by name…"
            className="ml-auto min-w-0 max-w-[220px] rounded-[var(--radius-pill)] border-[1.5px] border-[var(--hairline)] bg-[var(--surface)] px-4 py-2 text-xs text-[var(--text)]"
          />
        </div>

        {vendors === null ? (
          <TrustBridgeLoader className="pb-12" />
        ) : filtered.length === 0 ? (
          <div className="pb-12">
            <EmptyState title="No vendors match" description="Try a different category or search term." />
          </div>
        ) : (
          <>
            <div className="mb-4 flex items-baseline justify-between">
              <span className="text-sm text-[var(--text)] opacity-60">
                {filtered.length} vendor{filtered.length === 1 ? "" : "s"} match your filters
              </span>
            </div>
            <div className="grid grid-cols-1 gap-5 pb-12 sm:grid-cols-2 lg:grid-cols-4">
              {filtered.map((v) => (
                <div key={v.companyId} className="overflow-hidden rounded-[20px] bg-[var(--surface)] shadow-[0_6px_20px_rgba(23,19,15,.08)]">
                  <div className="relative aspect-[4/3] bg-[var(--bg)]">
                    <VendorCardArt companyName={v.name} category={v.categories[0]} shape="rect" className="absolute inset-0" />
                    <span className="absolute left-3 top-3 inline-flex items-center gap-1 rounded-[var(--radius-pill)] bg-[var(--success)] px-2.5 py-1 text-[11px] font-bold text-white">
                      <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M20 6 9 17l-5-5" />
                      </svg>
                      Verified
                    </span>
                  </div>
                  <div className="p-4.5">
                    <div className="mb-1 [font-family:var(--font-display)] text-base font-bold text-[var(--text)]">{v.name}</div>
                    <div className="mb-3 text-xs text-[var(--text)] opacity-55">
                      {v.categories.map((c) => CATEGORY_LABEL[c]).join(" · ")} · {v.city}, {v.state}
                    </div>
                    <div className="mb-4 flex gap-3 text-[11.5px] text-[var(--text)] opacity-45">
                      {moqLabel(v) && <span>{moqLabel(v)}</span>}
                      {leadTimeLabel(v) && <span>{leadTimeLabel(v)}</span>}
                    </div>
                    <Link
                      href={`/vendors/${v.companyId}`}
                      className="block rounded-[var(--radius-pill)] bg-[var(--accent)] py-2.5 text-center text-sm font-bold text-white"
                    >
                      View profile
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
}

export default function DiscoverPage() {
  return (
    <Suspense fallback={<TrustBridgeLoader />}>
      <DiscoverInner />
    </Suspense>
  );
}
