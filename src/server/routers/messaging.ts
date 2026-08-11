import { z } from "zod";
import { eq, and, or, ne, isNull, asc } from "drizzle-orm";
import { router, throwDomainError } from "../trpc";
import { procedure } from "../procedure";
import { db } from "@/db/client";
import { threads, messages, managedRelationships, companies } from "@/db/schema";
import { assertCan } from "@/auth/policy";

// Phase 4 (T-4.1/T-4.2), demo-light: both sides share one router (most
// actions are legal for either account type, just against a different
// permission-matrix action) — meta.policy is "authed" and each resolver
// calls assertCan itself with the action that matches ctx.accountType,
// same primitive src/auth/policy.ts already exports for exactly this.
// No attachments (T-4.3), rate limits/reporting/blocking (T-4.4), or
// denormalised unread counters — cut for this MVP session.

async function requireCompany(ctx: { companyId: string | null }): Promise<string> {
  if (!ctx.companyId) throwDomainError("FORBIDDEN", "No company context.");
  return ctx.companyId;
}

async function threadFor(threadId: string, companyId: string) {
  const [thread] = await db
    .select()
    .from(threads)
    .where(and(eq(threads.id, threadId), or(eq(threads.buyerCompanyId, companyId), eq(threads.vendorCompanyId, companyId))))
    .limit(1);
  if (!thread) throwDomainError("NOT_FOUND", "Thread not found.");
  return thread;
}

export const messagingRouter = router({
  // Buyers initiate; vendors may only reply (enforced structurally — no
  // vendor-facing procedure creates a thread). Requires a managed
  // relationship (Docs/CLAUDE.md's demo script: "Bookmark → manage →
  // message"), reusing the MANAGED_RELATIONSHIP_REQUIRED domain code.
  startThread: procedure
    .meta({ policy: "authed" })
    .input(z.object({ vendorCompanyId: z.uuid() }))
    .mutation(async ({ ctx, input }) => {
      const buyerCompanyId = await requireCompany(ctx);
      if (ctx.accountType !== "buyer") throwDomainError("FORBIDDEN", "Only a buyer may start a thread.");
      assertCan("buyer", ctx.role, "sendMessages");

      const [managed] = await db
        .select({ id: managedRelationships.id })
        .from(managedRelationships)
        .where(and(eq(managedRelationships.buyerCompanyId, buyerCompanyId), eq(managedRelationships.vendorCompanyId, input.vendorCompanyId)))
        .limit(1);
      if (!managed) throwDomainError("MANAGED_RELATIONSHIP_REQUIRED", "Start working with this vendor before messaging them.");

      const [existing] = await db
        .select({ id: threads.id })
        .from(threads)
        .where(and(eq(threads.buyerCompanyId, buyerCompanyId), eq(threads.vendorCompanyId, input.vendorCompanyId)))
        .limit(1);
      if (existing) return { threadId: existing.id };

      const [created] = await db.insert(threads).values({ buyerCompanyId, vendorCompanyId: input.vendorCompanyId }).returning();
      if (!created) throwDomainError("VALIDATION_FAILED", "Could not start thread.");
      return { threadId: created.id };
    }),

  listThreads: procedure.meta({ policy: "authed" }).query(async ({ ctx }) => {
    const companyId = await requireCompany(ctx);
    if (ctx.accountType === "vendor") assertCan("vendor", ctx.role, "messaging");
    else if (ctx.accountType === "buyer") assertCan("buyer", ctx.role, "readMessages");
    else throwDomainError("FORBIDDEN", "No account context.");

    const rows = await db
      .select()
      .from(threads)
      .where(or(eq(threads.buyerCompanyId, companyId), eq(threads.vendorCompanyId, companyId)));

    const result = [];
    for (const thread of rows) {
      const counterpartyId = thread.buyerCompanyId === companyId ? thread.vendorCompanyId : thread.buyerCompanyId;
      const [counterparty] = await db.select({ name: companies.name }).from(companies).where(eq(companies.id, counterpartyId)).limit(1);
      const unread = await db
        .select({ id: messages.id })
        .from(messages)
        .where(and(eq(messages.threadId, thread.id), ne(messages.senderCompanyId, companyId), isNull(messages.readAt)));
      result.push({ threadId: thread.id, counterpartyName: counterparty?.name ?? "Unknown", unreadCount: unread.length });
    }
    return result;
  }),

  getThread: procedure
    .meta({ policy: "authed" })
    .input(z.object({ threadId: z.uuid() }))
    .query(async ({ ctx, input }) => {
      const companyId = await requireCompany(ctx);
      const thread = await threadFor(input.threadId, companyId);

      // Opening a thread marks the counterparty's messages read — the
      // one place read state changes, kept simple (no separate
      // markRead call) since a thread only ever has two companies.
      await db
        .update(messages)
        .set({ readAt: new Date() })
        .where(and(eq(messages.threadId, thread.id), ne(messages.senderCompanyId, companyId), isNull(messages.readAt)));

      const rows = await db.select().from(messages).where(eq(messages.threadId, thread.id)).orderBy(asc(messages.createdAt));
      return { threadId: thread.id, messages: rows };
    }),

  sendMessage: procedure
    .meta({ policy: "authed" })
    .input(z.object({ threadId: z.uuid(), body: z.string().min(1).max(4000) }))
    .mutation(async ({ ctx, input }) => {
      const companyId = await requireCompany(ctx);
      if (ctx.accountType === "vendor") assertCan("vendor", ctx.role, "messaging");
      else if (ctx.accountType === "buyer") assertCan("buyer", ctx.role, "sendMessages");
      else throwDomainError("FORBIDDEN", "No account context.");

      const thread = await threadFor(input.threadId, companyId);
      const [created] = await db
        .insert(messages)
        .values({ threadId: thread.id, senderCompanyId: companyId, senderUserId: ctx.userId!, body: input.body })
        .returning();
      if (!created) throwDomainError("VALIDATION_FAILED", "Could not send message.");
      return created;
    }),
});
