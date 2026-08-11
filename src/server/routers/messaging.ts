import { z } from "zod";
import { eq, and, or, ne, isNull, asc, desc } from "drizzle-orm";
import { router, throwDomainError } from "../trpc";
import { procedure } from "../procedure";
import { db } from "@/db/client";
import { threads, messages, managedRelationships, companies, uploads } from "@/db/schema";
import { assertCan } from "@/auth/policy";
import { createUploadIntent, signDownloadUrl, UPLOAD_INTENT_TTL_SECONDS } from "@/integrations/storage";

// Phase 4 (T-4.1/T-4.2), demo-light: both sides share one router (most
// actions are legal for either account type, just against a different
// permission-matrix action) — meta.policy is "authed" and each resolver
// calls assertCan itself with the action that matches ctx.accountType,
// same primitive src/auth/policy.ts already exports for exactly this.
// Rate limits/reporting/blocking (T-4.4) or denormalised unread
// counters are still cut for this MVP session; attachments (T-4.3)
// are now built — see messages.attachmentUploadId's own comment.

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
      const [lastMessage] = await db
        .select({ body: messages.body, createdAt: messages.createdAt })
        .from(messages)
        .where(eq(messages.threadId, thread.id))
        .orderBy(desc(messages.createdAt))
        .limit(1);
      result.push({
        threadId: thread.id,
        counterpartyCompanyId: counterpartyId,
        counterpartyName: counterparty?.name ?? "Unknown",
        unreadCount: unread.length,
        lastMessageBody: lastMessage?.body ?? null,
        lastMessageAt: lastMessage?.createdAt ?? thread.createdAt,
      });
    }
    return result.sort((a, b) => new Date(b.lastMessageAt).getTime() - new Date(a.lastMessageAt).getTime());
  }),

  getThread: procedure
    .meta({ policy: "authed" })
    .input(z.object({ threadId: z.uuid() }))
    .query(async ({ ctx, input }) => {
      const companyId = await requireCompany(ctx);
      const thread = await threadFor(input.threadId, companyId);
      const counterpartyId = thread.buyerCompanyId === companyId ? thread.vendorCompanyId : thread.buyerCompanyId;
      const [counterparty] = await db.select({ name: companies.name }).from(companies).where(eq(companies.id, counterpartyId)).limit(1);

      // Opening a thread marks the counterparty's messages read — the
      // one place read state changes, kept simple (no separate
      // markRead call) since a thread only ever has two companies.
      await db
        .update(messages)
        .set({ readAt: new Date() })
        .where(and(eq(messages.threadId, thread.id), ne(messages.senderCompanyId, companyId), isNull(messages.readAt)));

      const rows = await db
        .select({
          id: messages.id,
          threadId: messages.threadId,
          senderCompanyId: messages.senderCompanyId,
          body: messages.body,
          createdAt: messages.createdAt,
          attachmentUploadId: messages.attachmentUploadId,
          attachmentFilename: uploads.originalFilename,
          attachmentByteSize: uploads.byteSize,
        })
        .from(messages)
        .leftJoin(uploads, eq(uploads.id, messages.attachmentUploadId))
        .where(eq(messages.threadId, thread.id))
        .orderBy(asc(messages.createdAt));
      return {
        threadId: thread.id,
        counterpartyCompanyId: counterpartyId,
        counterpartyName: counterparty?.name ?? "Unknown",
        messages: rows,
      };
    }),

  sendMessage: procedure
    .meta({ policy: "authed" })
    .input(z.object({ threadId: z.uuid(), body: z.string().max(4000), attachmentUploadId: z.uuid().optional() }))
    .mutation(async ({ ctx, input }) => {
      if (!input.body.trim() && !input.attachmentUploadId) throwDomainError("VALIDATION_FAILED", "A message needs text or an attachment.");
      const companyId = await requireCompany(ctx);
      if (ctx.accountType === "vendor") assertCan("vendor", ctx.role, "messaging");
      else if (ctx.accountType === "buyer") assertCan("buyer", ctx.role, "sendMessages");
      else throwDomainError("FORBIDDEN", "No account context.");

      const thread = await threadFor(input.threadId, companyId);

      if (input.attachmentUploadId) {
        const [upload] = await db.select().from(uploads).where(eq(uploads.id, input.attachmentUploadId)).limit(1);
        if (!upload || upload.companyId !== companyId || upload.status !== "completed" || upload.bucket !== "evidence") {
          throwDomainError("FORBIDDEN", "This attachment was not uploaded by your company.");
        }
      }

      const [created] = await db
        .insert(messages)
        .values({
          threadId: thread.id,
          senderCompanyId: companyId,
          senderUserId: ctx.userId!,
          body: input.body.trim() || (input.attachmentUploadId ? "Sent an attachment." : ""),
          attachmentUploadId: input.attachmentUploadId,
        })
        .returning();
      if (!created) throwDomainError("VALIDATION_FAILED", "Could not send message.");
      return created;
    }),

  // A message attachment's storage key is namespaced by the *sender's*
  // company, so uploads.signDownload's same-company ownership check
  // would wrongly reject the recipient reading it — same reasoning as
  // buyer.portfolioImageUrl. Scoped instead to "does a message in a
  // thread this caller belongs to reference this upload".
  intentAttachment: procedure
    .meta({ policy: "authed", rateLimit: { limit: 20, windowMs: 3_600_000, subject: "company" } })
    .input(z.object({ fileName: z.string().min(1).max(255), mimeType: z.string().min(1), byteSize: z.number().int().positive() }))
    .mutation(async ({ ctx, input }) => {
      const companyId = await requireCompany(ctx);
      const storageKey = `${companyId}/${crypto.randomUUID()}-${input.fileName}`;
      const { uploadUrl, token } = await createUploadIntent("evidence", storageKey);
      const intentExpiresAt = new Date(Date.now() + UPLOAD_INTENT_TTL_SECONDS * 1000);

      const [row] = await db
        .insert(uploads)
        .values({
          companyId,
          bucket: "evidence",
          storageKey,
          originalFilename: input.fileName,
          mimeType: input.mimeType,
          byteSize: input.byteSize,
          uploadedBy: ctx.userId!,
          intentExpiresAt,
        })
        .returning({ id: uploads.id });
      if (!row) throwDomainError("VALIDATION_FAILED", "Could not record upload intent.");

      return { uploadId: row.id, uploadUrl, token, storageKey, expiresAt: intentExpiresAt };
    }),

  attachmentUrl: procedure
    .meta({ policy: "authed" })
    .input(z.object({ uploadId: z.uuid() }))
    .query(async ({ ctx, input }) => {
      const companyId = await requireCompany(ctx);
      const [row] = await db
        .select({ upload: uploads, threadId: messages.threadId, buyerCompanyId: threads.buyerCompanyId, vendorCompanyId: threads.vendorCompanyId })
        .from(messages)
        .innerJoin(uploads, eq(uploads.id, messages.attachmentUploadId))
        .innerJoin(threads, eq(threads.id, messages.threadId))
        .where(eq(uploads.id, input.uploadId))
        .limit(1);
      if (!row || (row.buyerCompanyId !== companyId && row.vendorCompanyId !== companyId)) {
        throwDomainError("FORBIDDEN", "This attachment is not in one of your conversations.");
      }
      const { url } = await signDownloadUrl({ userId: ctx.userId, accountType: ctx.accountType, email: ctx.email }, "evidence", row.upload.storageKey, row.upload.originalFilename);
      return { url };
    }),
});
