"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { EmptyState, StatusChip, ProgressBar, Banner, Button } from "@/ui/primitives";
import { trpc } from "@/ui/lib/trpc-client";
import type { StatusValue } from "@/ui/status-tone";

interface CaseStatus {
  status: "in_review" | "approved" | "rejected";
  reason: string | null;
  submittedAt: string;
  decidedAt: string | null;
  checks: { documentType: string; label: string; status: "pending" | "verified" | "failed" }[];
}

const CASE_STATUS_LABEL: Record<CaseStatus["status"], string> = {
  in_review: "Under review",
  approved: "Verified",
  rejected: "Changes requested",
};

// V5, demo-light: "N of M checks complete" + per-check rows. Polls every
// 5s while the tab is visible — the real focus-gated 5s poll (T-1.9) is
// the one bit of that task's realtime behaviour kept for this session.
export default function VerificationPage() {
  const [data, setData] = useState<CaseStatus | null | undefined>(undefined);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      const result = await trpc.onboarding.status.query();
      if (!cancelled) setData(result as CaseStatus | null);
    }
    load();
    const interval = setInterval(() => {
      if (document.visibilityState === "visible") load();
    }, 5000);
    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, []);

  if (data === undefined) return <p className="p-6 text-sm text-[var(--text)] opacity-60">Loading…</p>;

  if (data === null) {
    return (
      <div className="p-6">
        <EmptyState
          title="No submission yet"
          description="Complete onboarding to submit your company for verification."
          action={
            <Button asChild>
              <Link href="/onboarding/business">Start onboarding</Link>
            </Button>
          }
        />
      </div>
    );
  }

  const verifiedCount = data.checks.filter((c) => c.status === "verified").length;

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-6 p-6">
      <div>
        <div className="mb-2 flex items-center justify-between">
          <h1 className="[font-family:var(--font-display)] text-2xl font-semibold text-[var(--text)]">Verification status</h1>
          <StatusChip status={data.status as StatusValue} label={CASE_STATUS_LABEL[data.status]} />
        </div>
        <p className="text-sm text-[var(--text)] opacity-70">
          {verifiedCount} of {data.checks.length} checks complete
        </p>
        <ProgressBar
          value={verifiedCount}
          max={data.checks.length}
          label={`${verifiedCount} of ${data.checks.length} checks complete`}
          className="mt-2"
        />
      </div>

      {data.status === "rejected" && data.reason && (
        <Banner tone="attention">
          <div>
            <p className="font-medium">Changes requested</p>
            <p className="mt-1">{data.reason}</p>
            <Link href="/onboarding/documents" className="mt-2 inline-block underline">
              Re-upload documents
            </Link>
          </div>
        </Banner>
      )}

      <div className="flex flex-col gap-2">
        {data.checks.map((check) => (
          <div
            key={check.documentType}
            className="flex items-center justify-between rounded-[var(--radius)] border border-[var(--hairline)] px-4 py-3"
          >
            <span className="text-sm text-[var(--text)]">{check.label}</span>
            <StatusChip status={check.status as StatusValue} label={check.status === "verified" ? "Verified" : check.status === "failed" ? "Rejected" : "Pending"} />
          </div>
        ))}
      </div>

      {data.status === "approved" && (
        <Banner tone="info">Your profile is live and visible to buyers.</Banner>
      )}
    </div>
  );
}
