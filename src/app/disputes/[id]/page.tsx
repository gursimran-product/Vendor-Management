"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { Button, Textarea, Banner, EmptyState } from "@/ui/primitives";
import { trpc } from "@/ui/lib/trpc-client";
import { disputeStatusLabel, type DisputeStatus } from "@/core/disputes/status-label";

interface Dispute {
  id: string;
  orderReference: string;
  category: string;
  description: string;
  status: DisputeStatus;
  response: string | null;
  outcome: string | null;
  reasoning: string | null;
  createdAt: Date;
  respondedAt: Date | null;
  decidedAt: Date | null;
  counterpartyName?: string;
}

const CATEGORY_LABEL: Record<string, string> = { quality: "Quality — below spec", delivery: "Delivery", payment: "Payment", other: "Other" };

const OUTCOME_LABEL: Record<string, string> = {
  buyer_favour: "Decided in the buyer's favour",
  vendor_favour: "Decided in the vendor's favour",
  partial: "Partial resolution",
  no_action: "No action taken",
};

function formatDateTime(value: Date): string {
  return new Date(value).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
}

function statusBadgeClass(status: DisputeStatus): string {
  if (status === "resolved") return "bg-[var(--success)] text-white";
  if (status === "withdrawn") return "bg-[var(--neutral-bg,var(--muted-chip-bg))] text-[var(--muted-text,var(--muted-chip-text))]";
  if (status === "ready_for_decision") return "bg-[var(--dark-surface,var(--alert))] text-white";
  return "border border-[var(--hairline)] text-[var(--text)] opacity-70";
}

// B8 + vendor detail (no mockup, OI-6) sharing one component. The
// asymmetric-visibility rule means a buyer's `dispute.response` is
// null here until resolved (enforced server-side in disputes.ts, not
// by hiding a field client-side). Evidence & timeline section: real
// timestamps (createdAt/respondedAt/decidedAt), not fabricated photo
// thumbnails — the mockup's photo evidence upload isn't built this
// pass (a bigger feature: an evidence table, buyer-only-vs-shared
// visibility, its own upload flow).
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

  if (dispute === undefined || accountType === null) return <p className="p-6 text-sm text-[var(--text)] opacity-60">Loading…</p>;
  if (dispute === null) {
    return (
      <div className="p-6">
        <EmptyState title="Dispute not found" />
      </div>
    );
  }

  const isBuyer = accountType === "buyer";

  const timeline = [
    { done: true, label: isBuyer ? "You raised the dispute" : "This dispute was raised against you", at: dispute.createdAt },
    dispute.respondedAt
      ? { done: true, label: isBuyer ? "The vendor submitted their response" : "You submitted your response", at: dispute.respondedAt }
      : { done: false, label: isBuyer ? "Waiting for the vendor's response" : "Your response", at: null },
    dispute.decidedAt
      ? { done: true, label: "Decision & resolution", at: dispute.decidedAt }
      : { done: false, label: "Decision & resolution", at: null },
  ];

  return (
    <div className={isBuyer ? "mx-auto flex max-w-[1080px] flex-col gap-7 px-6 py-10 sm:px-12 md:flex-row" : "mx-auto flex max-w-2xl flex-col gap-6 p-6"}>
      <div className="min-w-0 flex-1">
        <div className={isBuyer ? "mb-5.5 flex flex-wrap items-start justify-between gap-3" : "mb-2 flex items-center justify-between"}>
          <div>
            <h1 className={isBuyer ? "mb-1.5 [font-family:var(--font-display)] text-[26px] font-black text-[var(--text)]" : "[font-family:var(--font-display)] text-2xl font-semibold text-[var(--text)]"}>
              {CATEGORY_LABEL[dispute.category] ?? dispute.category}
            </h1>
            <div className="text-[13px] text-[var(--text)] opacity-55">
              {dispute.counterpartyName && `Against ${dispute.counterpartyName} · `}
              Raised {new Date(dispute.createdAt).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}
              {!isBuyer && ` · ${dispute.orderReference}`}
            </div>
          </div>
          <span className={`shrink-0 rounded-[999px] px-3.5 py-1.5 text-[11.5px] font-bold ${statusBadgeClass(dispute.status)}`}>
            {disputeStatusLabel(dispute.status, isBuyer ? "buyer" : "vendor")}
          </span>
        </div>

        <div className={isBuyer ? "mb-5 rounded-[20px] bg-[var(--surface)] p-7 shadow-[0_4px_16px_rgba(23,19,15,.05)]" : "mb-4"}>
          <h2 className={isBuyer ? "mb-2.5 [font-family:var(--font-display)] text-[17px] font-bold text-[var(--text)]" : "text-sm font-medium text-[var(--text)] opacity-70"}>
            {isBuyer ? "Your description" : "Buyer's claim"}
          </h2>
          <p className={isBuyer ? "text-[13.5px] leading-relaxed text-[var(--text)] opacity-75" : "mt-1 text-sm text-[var(--text)]"}>{dispute.description}</p>
        </div>

        {!isBuyer && dispute.status === "awaiting_vendor_response" && (
          <form onSubmit={submitResponse} className="mb-4 flex flex-col gap-3">
            <h2 className="text-sm font-medium text-[var(--text)]">Your response</h2>
            <Textarea required minLength={20} maxLength={5000} rows={5} value={responseDraft} onChange={(e) => setResponseDraft(e.target.value)} />
            {error && <Banner tone="attention">{error}</Banner>}
            <Button type="submit" disabled={busy}>
              {busy ? "Submitting…" : "Submit response"}
            </Button>
          </form>
        )}

        {!isBuyer && dispute.response && dispute.status !== "awaiting_vendor_response" && (
          <div className="mb-4">
            <h2 className="text-sm font-medium text-[var(--text)] opacity-70">Your response</h2>
            <p className="mt-1 text-sm text-[var(--text)]">{dispute.response}</p>
          </div>
        )}

        <div className={isBuyer ? "rounded-[20px] bg-[var(--surface)] p-7 shadow-[0_4px_16px_rgba(23,19,15,.05)]" : "rounded-[var(--radius)] border border-[var(--hairline)] p-4"}>
          <h2 className={isBuyer ? "mb-4 [font-family:var(--font-display)] text-[17px] font-bold text-[var(--text)]" : "mb-3 text-sm font-medium text-[var(--text)]"}>
            {isBuyer ? "Timeline" : "Case timeline"}
          </h2>
          <div className="flex flex-col gap-4">
            {timeline.map((step, i) => (
              <div key={i} className={`flex gap-3.5 ${step.done ? "" : "opacity-40"}`}>
                <div className={`mt-1.5 size-2 shrink-0 rounded-full ${step.done ? "bg-[var(--accent-ink,var(--accent))]" : "bg-[var(--hairline)]"}`} />
                <div>
                  <div className="text-[13px] font-bold text-[var(--text)]">{step.label}</div>
                  <div className="text-[11.5px] text-[var(--text)] opacity-55">{step.at ? formatDateTime(step.at) : "Pending"}</div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {isBuyer && dispute.status === "awaiting_vendor_response" && (
          <Button variant="secondary" disabled={busy} onClick={withdraw} className="mt-5">
            Withdraw dispute
          </Button>
        )}
      </div>

      <div className={isBuyer ? "w-full shrink-0 md:w-[300px]" : "mt-4"}>
        <div className={isBuyer ? "rounded-[20px] bg-[var(--surface)] p-6 shadow-[0_4px_16px_rgba(23,19,15,.05)]" : ""}>
          <div className={isBuyer ? "mb-3 text-[13.5px] font-bold text-[var(--text)]" : "text-sm font-medium text-[var(--text)] opacity-70"}>Case summary</div>
          <div className={isBuyer ? "flex flex-col gap-2.5 text-[12.5px]" : "mt-1 flex flex-col gap-1 text-sm text-[var(--text)]"}>
            <div className="flex justify-between">
              <span className="text-[var(--text)] opacity-50">Order reference</span>
              <span className="text-[var(--text)]">{dispute.orderReference}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[var(--text)] opacity-50">Category</span>
              <span className="text-[var(--text)]">{CATEGORY_LABEL[dispute.category] ?? dispute.category}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[var(--text)] opacity-50">Mediator</span>
              <span className="text-[var(--text)]">TrustBridge team</span>
            </div>
          </div>
        </div>

        {dispute.status === "resolved" && (
          <Banner tone="info" className={isBuyer ? "mt-4" : "mt-4"}>
            <div>
              <p className="font-medium">{dispute.outcome ? (OUTCOME_LABEL[dispute.outcome] ?? dispute.outcome) : "Resolved"}</p>
              {dispute.reasoning && <p className="mt-1">{dispute.reasoning}</p>}
            </div>
          </Banner>
        )}

        {isBuyer && dispute.status === "awaiting_vendor_response" && (
          <Banner tone="info" className="mt-4">
            Waiting for the vendor to respond. Their response is not shown until the dispute is resolved.
          </Banner>
        )}
      </div>
    </div>
  );
}
