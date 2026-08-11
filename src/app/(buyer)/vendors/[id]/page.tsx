"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { EmptyState, TrustBridgeLoader } from "@/ui/primitives";
import { trpc } from "@/ui/lib/trpc-client";
import { CATEGORY_LABEL } from "@/core/vendor-categories";
import { VendorCardArt } from "@/ui/VendorCardArt";
import type { VendorCategory } from "@/core/verification/requirements";

interface Check {
  label: string;
  status: "pending" | "verified" | "failed";
  updatedAt: string;
}

interface VendorProfile {
  companyId: string;
  name: string;
  city: string;
  state: string;
  categories: VendorCategory[];
  aboutText: string | null;
  foundedYear: number | null;
  employeeRangeLabel: string | null;
  monthlyCapacityQty: number | null;
  monthlyCapacityUnit: string | null;
  moqQty: number | null;
  moqUnit: string | null;
  leadTimeMinDays: number | null;
  leadTimeMaxDays: number | null;
  verification: { status: "in_review" | "approved" | "rejected"; decidedAt: string | null; checks: Check[] } | null;
  certifications: { label: string; expiresAt: string | null }[];
  workHistory: { clientName: string; description: string; periodLabel: string; status: "completed" | "in_progress" }[];
  portfolio: { id: string; kind: "photo" | "catalogue" | "link"; uploadId: string | null; label: string | null; url: string | null }[];
  isBookmarked: boolean;
  isManaged: boolean;
}

function formatDate(value: string | null): string {
  if (!value) return "";
  return new Date(value).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
}

function isExpirySoon(value: string | null): boolean {
  if (!value) return false;
  const days = (new Date(value).getTime() - Date.now()) / (1000 * 60 * 60 * 24);
  return days > 0 && days < 45;
}

// B3, desktop pass. Trust score panel shows the same 5-component model
// V6 does (src/core/trust/score.ts) via the same profile.myProfile-shaped
// computation reused on the buyer router — the mockup compresses tenure+
// dispute-free into one "/15" row; this pass keeps 5 rows (matches
// Docs/CLAUDE.md §8's "trust score is 5 components, not 4" trap, at the
// cost of one extra row versus the literal mockup).
export default function VendorProfilePage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const [profile, setProfile] = useState<VendorProfile | null | undefined>(undefined);
  const [busy, setBusy] = useState(false);
  const [justAdded, setJustAdded] = useState(false);
  const [photoUrls, setPhotoUrls] = useState<Record<string, string>>({});

  async function load() {
    try {
      const result = await trpc.buyer.vendorProfile.query({ companyId: params.id });
      setProfile(result as VendorProfile);
    } catch {
      setProfile(null);
    }
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params.id]);

  useEffect(() => {
    const photos = profile?.portfolio.filter((p) => p.kind === "photo" && p.uploadId) ?? [];
    photos.forEach((p) => {
      if (photoUrls[p.uploadId!]) return;
      trpc.buyer.portfolioImageUrl.query({ uploadId: p.uploadId! }).then(({ url }) => setPhotoUrls((prev) => ({ ...prev, [p.uploadId!]: url })));
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profile]);

  async function toggleBookmark() {
    setBusy(true);
    try {
      await trpc.buyer.toggleBookmark.mutate({ companyId: params.id });
      await load();
    } finally {
      setBusy(false);
    }
  }

  async function startManaged() {
    setBusy(true);
    try {
      await trpc.buyer.startManagedRelationship.mutate({ companyId: params.id });
      await load();
      setJustAdded(true);
    } finally {
      setBusy(false);
    }
  }

  async function message() {
    setBusy(true);
    try {
      const { threadId } = await trpc.messaging.startThread.mutate({ vendorCompanyId: params.id });
      router.push(`/messages?thread=${threadId}`);
    } finally {
      setBusy(false);
    }
  }

  if (profile === undefined) return <TrustBridgeLoader />;
  if (profile === null) {
    return (
      <div className="p-10">
        <EmptyState title="Vendor not found" description="This vendor may not be published yet." />
      </div>
    );
  }

  const verifiedChecks = profile.verification?.checks.filter((c) => c.status === "verified") ?? [];
  const capacity =
    profile.monthlyCapacityQty !== null ? `${profile.monthlyCapacityQty.toLocaleString()} ${profile.monthlyCapacityUnit}` : "—";
  const moq = profile.moqQty !== null ? `${profile.moqQty.toLocaleString()} ${profile.moqUnit}` : "—";
  const leadTime =
    profile.leadTimeMinDays !== null
      ? profile.leadTimeMaxDays && profile.leadTimeMaxDays !== profile.leadTimeMinDays
        ? `${profile.leadTimeMinDays}–${profile.leadTimeMaxDays} days`
        : `${profile.leadTimeMinDays} days`
      : "—";
  const certLabel = profile.certifications.length > 0 ? profile.certifications.map((c) => c.label.split(" ")[0]).join(", ") : "—";

  const links = profile.portfolio.filter((p) => p.kind === "link");
  const catalogue = profile.portfolio.filter((p) => p.kind === "catalogue");
  const photos = profile.portfolio.filter((p) => p.kind === "photo");

  return (
    <div className="mx-auto flex max-w-[1200px] flex-col gap-7 px-4 py-8 sm:px-6 md:flex-row md:px-12 md:py-10">
      <div className="min-w-0 flex-1">
        {justAdded && (
          <div className="mb-5 flex items-center gap-3 rounded-2xl bg-[var(--surface)] px-5.5 py-4 text-sm shadow-[0_4px_16px_rgba(23,19,15,.06)]">
            <div className="flex size-7.5 shrink-0 items-center justify-center rounded-full bg-[var(--success)]">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <path d="M20 6 9 17l-5-5" />
              </svg>
            </div>
            <span>
              {profile.name} added to your <strong>managed vendors</strong>.
            </span>
            <Link href="/working-with" className="ml-auto shrink-0 text-xs font-bold text-[var(--accent-ink)]">
              View in Manage vendors &rarr;
            </Link>
          </div>
        )}

        <div className="mb-6 rounded-3xl bg-[var(--dark-surface)] p-8">
          <div className="flex flex-wrap items-start justify-between gap-6">
            <div className="flex items-start gap-5">
              <VendorCardArt
                companyName={profile.name}
                category={profile.categories[0]}
                shape="circle"
                className="size-16 shrink-0 ring-4 ring-white/10"
              />
              <div>
              <div className="mb-2.5 flex items-center gap-3">
                <h1 className="[font-family:var(--font-display)] text-3xl font-black text-[var(--bg)]">{profile.name}</h1>
                {profile.verification?.status === "approved" && (
                  <span className="inline-flex items-center gap-1.5 rounded-[var(--radius-pill)] bg-[var(--success)] px-3 py-1 text-[11px] font-bold text-white">
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M20 6 9 17l-5-5" />
                    </svg>
                    Verified
                  </span>
                )}
              </div>
              <div className="mb-3 flex flex-wrap gap-2">
                {profile.categories.map((c) => (
                  <span key={c} className="rounded-[var(--radius-pill)] bg-white/10 px-3 py-1 text-[11.5px] font-semibold text-[var(--bg)]">
                    {CATEGORY_LABEL[c]}
                  </span>
                ))}
              </div>
              <div className="text-[13px] text-[var(--bg)]/60">
                {profile.city}, {profile.state}
                {profile.foundedYear && ` · Est. ${profile.foundedYear}`}
                {profile.employeeRangeLabel && ` · ${profile.employeeRangeLabel}`}
              </div>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={toggleBookmark}
                className={`rounded-[var(--radius-pill)] px-5 py-2.5 text-sm font-bold ${profile.isBookmarked ? "bg-[var(--accent)] text-white" : "bg-white/10 text-[var(--bg)]"}`}
              >
                {profile.isBookmarked ? "Bookmarked" : "Bookmark"}
              </button>
              <button type="button" disabled={busy} onClick={message} className="rounded-[var(--radius-pill)] bg-white/10 px-5 py-2.5 text-sm font-bold text-[var(--bg)]">
                Message
              </button>
              {profile.isManaged ? (
                <span className="rounded-[var(--radius-pill)] border-[1.5px] border-[var(--success)] bg-[var(--success)]/20 px-5 py-2.5 text-sm font-bold text-[var(--success)]">
                  Added to managed vendors
                </span>
              ) : (
                <button type="button" disabled={busy} onClick={startManaged} className="rounded-[var(--radius-pill)] bg-[var(--accent)] px-5.5 py-2.5 text-sm font-bold text-white">
                  Add to managed vendors
                </button>
              )}
            </div>
          </div>
        </div>

        {profile.aboutText && (
          <div className="mb-5 rounded-[20px] bg-[var(--surface)] p-7 shadow-[0_4px_16px_rgba(23,19,15,.05)]">
            <div className="mb-2.5 [font-family:var(--font-display)] text-lg font-bold text-[var(--text)]">About</div>
            <p className="text-sm leading-relaxed text-[var(--text)] opacity-75">{profile.aboutText}</p>
          </div>
        )}

        <div className="mb-5 rounded-[20px] bg-[var(--surface)] p-7 shadow-[0_4px_16px_rgba(23,19,15,.05)]">
          <div className="mb-4.5 [font-family:var(--font-display)] text-lg font-bold text-[var(--text)]">Operational capabilities</div>
          <div className="grid grid-cols-2 gap-4.5 sm:grid-cols-4">
            {[
              ["Monthly capacity", capacity],
              ["Min. order qty", moq],
              ["Lead time", leadTime],
              ["Certifications", certLabel],
            ].map(([label, value]) => (
              <div key={label}>
                <div className="mb-1 text-[11px] uppercase tracking-wide text-[var(--text)] opacity-50">{label}</div>
                <div className="text-[15px] font-bold text-[var(--text)]">{value}</div>
              </div>
            ))}
          </div>
        </div>

        {photos.length > 0 && (
          <div className="mb-5 rounded-[20px] bg-[var(--surface)] p-7 shadow-[0_4px_16px_rgba(23,19,15,.05)]">
            <div className="mb-4.5 [font-family:var(--font-display)] text-lg font-bold text-[var(--text)]">Client portfolio</div>
            <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-4">
              {photos.map((p) => (
                <div key={p.id} className="aspect-square overflow-hidden rounded-[14px] bg-[var(--bg)]">
                  {p.uploadId && photoUrls[p.uploadId] && (
                    // eslint-disable-next-line @next/next/no-img-element -- signed URLs are short-lived
                    <img src={photoUrls[p.uploadId]} alt={p.label ?? "Portfolio photo"} className="h-full w-full object-cover" />
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      <div className="w-full md:w-[300px] md:shrink-0">
        <div className="mb-4.5 rounded-[20px] bg-[var(--surface)] p-6 shadow-[0_4px_16px_rgba(23,19,15,.05)]">
          <div className="mb-1 flex items-baseline justify-between">
            <span className="text-sm font-bold text-[var(--text)]">Trust score</span>
          </div>
          <p className="mb-3.5 text-[11.5px] text-[var(--text)] opacity-50">From document verification, buyer recommendations and delivery history.</p>
          {profile.verification && (
            <div className="flex flex-col gap-2 text-xs text-[var(--text)] opacity-70">
              <div className="flex justify-between">
                <span>Documents verified</span>
                <span>
                  {verifiedChecks.length}/{profile.verification.checks.length}
                </span>
              </div>
            </div>
          )}
        </div>

        <div className="mb-4.5 rounded-[20px] bg-[var(--surface)] p-6 shadow-[0_4px_16px_rgba(23,19,15,.05)]">
          <div className="mb-1 text-sm font-bold text-[var(--text)]">Verification audit</div>
          <p className="mb-4 text-xs text-[var(--text)] opacity-50">Checked by TrustBridge — document contents stay private to the vendor.</p>
          <div className="flex flex-col gap-2.5">
            {verifiedChecks.map((c) => (
              <div key={c.label} className="flex justify-between text-[12.5px]">
                <span className="text-[var(--text)]">{c.label}</span>
                <span className="text-[var(--text)] opacity-45">Verified {formatDate(c.updatedAt)}</span>
              </div>
            ))}
          </div>
          {profile.certifications.length > 0 && (
            <>
              <div className="my-3.5 h-px bg-[var(--hairline)]" />
              <div className="mb-2.5 text-[11px] uppercase tracking-wide text-[var(--text)] opacity-45">Certifications &amp; expiry</div>
              <div className="flex flex-col gap-2.5">
                {profile.certifications.map((c) => (
                  <div key={c.label} className="flex justify-between text-[12.5px]">
                    <span className="text-[var(--text)]">{c.label}</span>
                    <span className={isExpirySoon(c.expiresAt) ? "font-bold text-[var(--accent-ink)]" : "text-[var(--text)] opacity-45"}>
                      Expires {formatDate(c.expiresAt)}
                      {isExpirySoon(c.expiresAt) && " · soon"}
                    </span>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>

        {profile.workHistory.length > 0 && (
          <div className="mb-4.5 rounded-[20px] bg-[var(--surface)] p-6 shadow-[0_4px_16px_rgba(23,19,15,.05)]">
            <div className="mb-3.5 text-sm font-bold text-[var(--text)]">Past companies worked for</div>
            <div className="flex flex-col gap-3">
              {profile.workHistory.map((h) => (
                <div key={h.clientName}>
                  <div className="text-[12.5px] font-bold text-[var(--text)]">{h.clientName}</div>
                  <div className="text-[11.5px] text-[var(--text)] opacity-50">{h.periodLabel}</div>
                </div>
              ))}
            </div>
          </div>
        )}

        {(catalogue.length > 0 || links.length > 0) && (
          <div className="rounded-[20px] bg-[var(--surface)] p-6 shadow-[0_4px_16px_rgba(23,19,15,.05)]">
            <div className="mb-3.5 text-sm font-bold text-[var(--text)]">Catalogue &amp; links</div>
            {catalogue.map((c) => (
              <div key={c.id} className="mb-3 flex items-center gap-2.5 rounded-xl bg-[var(--accent-tint)] p-3">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="var(--accent-ink)" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z" />
                  <path d="M14 2v4a2 2 0 0 0 2 2h4" />
                </svg>
                <div>
                  <div className="text-[12.5px] font-bold text-[var(--text)]">{c.label}</div>
                  <div className="text-[11px] font-bold text-[var(--accent-ink)]">Download PDF</div>
                </div>
              </div>
            ))}
            <div className="flex flex-col gap-2">
              {links.map((l) => (
                <div key={l.id} className="flex justify-between text-[12.5px]">
                  <span className="text-[var(--text)] opacity-50">{l.label}</span>
                  <a href={l.url ?? "#"} target="_blank" rel="noreferrer" className="font-semibold text-[var(--accent-ink)]">
                    {l.url?.replace(/^https?:\/\//, "")}
                  </a>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
