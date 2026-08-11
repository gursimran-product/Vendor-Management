"use client";

import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Button, Input } from "@/ui/primitives";
import { trpc } from "@/ui/lib/trpc-client";

interface ThreadSummary {
  threadId: string;
  counterpartyName: string;
  unreadCount: number;
}

interface Message {
  id: string;
  threadId: string;
  senderCompanyId: string;
  body: string;
  createdAt: string | Date;
}

// V9/B6/M4, demo-light: one two-pane component shared by both themes
// (no component ever branches on theme — Docs/CLAUDE.md §3.7 — it only
// consumes tokens, same as every other primitive in this build). 5s
// focus-gated polling on both the thread list and the open thread; no
// attachments, backoff/reconnect state, or mobile master-detail split
// (T-4.2's full scope) this session.
export function MessagesView({ myCompanyId }: { myCompanyId: string }) {
  const searchParams = useSearchParams();
  const [threadList, setThreadList] = useState<ThreadSummary[] | null>(null);
  const [selected, setSelected] = useState<string | null>(searchParams.get("thread"));
  const [thread, setThread] = useState<{ threadId: string; messages: Message[] } | null>(null);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);

  async function loadThreads() {
    const rows = await trpc.messaging.listThreads.query();
    setThreadList(rows as ThreadSummary[]);
    setSelected((current) => current ?? (rows[0]?.threadId ?? null));
  }

  async function loadThread(threadId: string) {
    const result = await trpc.messaging.getThread.query({ threadId });
    setThread(result as { threadId: string; messages: Message[] });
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

  return (
    <div className="flex h-[calc(100vh-64px)] md:h-screen">
      <aside className="w-full max-w-xs shrink-0 overflow-y-auto border-r border-[var(--hairline)]">
        {threadList === null && <p className="p-4 text-sm text-[var(--text)] opacity-60">Loading…</p>}
        {threadList?.length === 0 && <p className="p-4 text-sm text-[var(--text)] opacity-60">No conversations yet.</p>}
        {threadList?.map((t) => (
          <button
            key={t.threadId}
            onClick={() => setSelected(t.threadId)}
            className={`flex w-full items-center justify-between px-4 py-3 text-left text-sm ${
              selected === t.threadId ? "bg-[var(--accent-tint,var(--bg))]" : ""
            }`}
          >
            <span className="text-[var(--text)]">{t.counterpartyName}</span>
            {t.unreadCount > 0 && (
              <span className="rounded-full bg-[var(--accent)] px-2 py-0.5 text-xs text-[var(--surface)]">{t.unreadCount}</span>
            )}
          </button>
        ))}
      </aside>

      <section className="flex flex-1 flex-col">
        {!selected && <p className="p-4 text-sm text-[var(--text)] opacity-60">Select a conversation.</p>}
        {selected && (
          <>
            <div className="flex-1 overflow-y-auto p-4">
              {thread?.messages.map((m) => (
                <div key={m.id} className={`mb-2 flex ${m.senderCompanyId === myCompanyId ? "justify-end" : "justify-start"}`}>
                  <div
                    className={`max-w-[70%] rounded-[var(--radius)] px-3 py-2 text-sm ${
                      m.senderCompanyId === myCompanyId ? "bg-[var(--accent)] text-[var(--surface)]" : "border border-[var(--hairline)] text-[var(--text)]"
                    }`}
                  >
                    {m.body}
                  </div>
                </div>
              ))}
            </div>
            <form onSubmit={handleSend} className="flex gap-2 border-t border-[var(--hairline)] p-3">
              <Input value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="Write a message…" disabled={busy} />
              <Button type="submit" disabled={busy || !draft.trim()}>
                Send
              </Button>
            </form>
          </>
        )}
      </section>
    </div>
  );
}
