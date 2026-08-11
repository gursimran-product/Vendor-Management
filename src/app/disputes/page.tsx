"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { Button, Field, Input, Select, Textarea, StatusChip, EmptyState, Banner } from "@/ui/primitives";
import { trpc } from "@/ui/lib/trpc-client";
import type { StatusValue } from "@/ui/status-tone";

interface DisputeRow {
  id: string;
  orderReference: string;
  category: string;
  status: "awaiting_vendor_response" | "ready_for_decision" | "resolved" | "withdrawn";
  counterpartyName: string;
}

const STATUS_LABEL: Record<string, string> = {
  awaiting_vendor_response: "Awaiting vendor response",
  ready_for_decision: "Under review",
  resolved: "Resolved",
  withdrawn: "Withdrawn",
};

// B5 (modal in the mockup) collapsed into an inline form on B7's list
// page for this MVP session — same fields, one less screen. Vendor
// dispute screens have no mockup (OI-6) but share this list; only the
// raise form is buyer-only.
function DisputesListInner() {
  const searchParams = useSearchParams();
  const [accountType, setAccountType] = useState<"vendor" | "buyer" | null>(null);
  const [disputes, setDisputes] = useState<DisputeRow[] | null>(null);
  const [showForm, setShowForm] = useState(Boolean(searchParams.get("vendor")));
  const [vendorCompanyId, setVendorCompanyId] = useState(searchParams.get("vendor") ?? "");
  const [orderReference, setOrderReference] = useState("");
  const [category, setCategory] = useState("quality");
  const [description, setDescription] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function load() {
    const session = await trpc.auth.session.query();
    setAccountType(session.accountType as "vendor" | "buyer" | null);
    const rows = await trpc.disputes.listMine.query();
    setDisputes(rows as DisputeRow[]);
  }

  useEffect(() => {
    load();
  }, []);

  async function handleRaise(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setBusy(true);
    try {
      await trpc.disputes.raise.mutate({ vendorCompanyId, orderReference, category, description });
      setShowForm(false);
      setOrderReference("");
      setDescription("");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setBusy(false);
    }
  }

  if (disputes === null) return <p className="p-6 text-sm text-[var(--text)] opacity-60">Loading…</p>;

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6 p-6">
      <div className="flex items-center justify-between">
        <h1 className="[font-family:var(--font-display)] text-2xl font-semibold text-[var(--text)]">Disputes</h1>
        {accountType === "buyer" && (
          <Button variant="secondary" onClick={() => setShowForm((v) => !v)}>
            Raise a dispute
          </Button>
        )}
      </div>

      {accountType === "buyer" && showForm && (
        <form onSubmit={handleRaise} className="flex flex-col gap-4 rounded-[var(--radius)] border border-[var(--hairline)] p-4">
          <Field label="Vendor company ID" htmlFor="vendorCompanyId" required description="Find this on the vendor's profile page.">
            <Input id="vendorCompanyId" required value={vendorCompanyId} onChange={(e) => setVendorCompanyId(e.target.value)} />
          </Field>
          <Field label="Order reference" htmlFor="orderReference" required>
            <Input id="orderReference" required value={orderReference} onChange={(e) => setOrderReference(e.target.value)} />
          </Field>
          <Field label="Category" htmlFor="category" required>
            <Select
              id="category"
              value={category}
              onValueChange={setCategory}
              options={[
                { value: "quality", label: "Quality" },
                { value: "delivery", label: "Delivery" },
                { value: "payment", label: "Payment" },
                { value: "other", label: "Other" },
              ]}
            />
          </Field>
          <Field label="Description" htmlFor="description" required description="20–5000 characters.">
            <Textarea id="description" required minLength={20} maxLength={5000} rows={4} value={description} onChange={(e) => setDescription(e.target.value)} />
          </Field>
          {error && <Banner tone="attention">{error}</Banner>}
          <Button type="submit" disabled={busy}>
            {busy ? "Submitting…" : "Submit dispute"}
          </Button>
        </form>
      )}

      {disputes.length === 0 && <EmptyState title="No disputes" description="Disputes you raise or that are raised against you appear here." />}

      <div className="flex flex-col gap-2">
        {disputes.map((d) => (
          <Link
            key={d.id}
            href={`/disputes/${d.id}`}
            className="flex items-center justify-between rounded-[var(--radius)] border border-[var(--hairline)] px-4 py-3"
          >
            <div>
              <p className="text-sm font-medium text-[var(--text)]">
                {d.orderReference} — {d.counterpartyName}
              </p>
              <p className="text-xs text-[var(--text)] opacity-60">{d.category}</p>
            </div>
            <StatusChip status={d.status as StatusValue} label={STATUS_LABEL[d.status] ?? d.status} />
          </Link>
        ))}
      </div>
    </div>
  );
}

export default function DisputesPage() {
  return (
    <Suspense fallback={<p className="p-6 text-sm">Loading…</p>}>
      <DisputesListInner />
    </Suspense>
  );
}
