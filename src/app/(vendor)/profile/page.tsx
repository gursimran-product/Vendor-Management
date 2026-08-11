"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Banner, Button, EmptyState, Field, Input, Select, Textarea, StatusChip } from "@/ui/primitives";
import { trpc } from "@/ui/lib/trpc-client";
import type { StatusValue } from "@/ui/status-tone";

interface TrustComponent {
  label: string;
  score: number;
  max: number;
}

const QUANTITY_UNITS = [
  { value: "pcs", label: "pcs" },
  { value: "yds", label: "yds" },
  { value: "units", label: "units" },
  { value: "kg", label: "kg" },
  { value: "sets", label: "sets" },
];

interface MyProfile {
  companyId: string;
  name: string;
  city: string | null;
  state: string | null;
  categories: string[];
  publishedAt: string | null;
  aboutText: string | null;
  foundedYear: number | null;
  employeeRangeLabel: string | null;
  monthlyCapacityQty: number | null;
  monthlyCapacityUnit: string | null;
  moqQty: number | null;
  moqUnit: string | null;
  leadTimeMinDays: number | null;
  leadTimeMaxDays: number | null;
  verification: { status: "in_review" | "approved" | "rejected"; submittedAt: string; decidedAt: string | null; checks: { documentType: string; label: string; status: string }[] } | null;
  trustScore: { total: number; components: TrustComponent[] };
  shareUrl: string | null;
}

const CASE_STATUS_LABEL: Record<string, string> = {
  in_review: "Verification in progress",
  approved: "Verified",
  rejected: "Changes requested",
};

// V6, desktop pass. Client portfolio / past-work sections link out to
// /portfolio (V7 owns editing) rather than duplicating that UI here —
// matches the mockup's own "Manage portfolio →" pattern on this screen.
export default function TrustProfilePage() {
  const [profile, setProfile] = useState<MyProfile | null | undefined>(undefined);
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);

  const [aboutText, setAboutText] = useState("");
  const [foundedYear, setFoundedYear] = useState("");
  const [employeeRangeLabel, setEmployeeRangeLabel] = useState("");
  const [monthlyCapacityQty, setMonthlyCapacityQty] = useState("");
  const [monthlyCapacityUnit, setMonthlyCapacityUnit] = useState("pcs");
  const [moqQty, setMoqQty] = useState("");
  const [moqUnit, setMoqUnit] = useState("pcs");
  const [leadTimeMinDays, setLeadTimeMinDays] = useState("");
  const [leadTimeMaxDays, setLeadTimeMaxDays] = useState("");
  const [savingProfile, setSavingProfile] = useState(false);
  const [savedProfile, setSavedProfile] = useState(false);

  async function load() {
    const res = (await trpc.profile.myProfile.query()) as MyProfile;
    setProfile(res);
    setAboutText(res.aboutText ?? "");
    setFoundedYear(res.foundedYear?.toString() ?? "");
    setEmployeeRangeLabel(res.employeeRangeLabel ?? "");
    setMonthlyCapacityQty(res.monthlyCapacityQty?.toString() ?? "");
    setMonthlyCapacityUnit(res.monthlyCapacityUnit ?? "pcs");
    setMoqQty(res.moqQty?.toString() ?? "");
    setMoqUnit(res.moqUnit ?? "pcs");
    setLeadTimeMinDays(res.leadTimeMinDays?.toString() ?? "");
    setLeadTimeMaxDays(res.leadTimeMaxDays?.toString() ?? "");
  }

  useEffect(() => {
    load();
  }, []);

  async function handleSaveOperationalProfile(event: React.FormEvent) {
    event.preventDefault();
    setSavingProfile(true);
    setSavedProfile(false);
    try {
      await trpc.profile.updateOperationalProfile.mutate({
        aboutText: aboutText.trim() || undefined,
        foundedYear: foundedYear ? Number(foundedYear) : undefined,
        employeeRangeLabel: employeeRangeLabel.trim() || undefined,
        monthlyCapacityQty: monthlyCapacityQty ? Number(monthlyCapacityQty) : undefined,
        monthlyCapacityUnit: monthlyCapacityQty ? (monthlyCapacityUnit as "pcs" | "yds" | "units" | "kg" | "sets") : undefined,
        moqQty: moqQty ? Number(moqQty) : undefined,
        moqUnit: moqQty ? (moqUnit as "pcs" | "yds" | "units" | "kg" | "sets") : undefined,
        leadTimeMinDays: leadTimeMinDays ? Number(leadTimeMinDays) : undefined,
        leadTimeMaxDays: leadTimeMaxDays ? Number(leadTimeMaxDays) : undefined,
      });
      await load();
      setSavedProfile(true);
      setTimeout(() => setSavedProfile(false), 2500);
    } finally {
      setSavingProfile(false);
    }
  }

  async function handleShare() {
    setBusy(true);
    try {
      const { token } = await trpc.profile.createShareLink.mutate();
      await load();
      const url = `${window.location.origin}/p/${token}`;
      await navigator.clipboard.writeText(url).catch(() => {});
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } finally {
      setBusy(false);
    }
  }

  if (profile === undefined) return <p className="p-6 text-sm text-[var(--text)] opacity-60">Loading…</p>;
  if (profile === null) return null;

  const isPublished = Boolean(profile.publishedAt);

  return (
    <div className="flex flex-col gap-6 p-6">
      {!isPublished && (
        <Banner tone="info">
          Profile is pending verification — buyers won&apos;t see it until every required check clears.{" "}
          <Link href="/verification" className="font-medium underline">
            View status
          </Link>
        </Banner>
      )}

      <div className="flex flex-col gap-6 md:flex-row">
        <div className="min-w-0 flex-1 rounded-[var(--radius)] border border-[var(--hairline)] p-6">
          <div className="flex items-start justify-between gap-4">
            <div>
              <div className="flex items-center gap-3">
                <h1 className="[font-family:var(--font-display)] text-2xl font-semibold text-[var(--text)]">{profile.name}</h1>
                {profile.verification && (
                  <StatusChip
                    status={profile.verification.status as StatusValue}
                    label={CASE_STATUS_LABEL[profile.verification.status] ?? profile.verification.status}
                  />
                )}
              </div>
              <div className="mt-2 flex flex-wrap gap-2">
                {profile.categories.map((c) => (
                  <span key={c} className="rounded-[var(--radius)] bg-[var(--surface)] px-2.5 py-1 text-xs text-[var(--text)] opacity-80">
                    {c.replace(/_/g, " ")}
                  </span>
                ))}
              </div>
              {profile.city && <p className="mt-2 text-sm text-[var(--text)] opacity-65">{profile.city}, {profile.state}</p>}
            </div>
            <div className="flex shrink-0 gap-2">
              <Button variant="secondary" size="sm" onClick={handleShare} disabled={busy}>
                {copied ? "Link copied" : "Share profile"}
              </Button>
            </div>
          </div>
          {profile.shareUrl && (
            <p className="mt-3 border-t border-[var(--hairline)] pt-3 text-xs text-[var(--text)] opacity-55">
              Public link: <span className="font-mono">{profile.shareUrl}</span>
            </p>
          )}

          <form onSubmit={handleSaveOperationalProfile} className="mt-6 flex flex-col gap-5 border-t border-[var(--hairline)] pt-5">
            <div>
              <h2 className="mb-2 [font-family:var(--font-display)] text-lg font-semibold text-[var(--text)]">About</h2>
              <Textarea
                aria-label="About your company"
                rows={3}
                maxLength={2000}
                placeholder="What does your company make, and for whom?"
                value={aboutText}
                onChange={(e) => setAboutText(e.target.value)}
              />
            </div>

            <div>
              <h2 className="mb-3 [font-family:var(--font-display)] text-lg font-semibold text-[var(--text)]">Operational capabilities</h2>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <Field label="Founded year" htmlFor="foundedYear">
                  <Input id="foundedYear" type="number" min={1900} max={2100} value={foundedYear} onChange={(e) => setFoundedYear(e.target.value)} />
                </Field>
                <Field label="Employees" htmlFor="employeeRangeLabel">
                  <Input id="employeeRangeLabel" placeholder="e.g. 120–250" value={employeeRangeLabel} onChange={(e) => setEmployeeRangeLabel(e.target.value)} />
                </Field>
                <Field label="Monthly capacity" htmlFor="monthlyCapacityQty">
                  <div className="flex gap-1.5">
                    <Input id="monthlyCapacityQty" type="number" min={1} value={monthlyCapacityQty} onChange={(e) => setMonthlyCapacityQty(e.target.value)} />
                    <Select id="monthlyCapacityUnit" value={monthlyCapacityUnit} onValueChange={setMonthlyCapacityUnit} options={QUANTITY_UNITS} />
                  </div>
                </Field>
                <Field label="Min. order qty" htmlFor="moqQty">
                  <div className="flex gap-1.5">
                    <Input id="moqQty" type="number" min={1} value={moqQty} onChange={(e) => setMoqQty(e.target.value)} />
                    <Select id="moqUnit" value={moqUnit} onValueChange={setMoqUnit} options={QUANTITY_UNITS} />
                  </div>
                </Field>
                <Field label="Lead time, min days" htmlFor="leadTimeMinDays">
                  <Input id="leadTimeMinDays" type="number" min={1} value={leadTimeMinDays} onChange={(e) => setLeadTimeMinDays(e.target.value)} />
                </Field>
                <Field label="Lead time, max days" htmlFor="leadTimeMaxDays">
                  <Input id="leadTimeMaxDays" type="number" min={1} value={leadTimeMaxDays} onChange={(e) => setLeadTimeMaxDays(e.target.value)} />
                </Field>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <Button type="submit" variant="secondary" size="sm" disabled={savingProfile}>
                {savingProfile ? "Saving…" : "Save"}
              </Button>
              {savedProfile && <span className="text-xs text-[var(--text)] opacity-60">Saved — this is what buyers see on your profile.</span>}
            </div>
          </form>

          <div className="mt-6 border-t border-[var(--hairline)] pt-5">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="[font-family:var(--font-display)] text-lg font-semibold text-[var(--text)]">Client portfolio</h2>
              <Link href="/portfolio" className="text-sm font-medium text-[var(--accent)]">
                Manage portfolio &rarr;
              </Link>
            </div>
            <p className="text-sm text-[var(--text)] opacity-60">Photos, catalogue files and past companies live on the Portfolio page.</p>
          </div>
        </div>

        <div className="flex w-full flex-col gap-4 md:w-72 md:shrink-0">
          <div className="rounded-[var(--radius)] border border-[var(--hairline)] p-5">
            <div className="mb-1 flex items-baseline justify-between">
              <span className="text-sm font-semibold text-[var(--text)]">Trust score</span>
              <span className="[font-family:var(--font-display)] text-xl font-semibold text-[var(--accent)]">
                {profile.trustScore.total}
                <span className="[font-family:var(--font-body)] text-xs font-normal opacity-50"> /100</span>
              </span>
            </div>
            <p className="mb-3 text-xs text-[var(--text)] opacity-55">Improves with verification, buyer recommendations and delivery history.</p>
            <div className="flex flex-col gap-2">
              {profile.trustScore.components.map((c) => (
                <div key={c.label}>
                  <div className="mb-1 flex justify-between text-xs">
                    <span className="text-[var(--text)]">{c.label}</span>
                    <span className="text-[var(--text)] opacity-60">
                      {c.score}/{c.max}
                    </span>
                  </div>
                  <div className="h-1 bg-[var(--hairline)]">
                    <div className="h-full bg-[var(--accent)]" style={{ width: `${(c.score / c.max) * 100}%` }} />
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-[var(--radius)] border border-[var(--hairline)] p-5">
            <h3 className="mb-3 text-sm font-semibold text-[var(--text)]">Verified documents</h3>
            {profile.verification && profile.verification.checks.some((c) => c.status === "verified") ? (
              <div className="flex flex-col gap-2">
                {profile.verification.checks
                  .filter((c) => c.status === "verified")
                  .map((c) => (
                    <div key={c.documentType} className="flex justify-between text-sm text-[var(--text)]">
                      <span>{c.label}</span>
                      <span className="text-[var(--accent)]">✓</span>
                    </div>
                  ))}
              </div>
            ) : (
              <EmptyState title="None yet" description="Verified documents appear here once checks clear." />
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
