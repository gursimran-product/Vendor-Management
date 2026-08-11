"use client";

import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { trpc } from "@/ui/lib/trpc-client";
import { TrustBridgeLoader } from "@/ui/primitives";

interface ThreadSummary {
  threadId: string;
  counterpartyCompanyId: string;
  counterpartyName: string;
  unreadCount: number;
  lastMessageBody: string | null;
  lastMessageAt: Date;
}

interface Message {
  id: string;
  threadId: string;
  senderCompanyId: string;
  body: string;
  createdAt: Date;
  attachmentUploadId: string | null;
  attachmentFilename: string | null;
  attachmentByteSize: number | null;
}

function formatTime(value: Date): string {
  const d = new Date(value);
  const isToday = d.toDateString() === new Date().toDateString();
  return isToday
    ? d.toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" })
    : d.toLocaleDateString("en-IN", { weekday: "short" });
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

// V9/B6/M4, desktop pass: one two-pane component shared by both themes
// (no component ever branches on theme — Docs/CLAUDE.md §3.7 — every
// rounded-card/bubble-tail/pill treatment below comes from the same
// --radius-pill,var(--radius) indirection every other primitive in
// this build uses, so industry renders square/hairline and editorial
// renders pill/card with zero conditional logic). Attachments (T-4.3)
// were cut from the original MVP-light pass for schedule, not
// correctness — now built, reusing the `evidence` bucket. Still no
// backoff/reconnect state or mobile master-detail split (T-4.2's full
// scope) — 5s focus-gated polling only.
export function MessagesView({ myCompanyId, isBuyer }: { myCompanyId: string; isBuyer: boolean }) {
  const searchParams = useSearchParams();
  const [threadList, setThreadList] = useState<ThreadSummary[] | null>(null);
  const [selected, setSelected] = useState<string | null>(searchParams.get("thread"));
  const [thread, setThread] = useState<{ threadId: string; counterpartyCompanyId: string; counterpartyName: string; messages: Message[] } | null>(null);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [uploadingAttachment, setUploadingAttachment] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [attachmentUrls, setAttachmentUrls] = useState<Record<string, string>>({});
  const fileInputRef = useRef<HTMLInputElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  async function loadThreads() {
    const rows = await trpc.messaging.listThreads.query();
    setThreadList(rows as ThreadSummary[]);
    setSelected((current) => current ?? (rows[0]?.threadId ?? null));
  }

  async function loadThread(threadId: string) {
    const result = await trpc.messaging.getThread.query({ threadId });
    setThread(result as typeof thread);
    loadThreads();
  }

  useEffect(() => {
    loadThreads();
    const interval = setInterval(() => {
      if (document.visibilityState === "visible") loadThreads();
    }, 5000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    if (!selected) return;
    loadThread(selected);
    const interval = setInterval(() => {
      if (document.visibilityState === "visible") loadThread(selected);
    }, 5000);
    return () => clearInterval(interval);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selected]);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight });
  }, [thread]);

  useEffect(() => {
    const withAttachments = thread?.messages.filter((m) => m.attachmentUploadId) ?? [];
    withAttachments.forEach((m) => {
      if (attachmentUrls[m.attachmentUploadId!]) return;
      trpc.messaging.attachmentUrl.query({ uploadId: m.attachmentUploadId! }).then(({ url }) => {
        setAttachmentUrls((prev) => ({ ...prev, [m.attachmentUploadId!]: url }));
      });
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [thread]);

  async function handleSend(event: React.FormEvent) {
    event.preventDefault();
    if (!selected || !draft.trim()) return;
    setBusy(true);
    try {
      await trpc.messaging.sendMessage.mutate({ threadId: selected, body: draft.trim() });
      setDraft("");
      await loadThread(selected);
    } finally {
      setBusy(false);
    }
  }

  async function handleAttachmentChosen(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file || !selected) return;
    setError(null);
    setUploadingAttachment(true);
    try {
      const intent = await trpc.messaging.intentAttachment.mutate({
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
      await trpc.messaging.sendMessage.mutate({ threadId: selected, body: "", attachmentUploadId: intent.uploadId });
      await loadThread(selected);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Attachment upload failed.");
    } finally {
      setUploadingAttachment(false);
    }
  }

  return (
    <div className="flex h-[calc(100vh-64px)] gap-0 md:h-screen md:gap-6 md:p-6">
      <aside className={`w-full shrink-0 flex-col gap-2 overflow-y-auto md:flex md:max-w-[300px] ${selected ? "hidden md:flex" : "flex"}`}>
        <div className="px-3 pb-2.5 [font-family:var(--font-display)] text-xl font-bold text-[var(--text)]">Messages</div>
        {threadList === null && <TrustBridgeLoader className="py-10" />}
        {threadList?.length === 0 && <p className="p-4 text-sm text-[var(--text)] opacity-60">No conversations yet.</p>}
        {threadList?.map((t) => (
          <button
            key={t.threadId}
            onClick={() => setSelected(t.threadId)}
            className={`flex flex-col gap-1 rounded-[var(--radius-pill,var(--radius))] px-4 py-3.5 text-left ${
              selected === t.threadId ? "bg-[var(--surface)] shadow-[0_4px_14px_rgba(23,19,15,.08)]" : "bg-transparent"
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className={`truncate text-[13.5px] font-bold ${selected === t.threadId ? "text-[var(--text)]" : "text-[var(--text)] opacity-75"}`}>
                {t.counterpartyName}
              </span>
              <span className="shrink-0 text-[11px] text-[var(--text)] opacity-50">{formatTime(t.lastMessageAt)}</span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="truncate text-xs text-[var(--text)] opacity-60">{t.lastMessageBody || "—"}</span>
              {t.unreadCount > 0 && (
                <span className="flex size-4.5 shrink-0 items-center justify-center rounded-full bg-[var(--accent)] text-[10px] font-bold text-white">
                  {t.unreadCount}
                </span>
              )}
            </div>
          </button>
        ))}
      </aside>

      <section className={`flex-1 flex-col bg-[var(--surface)] md:flex md:rounded-[24px] md:shadow-[0_4px_20px_rgba(23,19,15,.06)] ${selected ? "flex" : "hidden"}`}>
        {!selected && <p className="hidden p-4 text-sm text-[var(--text)] opacity-60 md:block">Select a conversation.</p>}
        {selected && thread && (
          <>
            <div className="flex h-16 shrink-0 items-center gap-3 border-b border-[var(--hairline)] px-4 md:px-7">
              <button type="button" onClick={() => setSelected(null)} aria-label="Back to conversations" className="shrink-0 text-[var(--text)] md:hidden">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                  <path d="m15 18-6-6 6-6" />
                </svg>
              </button>
              <span className="flex-1 truncate [font-family:var(--font-display)] text-base font-bold text-[var(--text)]">{thread.counterpartyName}</span>
              {isBuyer && (
                <Link href={`/vendors/${thread.counterpartyCompanyId}`} className="text-sm font-bold text-[var(--accent-ink)]">
                  View profile
                </Link>
              )}
            </div>

            <div ref={scrollRef} className="flex-1 overflow-y-auto p-7">
              <div className="flex flex-col gap-4">
                {thread.messages.map((m) => {
                  const mine = m.senderCompanyId === myCompanyId;
                  return (
                    <div key={m.id} className={`flex flex-col ${mine ? "items-end" : "items-start"}`}>
                      {m.body && (
                        <div
                          className={`max-w-[420px] rounded-[18px] px-4.5 py-3 text-[13.5px] leading-relaxed ${
                            mine ? "rounded-br-[4px] bg-[var(--accent)] text-white" : "rounded-bl-[4px] bg-[var(--bg)] text-[var(--text)]"
                          }`}
                        >
                          {m.body}
                        </div>
                      )}
                      {m.attachmentUploadId && (
                        <a
                          href={attachmentUrls[m.attachmentUploadId] ?? "#"}
                          target="_blank"
                          rel="noreferrer"
                          className="mt-1.5 flex max-w-[320px] items-center gap-2.5 rounded-2xl border border-[var(--hairline)] bg-[var(--bg)] px-4 py-3"
                        >
                          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="var(--accent-ink)" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="shrink-0">
                            <path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z" />
                            <path d="M14 2v4a2 2 0 0 0 2 2h4" />
                          </svg>
                          <div className="min-w-0">
                            <div className="truncate text-[12.5px] font-bold text-[var(--text)]">{m.attachmentFilename}</div>
                            {m.attachmentByteSize !== null && <div className="text-[11px] text-[var(--text)] opacity-55">{formatBytes(m.attachmentByteSize)}</div>}
                          </div>
                        </a>
                      )}
                      <span className="mt-1 text-[10.5px] text-[var(--text)] opacity-40">{formatTime(m.createdAt)}</span>
                    </div>
                  );
                })}
              </div>
            </div>

            {error && <div className="px-7 pb-2 text-xs text-[var(--accent-ink)]">{error}</div>}

            <form onSubmit={handleSend} className="flex items-center gap-3 border-t border-[var(--hairline)] px-7 py-4">
              <input ref={fileInputRef} type="file" className="sr-only" onChange={handleAttachmentChosen} />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={uploadingAttachment}
                aria-label="Attach a file"
                className="shrink-0 text-[var(--text)] opacity-45 hover:opacity-70"
              >
                <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M21.44 11.05 12.25 20.24a5 5 0 0 1-7.07-7.07l8.11-8.11a3.5 3.5 0 0 1 4.95 4.95L9.64 17.4a2 2 0 0 1-2.83-2.83l7.78-7.78" />
                </svg>
              </button>
              <input
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder={uploadingAttachment ? "Uploading attachment…" : "Type a message…"}
                disabled={busy || uploadingAttachment}
                className="min-h-10 flex-1 rounded-[var(--radius-pill,var(--radius))] border border-transparent bg-[var(--bg)] px-4 text-[13px] text-[var(--text)] placeholder:text-[var(--text)]/40 focus:border-[var(--accent)] focus:outline-none"
              />
              <button
                type="submit"
                disabled={busy || !draft.trim()}
                className="shrink-0 rounded-[var(--radius-pill,var(--radius))] bg-[var(--accent)] px-5.5 py-2.5 text-[13px] font-bold text-white disabled:opacity-50"
              >
                Send
              </button>
            </form>
          </>
        )}
      </section>
    </div>
  );
}
