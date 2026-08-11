"use client";

import { useEffect, useState } from "react";
import { use } from "react";
import { EmptyState, StatusChip } from "@/ui/primitives";
import { trpc } from "@/ui/lib/trpc-client";
import type { StatusValue } from "@/ui/status-tone";

interface SharedProfile {
  name: string;
  city: string;
  state: string;
  categories: string[];
  verification: { status: string; decidedAt: string | null; checks: { label: string; status: string }[] } | null;
}

// The `/p/<token>` landing a buyer reaches from a "Share profile" link.
// Same privacy shape as B3 (§3.1) — outcomes and dates only, no login
// required. Not the full B3 layout (no bookmark/message actions, since
// there's no buyer session here) — a read-only trust summary.
export default function SharedProfilePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = use(params);
  const [profile, setProfile] = useState<SharedProfile | null | undefined>(undefined);
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    trpc.public.sharedProfile
      .query({ token })
      .then((res) => setProfile(res as SharedProfile))
      .catch(() => setNotFound(true));
  }, [token]);

  if (notFound) {
    return <EmptyState title="Link not found" description="This share link is invalid, expired, or the profile isn't published yet." />;
  }
  if (profile === undefined) return <p className="text-sm text-[var(--text)] opacity-60">Loading…</p>;
  if (profile === null) return null;

  return (
    <div className="flex flex-col gap-6">
      <div>
        <p className="text-xs font-medium uppercase tracking-wide text-[var(--accent)]">Verified vendor profile</p>
        <h1 className="mt-1 [font-family:var(--font-display)] text-3xl font-semibold text-[var(--text)]">{profile.name}</h1>
        <p className="mt-1 text-sm text-[var(--text)] opacity-65">
          {profile.city}, {profile.state}
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        {profile.categories.map((c) => (
          <span key={c} className="rounded-[var(--radius)] bg-[var(--surface)] px-3 py-1 text-xs text-[var(--text)] opacity-80">
            {c.replace(/_/g, " ")}
          </span>
        ))}
      </div>

      {profile.verification ? (
        <div className="rounded-[var(--radius)] border border-[var(--hairline)] p-5">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="[font-family:var(--font-display)] text-lg font-semibold text-[var(--text)]">Verification</h2>
            <StatusChip status={profile.verification.status as StatusValue} label="Verified" />
          </div>
          <div className="flex flex-col gap-2">
            {profile.verification.checks.map((c) => (
              <div key={c.label} className="flex items-center justify-between text-sm">
                <span className="text-[var(--text)]">{c.label}</span>
                <StatusChip status={c.status as StatusValue} label={c.status === "verified" ? "Verified" : c.status} />
              </div>
            ))}
          </div>
          <p className="mt-4 text-xs text-[var(--text)] opacity-50">
            Documents and bank details are never shown — buyers see verification outcomes and dates only.
          </p>
        </div>
      ) : (
        <EmptyState title="Verification in progress" description="This vendor hasn't completed verification yet." />
      )}
    </div>
  );
}
