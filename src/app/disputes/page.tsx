"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { EmptyState } from "@/ui/primitives";
import { trpc } from "@/ui/lib/trpc-client";
import { disputeStatusLabel, type DisputeStatus } from "@/core/disputes/status-label";

interface DisputeRow {
  id: string;
  orderReference: string;
  category: string;
  status: DisputeStatus;
  outcome: string | null;
  createdAt: Date;
  counterpartyName: string;
}

const CATEGORY_LABEL: Record<string, string> = {
  quality: "Quality — below spec",
  delivery: "Delivery",
  payment: "Payment",
  other: "Other",
};

function statusBadgeClass(status: DisputeStatus): string {
  if (status === "resolved") return "bg-[var(--success)] text-white";
  if (status === "withdrawn") return "bg-[var(--neutral-bg,var(--muted-chip-bg))] text-[var(--muted-text,var(--muted-chip-text))]";
  if (status === "ready_for_decision") return "bg-[var(--dark-surface,var(--alert))] text-white";
  return "border border-[var(--hairline)] text-[var(--text)] opacity-70";
}

function formatDate(value: Date): string {
  return new Date(value).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
}

// B7, desktop pass — a plain table of disputes, matching the mockup
// exactly now that raising one lives in B5's modal on /working-with
// (nothing links to this page's old inline form anymore). Vendor
// dispute screens have no mockup (OI-6) but share this component —
// disputeStatusLabel's audience split is what actually makes the
// vendor/buyer difference real instead of cosmetic.
export default function DisputesPage() {
  const [accountType, setAccountType] = useState<"vendor" | "buyer" | null>(null);
  const [disputes, setDisputes] = useState<DisputeRow[] | null>(null);

  useEffect(() => {
    trpc.auth.session.query().then((s) => setAccountType(s.accountType as "vendor" | "buyer" | null));
    trpc.disputes.listMine.query().then((rows) => setDisputes(rows as DisputeRow[]));
  }, []);

  if (disputes === null || accountType === null) return <p className="p-6 text-sm text-[var(--text)] opacity-60">Loading…</p>;

  const isBuyer = accountType === "buyer";

  return (
    <div className={isBuyer ? "mx-auto max-w-[1060px] px-6 py-10 sm:px-12" : "mx-auto flex max-w-3xl flex-col gap-6 p-6"}>
      <div className={isBuyer ? "mb-6" : ""}>
        <h1 className={isBuyer ? "mb-1.5 [font-family:var(--font-display)] text-[32px] font-black text-[var(--text)]" : "[font-family:var(--font-display)] text-2xl font-semibold text-[var(--text)]"}>
          Disputes
        </h1>
        {isBuyer && (
          <p className="text-[13.5px] text-[var(--text)] opacity-55">Raised from a vendor&apos;s profile. Our team mediates using the evidence both sides submit.</p>
        )}
      </div>

      {disputes.length === 0 ? (
        <EmptyState title="No disputes" description="Disputes you raise or that are raised against you appear here." />
      ) : isBuyer ? (
        <div className="overflow-x-auto rounded-[20px] bg-[var(--surface)] shadow-[0_4px_16px_rgba(23,19,15,.05)]">
          <table className="w-full min-w-[560px] border-collapse text-[13.5px]">
            <thead>
              <tr>
                <th className="border-b border-[var(--hairline)] px-5 py-4 text-left text-[11px] uppercase tracking-wide text-[var(--text)] opacity-45">Vendor</th>
                <th className="border-b border-[var(--hairline)] px-5 py-4 text-left text-[11px] uppercase tracking-wide text-[var(--text)] opacity-45">Category</th>
                <th className="border-b border-[var(--hairline)] px-5 py-4 text-left text-[11px] uppercase tracking-wide text-[var(--text)] opacity-45">Raised</th>
                <th className="border-b border-[var(--hairline)] px-5 py-4 text-left text-[11px] uppercase tracking-wide text-[var(--text)] opacity-45">Status</th>
                <th className="border-b border-[var(--hairline)] px-5 py-4" />
              </tr>
            </thead>
            <tbody>
              {disputes.map((d) => (
                <tr key={d.id} className="border-b border-[var(--hairline)] last:border-b-0">
                  <td className="px-5 py-4 [font-family:var(--font-display)] font-bold text-[var(--text)]">{d.counterpartyName}</td>
                  <td className="px-5 py-4 text-[var(--text)] opacity-70">{CATEGORY_LABEL[d.category] ?? d.category}</td>
                  <td className="px-5 py-4 text-[var(--text)] opacity-70">{formatDate(d.createdAt)}</td>
                  <td className="px-5 py-4">
                    <span className={`rounded-[999px] px-3 py-1 text-[11px] font-bold ${statusBadgeClass(d.status)}`}>
                      {disputeStatusLabel(d.status, "buyer")}
                    </span>
                  </td>
                  <td className="px-5 py-4 text-right">
                    <Link href={`/disputes/${d.id}`} className="text-xs font-bold text-[var(--accent-ink)]">
                      View &rarr;
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          {disputes.map((d) => (
            <Link key={d.id} href={`/disputes/${d.id}`} className="flex items-center justify-between rounded-[var(--radius)] border border-[var(--hairline)] px-4 py-3">
              <div>
                <p className="text-sm font-medium text-[var(--text)]">
                  {d.orderReference} — {d.counterpartyName}
                </p>
                <p className="text-xs text-[var(--text)] opacity-60">{CATEGORY_LABEL[d.category] ?? d.category}</p>
              </div>
              <span className="rounded-[var(--radius)] border border-[var(--hairline)] px-2.5 py-1 text-xs font-medium text-[var(--text)]">
                {disputeStatusLabel(d.status, "vendor")}
              </span>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
