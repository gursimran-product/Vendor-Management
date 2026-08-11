"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { Button, StatusChip, EmptyState } from "@/ui/primitives";
import { trpc } from "@/ui/lib/trpc-client";
import { CATEGORY_LABEL } from "@/core/vendor-categories";
import type { VendorCategory } from "@/core/verification/requirements";
import type { StatusValue } from "@/ui/status-tone";

interface VendorProfile {
  companyId: string;
  name: string;
  city: string;
  state: string;
  categories: VendorCategory[];
  verification: {
    status: "in_review" | "approved" | "rejected";
    decidedAt: string | null;
    submittedAt: string;
    checks: { label: string; status: "pending" | "verified" | "failed" }[];
  } | null;
  isBookmarked: boolean;
  isManaged: boolean;
}

const CASE_STATUS_LABEL: Record<string, string> = { in_review: "Under review", approved: "Verified", rejected: "Changes requested" };

// B3/B3b, demo-light: outcomes and dates only (§3.1) — no document
// viewer, no bank block, because the query behind this page never
// fetches either. Portfolio/work-history/trust-score breakdown are
// Phase-1-full/Phase-3-full scope, not built this session.
export default function VendorProfilePage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const [profile, setProfile] = useState<VendorProfile | null | undefined>(undefined);
  const [busy, setBusy] = useState(false);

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

  if (profile === undefined) return <p className="p-6 text-sm text-[var(--text)] opacity-60">Loading…</p>;
  if (profile === null) {
    return (
      <div className="p-6">
        <EmptyState title="Vendor not found" description="This vendor may not be published yet." />
      </div>
    );
  }

  const verifiedCount = profile.verification?.checks.filter((c) => c.status === "verified").length ?? 0;

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6 p-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="font-[var(--font-heading)] text-3xl font-semibold text-[var(--text)]">{profile.name}</h1>
          <p className="mt-1 text-sm text-[var(--text)] opacity-70">
            {profile.city}, {profile.state}
          </p>
          <p className="mt-2 text-xs text-[var(--text)] opacity-60">{profile.categories.map((c) => CATEGORY_LABEL[c]).join(" · ")}</p>
        </div>
        {profile.verification && (
          <StatusChip status={profile.verification.status as StatusValue} label={CASE_STATUS_LABEL[profile.verification.status] ?? profile.verification.status} />
        )}
      </div>

      <div className="flex gap-3">
        <Button variant={profile.isBookmarked ? "primary" : "secondary"} disabled={busy} onClick={toggleBookmark}>
          {profile.isBookmarked ? "Bookmarked" : "Bookmark"}
        </Button>
        <Button variant={profile.isManaged ? "primary" : "secondary"} disabled={busy || profile.isManaged} onClick={startManaged}>
          {profile.isManaged ? "Working with this vendor" : "Start working with"}
        </Button>
        {profile.isManaged && (
          <Button variant="secondary" disabled={busy} onClick={message}>
            Message
          </Button>
        )}
        {profile.isManaged && (
          <Button variant="secondary" asChild>
            <Link href={`/disputes?vendor=${profile.companyId}`}>Raise a dispute</Link>
          </Button>
        )}
      </div>

      {profile.verification && (
        <div>
          <h2 className="font-[var(--font-heading)] text-lg font-semibold text-[var(--text)]">
            Verification — {verifiedCount} of {profile.verification.checks.length} checks
          </h2>
          <div className="mt-3 flex flex-col gap-2">
            {profile.verification.checks.map((check) => (
              <div key={check.label} className="flex items-center justify-between rounded-[var(--radius)] border border-[var(--hairline)] px-4 py-3">
                <span className="text-sm text-[var(--text)]">{check.label}</span>
                <StatusChip
                  status={check.status as StatusValue}
                  label={check.status === "verified" ? "Verified" : check.status === "failed" ? "Rejected" : "Pending"}
                />
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
