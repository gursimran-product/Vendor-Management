"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button, Field, Input, Checkbox, Banner, ProgressBar } from "@/ui/primitives";
import { trpc } from "@/ui/lib/trpc-client";
import { VENDOR_CATEGORIES } from "@/core/vendor-categories";
import type { VendorCategory } from "@/core/verification/requirements";

// V2, demo-light: 16-category multi-select + city/state. Creates the
// company (T-1.4/T-1.5 collapsed into one step for this MVP session —
// no separate team-invite screen).
export default function BusinessDomainPage() {
  const router = useRouter();
  const [companyName, setCompanyName] = useState("");
  const [city, setCity] = useState("");
  const [state, setState] = useState("");
  const [categories, setCategories] = useState<Set<VendorCategory>>(new Set());
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  function toggle(category: VendorCategory) {
    setCategories((prev) => {
      const next = new Set(prev);
      if (next.has(category)) next.delete(category);
      else next.add(category);
      return next;
    });
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    if (categories.size === 0) {
      setError("Select at least one business category.");
      return;
    }
    setBusy(true);
    try {
      await trpc.onboarding.createCompany.mutate({
        companyName,
        city,
        state,
        categories: [...categories],
      });
      router.push("/onboarding/documents");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-6 p-6">
      <div>
        <p className="text-sm text-[var(--text)] opacity-60">Step 1 of 2</p>
        <ProgressBar value={1} max={2} label="Onboarding progress: step 1 of 2" className="mt-2" />
        <h1 className="mt-4 [font-family:var(--font-display)] text-2xl font-semibold text-[var(--text)]">Your business</h1>
        <p className="mt-1 text-sm text-[var(--text)] opacity-70">Tell us what you make and where you&apos;re based.</p>
      </div>

      <form onSubmit={handleSubmit} className="flex flex-col gap-6">
        <Field label="Company name" htmlFor="companyName" required>
          <Input id="companyName" required value={companyName} onChange={(e) => setCompanyName(e.target.value)} />
        </Field>

        <div className="grid grid-cols-2 gap-3">
          <Field label="City" htmlFor="city" required>
            <Input id="city" required value={city} onChange={(e) => setCity(e.target.value)} />
          </Field>
          <Field label="State" htmlFor="state" required>
            <Input id="state" required value={state} onChange={(e) => setState(e.target.value)} />
          </Field>
        </div>

        <fieldset className="flex flex-col gap-3">
          <legend className="text-sm font-medium text-[var(--text)]">
            Business categories <span aria-hidden="true">*</span>
          </legend>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {VENDOR_CATEGORIES.map((cat) => (
              <label
                key={cat.value}
                className="flex items-center gap-2.5 rounded-[var(--radius)] border border-[var(--hairline)] px-3 py-2.5 text-sm text-[var(--text)]"
              >
                <Checkbox checked={categories.has(cat.value)} onCheckedChange={() => toggle(cat.value)} />
                {cat.label}
              </label>
            ))}
          </div>
        </fieldset>

        {error && <Banner tone="attention">{error}</Banner>}

        <Button type="submit" disabled={busy}>
          {busy ? "Saving…" : "Continue"}
        </Button>
      </form>
    </div>
  );
}
