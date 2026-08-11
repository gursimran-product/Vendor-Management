"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { Button, Textarea, StatusChip, Banner, EmptyState } from "@/ui/primitives";
import { trpc } from "@/ui/lib/trpc-client";
import type { StatusValue } from "@/ui/status-tone";

interface Dispute {
  id: string;
  orderReference: string;
  category: string;
  description: string;
  status: "awaiting_vendor_response" | "ready_for_decision" | "resolved" | "withdrawn";
  response: string | null;
  outcome: string | null;
  reasoning: string | null;
}

const STATUS_LABEL: Record<string, string> = {
  awaiting_vendor_response: "Awaiting vendor response",
  ready_for_decision: "Under review",
  resolved: "Resolved",
  withdrawn: "Withdrawn",
};

// B8 + vendor detail (no mockup, OI-6) sharing one component: the
// asymmetric-visibility rule means a buyer's `dispute.response` is null
// here until resolved (enforced server-side in disputes.ts, not by
// hiding a field client-side) — this page never has to know which
// account type it's rendering for to get that right.
export default function DisputeDetailPage() {
  const params = useParams<{ id: string }>();
  const [accountType, setAccountType] = useState<"vendor" | "buyer" | null>(null);
  const [dispute, setDispute] = useState<Dispute | null | undefined>(undefined);
  const [responseDraft, setResponseDraft] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function load() {
    try {
      const session = await trpc.auth.session.query();
      setAccountType(session.accountType as "vendor" | "buyer" | null);
      const result = await trpc.disputes.getDispute.query({ disputeId: params.id });
      setDispute(result as Dispute);
    } catch {
      setDispute(null);
    }
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params.id]);

  async function submitResponse(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setBusy(true);
    try {
      await trpc.disputes.respond.mutate({ disputeId: params.id, response: responseDraft });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setBusy(false);
    }
  }

  async function withdraw() {
    setBusy(true);
    try {
      await trpc.disputes.withdraw.mutate({ disputeId: params.id });
      await load();
    } finally {
      setBusy(false);
    }
  }

  if (dispute === undefined) return <p className="p-6 text-sm text-[var(--text)] opacity-60">Loading…</p>;
  if (dispute === null) {
    return (
      <div className="p-6">
        <EmptyState title="Dispute not found" />
      </div>
    );
  }

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-6 p-6">
      <div className="flex items-center justify-between">
        <h1 className="[font-family:var(--font-display)] text-2xl font-semibold text-[var(--text)]">{dispute.orderReference}</h1>
        <StatusChip status={dispute.status as StatusValue} label={STATUS_LABEL[dispute.status] ?? dispute.status} />
      </div>
      <p className="text-xs uppercase text-[var(--text)] opacity-60">{dispute.category}</p>

      <div>
        <h2 className="text-sm font-medium text-[var(--text)] opacity-70">Buyer&apos;s claim</h2>
        <p className="mt-1 text-sm text-[var(--text)]">{dispute.description}</p>
      </div>

      {accountType === "buyer" && dispute.status === "awaiting_vendor_response" && (
        <Banner tone="info">Waiting for the vendor to respond. Their response is not shown until the dispute is resolved.</Banner>
      )}

      {accountType === "vendor" && dispute.status === "awaiting_vendor_response" && (
        <form onSubmit={submitResponse} className="flex flex-col gap-3">
          <h2 className="text-sm font-medium text-[var(--text)]">Your response</h2>
          <Textarea required minLength={20} maxLength={5000} rows={5} value={responseDraft} onChange={(e) => setResponseDraft(e.target.value)} />
          {error && <Banner tone="attention">{error}</Banner>}
          <Button type="submit" disabled={busy}>
            {busy ? "Submitting…" : "Submit response"}
          </Button>
        </form>
      )}

      {dispute.response && dispute.status !== "awaiting_vendor_response" && (
        <div>
          <h2 className="text-sm font-medium text-[var(--text)] opacity-70">Vendor&apos;s response</h2>
          <p className="mt-1 text-sm text-[var(--text)]">{dispute.response}</p>
        </div>
      )}

      {dispute.status === "resolved" && (
        <Banner tone="info">
          <div>
            <p className="font-medium">Decision: {dispute.outcome}</p>
            <p className="mt-1">{dispute.reasoning}</p>
          </div>
        </Banner>
      )}

      {accountType === "buyer" && dispute.status === "awaiting_vendor_response" && (
        <Button variant="secondary" disabled={busy} onClick={withdraw}>
          Withdraw dispute
        </Button>
      )}
    </div>
  );
}
