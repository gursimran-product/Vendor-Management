"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Button, Field, Input, Banner, ProgressBar, StatusChip, FileDrop } from "@/ui/primitives";
import { trpc } from "@/ui/lib/trpc-client";

interface RequiredDoc {
  documentType: string;
  label: string;
  status: "missing" | "uploaded";
}

// V4, demo-light: statutory document tiles + bank block, one step.
// Uploads go through the real T-0.12 presigned-PUT pipeline (files land
// in Supabase Storage) — only the AV scan / derivative pipeline (T-1.6)
// is skipped for this MVP session.
export default function DocumentsPage() {
  const router = useRouter();
  const [docs, setDocs] = useState<RequiredDoc[] | null>(null);
  const [uploadingType, setUploadingType] = useState<string | null>(null);
  const [bankAccountHolder, setBankAccountHolder] = useState("");
  const [bankIfsc, setBankIfsc] = useState("");
  const [bankAccountNumber, setBankAccountNumber] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    trpc.onboarding.requiredDocuments.query().then((rows) => setDocs(rows as RequiredDoc[]));
  }, []);

  async function handleUpload(documentType: string, file: File) {
    setError(null);
    setUploadingType(documentType);
    try {
      const intent = await trpc.uploads.intentDocument.mutate({
        fileName: file.name,
        mimeType: file.type || "application/octet-stream",
        byteSize: file.size,
      });
      const putRes = await fetch(intent.uploadUrl, {
        method: "PUT",
        headers: { "content-type": file.type || "application/octet-stream" },
        body: file,
      });
      if (!putRes.ok) throw new Error("File upload failed. Please try again.");
      await trpc.uploads.complete.mutate({ uploadId: intent.uploadId });
      await trpc.onboarding.markDocumentUploaded.mutate({ documentType, uploadId: intent.uploadId });
      setDocs((prev) => prev?.map((d) => (d.documentType === documentType ? { ...d, status: "uploaded" } : d)) ?? null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed. Please try again.");
    } finally {
      setUploadingType(null);
    }
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setBusy(true);
    try {
      await trpc.onboarding.saveBankDetails.mutate({ bankAccountHolder, bankIfsc, bankAccountNumber });
      await trpc.onboarding.submitForVerification.mutate();
      router.push("/verification");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  const allUploaded = docs?.every((d) => d.status === "uploaded") ?? false;

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-6 p-6">
      <div>
        <p className="text-sm text-[var(--text)] opacity-60">Step 2 of 2</p>
        <ProgressBar value={2} max={2} label="Onboarding progress: step 2 of 2" className="mt-2" />
        <h1 className="mt-4 [font-family:var(--font-display)] text-2xl font-semibold text-[var(--text)]">Documents & financials</h1>
        <p className="mt-1 text-sm text-[var(--text)] opacity-70">Upload the documents required for your categories, then add your bank details.</p>
      </div>

      {docs === null && <p className="text-sm text-[var(--text)] opacity-60">Loading required documents…</p>}

      <div className="flex flex-col gap-3">
        {docs?.map((doc) => (
          <div key={doc.documentType} className="rounded-[var(--radius)] border border-[var(--hairline)] p-4">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-sm font-medium text-[var(--text)]">{doc.label}</span>
              <StatusChip status={doc.status === "uploaded" ? "uploaded" : "not_uploaded"} label={doc.status === "uploaded" ? "Uploaded" : "Required"} />
            </div>
            {doc.status !== "uploaded" && (
              <FileDrop
                label={uploadingType === doc.documentType ? "Uploading…" : "Drop a PDF or image here"}
                hint="PDF or image, up to 10MB"
                accept="application/pdf,image/*"
                onFiles={(files) => files[0] && handleUpload(doc.documentType, files[0])}
              />
            )}
          </div>
        ))}
      </div>

      <form onSubmit={handleSubmit} className="flex flex-col gap-4 border-t border-[var(--hairline)] pt-6">
        <h2 className="[font-family:var(--font-display)] text-lg font-semibold text-[var(--text)]">Bank details</h2>
        <Field label="Account holder name" htmlFor="bankAccountHolder" required>
          <Input id="bankAccountHolder" required value={bankAccountHolder} onChange={(e) => setBankAccountHolder(e.target.value)} />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="IFSC" htmlFor="bankIfsc" required>
            <Input id="bankIfsc" required value={bankIfsc} onChange={(e) => setBankIfsc(e.target.value.toUpperCase())} />
          </Field>
          <Field label="Account number" htmlFor="bankAccountNumber" required>
            <Input id="bankAccountNumber" required value={bankAccountNumber} onChange={(e) => setBankAccountNumber(e.target.value)} />
          </Field>
        </div>

        {error && <Banner tone="attention">{error}</Banner>}

        <Button type="submit" disabled={busy || !allUploaded}>
          {busy ? "Submitting…" : "Submit for verification"}
        </Button>
        {!allUploaded && <p className="text-xs text-[var(--text)] opacity-60">Upload every required document to submit.</p>}
      </form>
    </div>
  );
}
