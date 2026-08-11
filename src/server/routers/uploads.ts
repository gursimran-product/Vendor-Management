import { z } from "zod";
import { eq } from "drizzle-orm";
import { router, throwDomainError } from "../trpc";
import { procedure } from "../procedure";
import { db } from "@/db/client";
import { uploads } from "@/db/schema";
import { createUploadIntent, signDownloadUrl } from "@/integrations/storage";
import { UPLOAD_INTENT_TTL_SECONDS, type StorageBucket } from "@/integrations/storage/buckets";

const intentInput = z.object({
  fileName: z.string().min(1).max(255),
  mimeType: z.string().min(1),
  byteSize: z.number().int().positive(),
});

// FR-DOC-001: "uploads.intent returns a presigned PUT URL ... and a
// storage key; the client PUTs directly to object storage." The key is
// namespaced by bucket + company so uploads.complete's ownership check
// (AC-3) can be a plain equality read, and so two companies can never
// collide on the same key.
async function issueIntent(companyId: string, userId: string, bucket: StorageBucket, input: z.infer<typeof intentInput>) {
  const storageKey = `${companyId}/${crypto.randomUUID()}-${input.fileName}`;
  const { uploadUrl, token } = await createUploadIntent(bucket, storageKey);
  const intentExpiresAt = new Date(Date.now() + UPLOAD_INTENT_TTL_SECONDS * 1000);

  const [row] = await db
    .insert(uploads)
    .values({
      companyId,
      bucket,
      storageKey,
      originalFilename: input.fileName,
      mimeType: input.mimeType,
      byteSize: input.byteSize,
      uploadedBy: userId,
      intentExpiresAt,
    })
    .returning({ id: uploads.id });

  if (!row) throw new Error("Failed to record upload intent.");

  return { uploadId: row.id, uploadUrl, token, storageKey, expiresAt: intentExpiresAt };
}

export const uploadsRouter = router({
  // Files: src/integrations/storage/*, per IMPLEMENTATION_PLAN.md T-0.12.
  // manageStatutoryDocuments is the vendor action that owns document
  // upload (src/auth/matrices.ts VENDOR_MATRIX).
  // ERD-CROSSCUTTING.md §6.3: `uploads.intent` — 20/h/company.
  intentDocument: procedure
    .meta({ policy: "vendor:manageStatutoryDocuments", rateLimit: { limit: 20, windowMs: 3_600_000, subject: "company" } })
    .input(intentInput)
    .mutation(async ({ ctx, input }) => {
      if (!ctx.companyId || !ctx.userId) throwDomainError("FORBIDDEN", "No company context.");
      return issueIntent(ctx.companyId, ctx.userId, "documents", input);
    }),

  intentPortfolio: procedure
    .meta({ policy: "vendor:editPortfolio", rateLimit: { limit: 20, windowMs: 3_600_000, subject: "company" } })
    .input(intentInput)
    .mutation(async ({ ctx, input }) => {
      if (!ctx.companyId || !ctx.userId) throwDomainError("FORBIDDEN", "No company context.");
      return issueIntent(ctx.companyId, ctx.userId, "portfolio", input);
    }),

  // Any signed-in company member may complete an intent they hold —
  // ownership is enforced below by comparing the row's company_id to
  // the caller's, not by the policy string (the bucket, and therefore
  // which vendor action applies, was already decided at intent time).
  complete: procedure
    .meta({ policy: "authed" })
    .input(z.object({ uploadId: z.uuid() }))
    .mutation(async ({ ctx, input }) => {
      const [row] = await db.select().from(uploads).where(eq(uploads.id, input.uploadId)).limit(1);

      // FR-DOC-001 AC-3: a key never issued to this company returns
      // FORBIDDEN — including the "row doesn't exist at all" case, which
      // must not distinguish itself from "exists but isn't yours".
      if (!row || row.companyId !== ctx.companyId) {
        throwDomainError("FORBIDDEN", "This upload was not issued to your company.");
      }
      if (row.status === "completed") {
        throwDomainError("CONFLICT", "This upload has already been completed.");
      }
      // FR-DOC-001 AC-1: rejected once the 5-minute intent TTL has
      // elapsed, independent of the storage platform's own token TTL.
      if (row.intentExpiresAt.getTime() <= Date.now()) {
        throwDomainError("FORBIDDEN", "This upload intent has expired.");
      }

      await db
        .update(uploads)
        .set({ status: "completed", completedAt: new Date() })
        .where(eq(uploads.id, input.uploadId));

      return { uploadId: row.id, bucket: row.bucket, storageKey: row.storageKey };
    }),

  // V8 "View" / V7 portfolio thumbnails — a signed GET for a file this
  // company already owns. Ownership check here is the same shape as
  // `complete`'s; signDownloadUrl still separately refuses a
  // `documents`-bucket key for a buyer accountType (layer 3, §3.1) even
  // though no buyer ever owns a row that would reach that branch.
  signDownload: procedure
    .meta({ policy: "authed" })
    .input(z.object({ uploadId: z.uuid() }))
    .query(async ({ ctx, input }) => {
      const [row] = await db.select().from(uploads).where(eq(uploads.id, input.uploadId)).limit(1);
      if (!row || row.companyId !== ctx.companyId) {
        throwDomainError("FORBIDDEN", "This file was not issued to your company.");
      }
      const { url, expiresAt } = await signDownloadUrl(
        { userId: ctx.userId, accountType: ctx.accountType, email: ctx.email },
        row.bucket,
        row.storageKey,
        row.originalFilename,
      );
      return { url, expiresAt };
    }),
});
