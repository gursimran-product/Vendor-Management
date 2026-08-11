"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Banner, FileDrop, StatusChip } from "@/ui/primitives";
import { trpc } from "@/ui/lib/trpc-client";
import type { StatusValue } from "@/ui/status-tone";

interface DocRow {
  documentType: string;
  label: string;
  status: "missing" | "uploaded";
  uploadId: string | null;
  fileName: string | null;
  byteSize: number | null;
}

interface CheckRow {
  documentType: string;
  status: "pending" | "verified" | "failed";
}

function formatBytes(bytes: number | null): string {
  if (bytes === null) return "";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

// V8, desktop pass: every required document (baseline ∪ this vendor's
// category rules), each showing the upload lifecycle (missing/uploaded)
// crossed with the verification lifecycle (pending/verified/failed) —
// two different state machines rendered as one status chip per row,
// same merge the mockup's copy implies ("Verified" vs "In review" vs
// "Needs re-upload" are verification-check states; "Not uploaded" is an
// upload state). Replacing a file re-runs it through the same
// onboarding.markDocumentUploaded path onboarding step 2 uses.
export default function DocumentsPage() {
  const [docs, setDocs] = useState<DocRow[] | null>(null);
  const [checks, setChecks] = useState<CheckRow[] | null>(null);
  const [uploadingType, setUploadingType] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function load() {
    const [docsRes, statusRes] = await Promise.all([
      trpc.onboarding.requiredDocuments.query(),
      trpc.onboarding.status.query(),
    ]);
    setDocs(docsRes as DocRow[]);
    setChecks((statusRes?.checks as CheckRow[]) ?? []);
  }

  useEffect(() => {
    load();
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
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed. Please try again.");
    } finally {
      setUploadingType(null);
    }
  }

  async function handleView(uploadId: string) {
    const { url } = await trpc.uploads.signDownload.query({ uploadId });
    window.open(url, "_blank", "noopener,noreferrer");
  }

  if (docs === null) return <p className="p-6 text-sm text-[var(--text)] opacity-60">Loading…</p>;

  const checkByType = new Map((checks ?? []).map((c) => [c.documentType, c.status]));

  function rowStatus(doc: DocRow): { chip: StatusValue; label: string } {
    if (doc.status === "missing") return { chip: "not_uploaded", label: "Not uploaded" };
    const checkStatus = checkByType.get(doc.documentType);
    if (checkStatus === "verified") return { chip: "verified", label: "Verified" };
    if (checkStatus === "failed") return { chip: "failed", label: "Needs re-upload" };
    return { chip: "pending", label: "In review" };
  }

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6 p-6">
      <div className="flex items-baseline justify-between">
        <div>
          <h1 className="[font-family:var(--font-display)] text-2xl font-semibold text-[var(--text)]">Documents</h1>
          <p className="mt-1 text-sm text-[var(--text)] opacity-65">
            Everything you&apos;ve submitted. Replace a file any time — it goes back to our verification team automatically.
          </p>
        </div>
        <Link href="/verification" className="shrink-0 text-sm font-medium text-[var(--accent)]">
          View verification status &rarr;
        </Link>
      </div>

      {error && <Banner tone="attention">{error}</Banner>}

      <div className="flex flex-col">
        {docs.map((doc) => {
          const { chip, label } = rowStatus(doc);
          return (
            <div key={doc.documentType} className="flex flex-col gap-3 border-b border-[var(--hairline)] py-4 last:border-b-0">
              <div className="flex items-center justify-between gap-4">
                <div className="min-w-0">
                  <div className="text-sm font-medium text-[var(--text)]">{doc.label}</div>
                  {doc.fileName ? (
                    <div className="truncate font-mono text-xs text-[var(--text)] opacity-55">
                      {doc.fileName}
                      {doc.byteSize ? ` · ${formatBytes(doc.byteSize)}` : ""}
                    </div>
                  ) : (
                    <div className="text-xs text-[var(--text)] opacity-55">Not uploaded</div>
                  )}
                </div>
                <div className="flex shrink-0 items-center gap-4">
                  <StatusChip status={chip} label={label} />
                  {doc.uploadId && (
                    <button type="button" onClick={() => handleView(doc.uploadId!)} className="text-sm font-medium text-[var(--accent)]">
                      View
                    </button>
                  )}
                </div>
              </div>
              {(doc.status === "missing" || chip === "failed") && (
                <FileDrop
                  label={uploadingType === doc.documentType ? "Uploading…" : doc.status === "missing" ? "Drop a PDF or image here" : "Replace with a new file"}
                  hint="PDF or image, up to 10MB"
                  accept="application/pdf,image/*"
                  onFiles={(files) => files[0] && handleUpload(doc.documentType, files[0])}
                />
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
