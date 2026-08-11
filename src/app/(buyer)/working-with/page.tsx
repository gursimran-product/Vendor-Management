"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { EmptyState, Modal, ModalContent, Field, Input, Select, Textarea, Button, Banner } from "@/ui/primitives";
import { trpc } from "@/ui/lib/trpc-client";

interface ManagedVendor {
  companyId: string;
  name: string;
  city: string | null;
  state: string | null;
}

interface DisputeSummary {
  id: string;
  vendorCompanyId: string;
  status: string;
}

// B5, desktop pass. The mockup's raise-dispute overlay, built for real
// against disputes.raise — B7/B8 (dispute list/detail) still own the
// full dispute lifecycle; this modal is just the entry point the
// mockup places here instead of on /disputes.
export default function WorkingWithPage() {
  const router = useRouter();
  const [vendors, setVendors] = useState<ManagedVendor[] | null>(null);
  const [bookmarkedCount, setBookmarkedCount] = useState(0);
  const [openDisputesByVendor, setOpenDisputesByVendor] = useState<Map<string, DisputeSummary>>(new Map());
  const [modalVendor, setModalVendor] = useState<ManagedVendor | null>(null);
  const [orderReference, setOrderReference] = useState("");
  const [category, setCategory] = useState("quality");
  const [description, setDescription] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function load() {
    const [managed, bookmarked, disputes] = await Promise.all([
      trpc.buyer.listManaged.query(),
      trpc.buyer.listBookmarked.query(),
      trpc.disputes.listMine.query(),
    ]);
    setVendors(managed as ManagedVendor[]);
    setBookmarkedCount(bookmarked.length);
    const openByVendor = new Map<string, DisputeSummary>();
    for (const d of disputes as (DisputeSummary & { status: string })[]) {
      if (d.status !== "resolved" && d.status !== "withdrawn") openByVendor.set(d.vendorCompanyId, d);
    }
    setOpenDisputesByVendor(openByVendor);
  }

  useEffect(() => {
    load();
  }, []);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!modalVendor) return;
    setError(null);
    setBusy(true);
    try {
      await trpc.disputes.raise.mutate({ vendorCompanyId: modalVendor.companyId, orderReference, category, description });
      setModalVendor(null);
      setOrderReference("");
      setDescription("");
      router.push("/disputes");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setBusy(false);
    }
  }

  if (vendors === null) return <p className="p-10 text-sm text-[var(--text)] opacity-60">Loading…</p>;

  return (
    <div className="mx-auto max-w-[1020px] px-4 py-8 sm:px-12 sm:py-10">
      <h1 className="mb-5.5 [font-family:var(--font-display)] text-[32px] font-black text-[var(--text)]">Manage vendors</h1>

      <div className="mb-6 flex gap-2.5">
        <Link href="/bookmarked" className="rounded-[var(--radius-pill)] border-[1.5px] border-[var(--hairline)] bg-[var(--surface)] px-5 py-2.5 text-sm font-semibold text-[var(--text)] opacity-70">
          Bookmarked <span className="opacity-70">{bookmarkedCount}</span>
        </Link>
        <span className="rounded-[var(--radius-pill)] bg-[var(--accent)] px-5 py-2.5 text-sm font-bold text-white">
          Manage vendors <span className="opacity-85">{vendors.length}</span>
        </span>
      </div>

      {vendors.length === 0 ? (
        <EmptyState title="Not working with any vendors yet" description="Start working with a vendor from their profile to see them here." />
      ) : (
        <div className="overflow-x-auto rounded-[20px] bg-[var(--surface)] shadow-[0_4px_16px_rgba(23,19,15,.05)]">
          <table className="w-full min-w-[480px] border-collapse text-sm">
            <thead>
              <tr>
                <th className="border-b border-[var(--hairline)] px-5 py-4 text-left text-[11px] uppercase tracking-wide text-[var(--text)] opacity-45">Vendor</th>
                <th className="border-b border-[var(--hairline)] px-5 py-4 text-left text-[11px] uppercase tracking-wide text-[var(--text)] opacity-45">Status</th>
                <th className="border-b border-[var(--hairline)] px-5 py-4" />
              </tr>
            </thead>
            <tbody>
              {vendors.map((v) => {
                const openDispute = openDisputesByVendor.get(v.companyId);
                return (
                  <tr key={v.companyId} className="border-b border-[var(--hairline)] last:border-b-0">
                    <td className="px-5 py-4 [font-family:var(--font-display)] font-bold text-[var(--text)]">
                      <Link href={`/vendors/${v.companyId}`}>{v.name}</Link>
                    </td>
                    <td className="px-5 py-4">
                      {openDispute ? (
                        <span className="rounded-[var(--radius-pill)] bg-[var(--dark-surface)] px-3 py-1 text-[11px] font-bold text-white">1 dispute open</span>
                      ) : (
                        <span className="rounded-[var(--radius-pill)] bg-[var(--success)] px-3 py-1 text-[11px] font-bold text-white">Active</span>
                      )}
                    </td>
                    <td className="px-5 py-4 text-right">
                      {openDispute ? (
                        <Link href={`/disputes/${openDispute.id}`} className="text-xs font-bold text-[var(--accent-ink)]">
                          View dispute
                        </Link>
                      ) : (
                        <button type="button" onClick={() => setModalVendor(v)} className="text-xs font-bold text-[var(--accent-ink)]">
                          Raise dispute
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <Modal open={Boolean(modalVendor)} onOpenChange={(open) => !open && setModalVendor(null)}>
        <ModalContent title="Raise a dispute" description={modalVendor?.name}>
          <form onSubmit={handleSubmit} className="flex flex-col gap-4">
            <Field label="Issue category" htmlFor="category" required>
              <Select
                id="category"
                value={category}
                onValueChange={setCategory}
                options={[
                  { value: "quality", label: "Quality — below agreed spec" },
                  { value: "delivery", label: "Delivery" },
                  { value: "payment", label: "Payment" },
                  { value: "other", label: "Other" },
                ]}
              />
            </Field>
            <Field label="Order reference" htmlFor="orderReference" required>
              <Input id="orderReference" required placeholder="e.g. PO-1001" value={orderReference} onChange={(e) => setOrderReference(e.target.value)} />
            </Field>
            <Field label="Description" htmlFor="description" required description="Describe what happened and the order or batch it relates to. 20–5000 characters.">
              <Textarea id="description" required minLength={20} maxLength={5000} rows={4} value={description} onChange={(e) => setDescription(e.target.value)} />
            </Field>
            {error && <Banner tone="attention">{error}</Banner>}
            <div className="flex justify-end gap-2.5">
              <Button type="button" variant="secondary" onClick={() => setModalVendor(null)}>
                Cancel
              </Button>
              <Button type="submit" disabled={busy || orderReference.trim() === "" || description.trim().length < 20}>
                {busy ? "Submitting…" : "Submit dispute"}
              </Button>
            </div>
          </form>
        </ModalContent>
      </Modal>
    </div>
  );
}
