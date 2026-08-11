"use client";

import { useEffect, useRef, useState } from "react";
import { Banner, Button, Field, FileDrop, Input, Select } from "@/ui/primitives";
import { trpc } from "@/ui/lib/trpc-client";

interface PortfolioItem {
  id: string;
  kind: "photo" | "catalogue" | "link";
  uploadId: string | null;
  label: string | null;
  url: string | null;
  createdAt: Date;
}

interface WorkHistoryRow {
  id: string;
  clientName: string;
  description: string;
  periodLabel: string;
  status: "completed" | "in_progress";
}

// V7, desktop pass: photos, catalogue files, past companies, and
// external links — each section persists immediately on
// upload/add/remove rather than behind one big "Save changes" (the
// mockup's button at the bottom is cosmetic for a static comp; there's
// no unsaved-draft state worth modelling here).
export default function PortfolioPage() {
  const [items, setItems] = useState<PortfolioItem[] | null>(null);
  const [history, setHistory] = useState<WorkHistoryRow[] | null>(null);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [uploadingCatalogue, setUploadingCatalogue] = useState(false);
  const [replacingItemId, setReplacingItemId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [photoUrls, setPhotoUrls] = useState<Record<string, string>>({});
  const replaceInputRef = useRef<HTMLInputElement>(null);

  const [linkLabel, setLinkLabel] = useState("");
  const [linkUrl, setLinkUrl] = useState("");
  const [clientName, setClientName] = useState("");
  const [description, setDescription] = useState("");
  const [periodLabel, setPeriodLabel] = useState("");
  const [status, setStatus] = useState<"completed" | "in_progress">("completed");

  async function load() {
    const [portfolioRes, historyRes] = await Promise.all([trpc.profile.listPortfolio.query(), trpc.profile.listWorkHistory.query()]);
    setItems(portfolioRes as PortfolioItem[]);
    setHistory(historyRes as WorkHistoryRow[]);
  }

  useEffect(() => {
    load();
  }, []);

  useEffect(() => {
    const photos = items?.filter((i) => i.kind === "photo" && i.uploadId) ?? [];
    photos.forEach((item) => {
      if (photoUrls[item.uploadId!]) return;
      trpc.uploads.signDownload.query({ uploadId: item.uploadId! }).then(({ url }) => {
        setPhotoUrls((prev) => ({ ...prev, [item.uploadId!]: url }));
      });
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- runs once per items load, not per photoUrls write
  }, [items]);

  async function handleFileUpload(kind: "photo" | "catalogue", file: File) {
    setError(null);
    if (kind === "photo") setUploadingPhoto(true);
    else setUploadingCatalogue(true);
    try {
      const intent = await trpc.uploads.intentPortfolio.mutate({
        fileName: file.name,
        mimeType: file.type || "application/octet-stream",
        byteSize: file.size,
      });
      const putRes = await fetch(intent.uploadUrl, {
        method: "PUT",
        headers: { "content-type": file.type || "application/octet-stream" },
        body: file,
      });
      if (!putRes.ok) throw new Error("Upload failed. Please try again.");
      await trpc.uploads.complete.mutate({ uploadId: intent.uploadId });
      await trpc.profile.addPortfolioUpload.mutate({ kind, uploadId: intent.uploadId });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed. Please try again.");
    } finally {
      if (kind === "photo") setUploadingPhoto(false);
      else setUploadingCatalogue(false);
    }
  }

  function startReplace(itemId: string) {
    setReplacingItemId(itemId);
    replaceInputRef.current?.click();
  }

  async function handleReplaceFileChosen(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    const itemId = replacingItemId;
    event.target.value = "";
    if (!file || !itemId) return;
    setError(null);
    setUploadingCatalogue(true);
    try {
      const intent = await trpc.uploads.intentPortfolio.mutate({
        fileName: file.name,
        mimeType: file.type || "application/octet-stream",
        byteSize: file.size,
      });
      const putRes = await fetch(intent.uploadUrl, {
        method: "PUT",
        headers: { "content-type": file.type || "application/octet-stream" },
        body: file,
      });
      if (!putRes.ok) throw new Error("Upload failed. Please try again.");
      await trpc.uploads.complete.mutate({ uploadId: intent.uploadId });
      await trpc.profile.replacePortfolioUpload.mutate({ itemId, uploadId: intent.uploadId });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Replace failed. Please try again.");
    } finally {
      setUploadingCatalogue(false);
      setReplacingItemId(null);
    }
  }

  async function handleAddLink(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    try {
      await trpc.profile.addPortfolioLink.mutate({ label: linkLabel, url: linkUrl });
      setLinkLabel("");
      setLinkUrl("");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't add that link.");
    }
  }

  async function handleAddHistory(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    try {
      await trpc.profile.addWorkHistory.mutate({ clientName, description, periodLabel, status });
      setClientName("");
      setDescription("");
      setPeriodLabel("");
      setStatus("completed");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't add that.");
    }
  }

  async function removeItem(itemId: string) {
    await trpc.profile.removePortfolioItem.mutate({ itemId });
    await load();
  }

  async function removeHistory(itemId: string) {
    await trpc.profile.removeWorkHistory.mutate({ itemId });
    await load();
  }

  if (items === null || history === null) return <p className="p-6 text-sm text-[var(--text)] opacity-60">Loading…</p>;

  const photos = items.filter((i) => i.kind === "photo");
  const catalogues = items.filter((i) => i.kind === "catalogue");
  const links = items.filter((i) => i.kind === "link");

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-8 p-6">
      <div>
        <h1 className="[font-family:var(--font-display)] text-2xl font-semibold text-[var(--text)]">Portfolio &amp; catalogue</h1>
        <p className="mt-1 text-sm text-[var(--text)] opacity-65">
          Show buyers your past work — photos, catalogue files and links to profiles you already keep elsewhere. This appears on your trust profile once verification clears.
        </p>
      </div>

      {error && <Banner tone="attention">{error}</Banner>}

      <section>
        <h2 className="mb-1 [font-family:var(--font-display)] text-lg font-semibold text-[var(--text)]">Photos of past work</h2>
        <p className="mb-3 text-xs text-[var(--text)] opacity-55">Finished garments, factory floor, fabric swatches.</p>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-5">
          {photos.map((p) => (
            <div key={p.id} className="group relative aspect-square overflow-hidden rounded-[var(--radius)] border border-[var(--hairline)] bg-[var(--surface)]">
              {p.uploadId && photoUrls[p.uploadId] && (
                // eslint-disable-next-line @next/next/no-img-element -- signed URLs are short-lived, next/image's remote-pattern allowlist doesn't fit
                <img src={photoUrls[p.uploadId]} alt={p.label ?? "Portfolio photo"} className="h-full w-full object-cover" />
              )}
              <button
                type="button"
                onClick={() => removeItem(p.id)}
                className="absolute right-1 top-1 hidden rounded-[var(--radius)] bg-[var(--text)] px-1.5 py-0.5 text-xs text-[var(--surface)] group-hover:block"
              >
                Remove
              </button>
            </div>
          ))}
          <FileDrop
            label={uploadingPhoto ? "Uploading…" : "Drop a photo"}
            accept="image/*"
            className="aspect-square"
            onFiles={(files) => files[0] && handleFileUpload("photo", files[0])}
          />
        </div>
      </section>

      <section className="border-t border-[var(--hairline)] pt-6">
        <h2 className="mb-1 [font-family:var(--font-display)] text-lg font-semibold text-[var(--text)]">Catalogue files</h2>
        <p className="mb-3 text-xs text-[var(--text)] opacity-55">PDF lookbooks or product catalogues buyers can download from your profile.</p>
        <input ref={replaceInputRef} type="file" accept="application/pdf" className="sr-only" onChange={handleReplaceFileChosen} />
        <div className="flex flex-col">
          {catalogues.map((c) => (
            <div key={c.id} className="flex items-center justify-between gap-3 border-b border-[var(--hairline)] py-3 last:border-b-0">
              <span className="min-w-0 truncate text-sm font-medium text-[var(--text)]">{c.label}</span>
              <div className="flex shrink-0 items-center gap-3">
                <button
                  type="button"
                  onClick={() => startReplace(c.id)}
                  disabled={uploadingCatalogue && replacingItemId === c.id}
                  className="text-sm font-medium text-[var(--accent)]"
                >
                  {uploadingCatalogue && replacingItemId === c.id ? "Uploading…" : "Replace"}
                </button>
                <button type="button" onClick={() => removeItem(c.id)} className="text-sm text-[var(--text)] opacity-50">
                  Remove
                </button>
              </div>
            </div>
          ))}
        </div>
        <FileDrop
          label={uploadingCatalogue && !replacingItemId ? "Uploading…" : "Upload a catalogue (PDF, up to 25MB)"}
          accept="application/pdf"
          className="mt-2"
          onFiles={(files) => files[0] && handleFileUpload("catalogue", files[0])}
        />
      </section>

      <section className="border-t border-[var(--hairline)] pt-6">
        <h2 className="mb-1 [font-family:var(--font-display)] text-lg font-semibold text-[var(--text)]">Past companies &amp; work history</h2>
        <p className="mb-3 text-xs text-[var(--text)] opacity-55">Where you&apos;ve worked and what you delivered — shown to buyers to build confidence.</p>
        <div className="mb-3 flex flex-col gap-2">
          {history.map((h) => (
            <div key={h.id} className="flex items-center justify-between gap-4 rounded-[var(--radius)] border border-[var(--hairline)] px-4 py-3">
              <div className="min-w-0">
                <div className="flex items-baseline gap-2">
                  <span className="text-sm font-medium text-[var(--text)]">{h.clientName}</span>
                  <span className="text-xs text-[var(--text)] opacity-55">{h.periodLabel}</span>
                </div>
                <p className="mt-0.5 text-xs text-[var(--text)] opacity-70">{h.description}</p>
              </div>
              <button type="button" onClick={() => removeHistory(h.id)} className="shrink-0 text-sm text-[var(--text)] opacity-50">
                ✕
              </button>
            </div>
          ))}
        </div>
        <form onSubmit={handleAddHistory} className="grid grid-cols-1 items-end gap-2 sm:grid-cols-2 md:grid-cols-4">
          <Field label="Company" htmlFor="clientName">
            <Input id="clientName" required value={clientName} onChange={(e) => setClientName(e.target.value)} />
          </Field>
          <Field label="What you delivered" htmlFor="description">
            <Input id="description" required value={description} onChange={(e) => setDescription(e.target.value)} />
          </Field>
          <Field label="Duration" htmlFor="periodLabel">
            <Input id="periodLabel" required placeholder="e.g. Jan–Mar 2026" value={periodLabel} onChange={(e) => setPeriodLabel(e.target.value)} />
          </Field>
          <Button type="submit" variant="secondary" size="sm">
            Add
          </Button>
          <div className="col-span-full -mt-1">
            <Select
              id="historyStatus"
              value={status}
              onValueChange={(v) => setStatus(v as "completed" | "in_progress")}
              options={[
                { value: "completed", label: "Completed" },
                { value: "in_progress", label: "In progress" },
              ]}
            />
          </div>
        </form>
      </section>

      <section className="border-t border-[var(--hairline)] pt-6">
        <h2 className="mb-1 [font-family:var(--font-display)] text-lg font-semibold text-[var(--text)]">Links to your work</h2>
        <p className="mb-3 text-xs text-[var(--text)] opacity-55">Optional — point buyers to portfolios, galleries or storefronts you already maintain elsewhere.</p>
        <div className="mb-3 flex flex-col gap-2">
          {links.map((l) => (
            <div key={l.id} className="flex items-center justify-between gap-4 rounded-[var(--radius)] border border-[var(--hairline)] px-4 py-2.5">
              <div className="flex min-w-0 gap-3 text-sm">
                <span className="shrink-0 text-[var(--text)] opacity-70">{l.label}</span>
                <a href={l.url ?? "#"} target="_blank" rel="noreferrer" className="truncate text-[var(--accent)]">
                  {l.url}
                </a>
              </div>
              <button type="button" onClick={() => removeItem(l.id)} className="shrink-0 text-sm text-[var(--text)] opacity-50">
                ✕
              </button>
            </div>
          ))}
        </div>
        <form onSubmit={handleAddLink} className="grid grid-cols-1 items-end gap-2 sm:grid-cols-[180px_1fr_auto]">
          <Field label="Label" htmlFor="linkLabel">
            <Input id="linkLabel" required placeholder="e.g. Instagram" value={linkLabel} onChange={(e) => setLinkLabel(e.target.value)} />
          </Field>
          <Field label="URL" htmlFor="linkUrl">
            <Input id="linkUrl" required type="url" placeholder="https://" value={linkUrl} onChange={(e) => setLinkUrl(e.target.value)} />
          </Field>
          <Button type="submit" variant="secondary" size="sm">
            Add
          </Button>
        </form>
      </section>
    </div>
  );
}
