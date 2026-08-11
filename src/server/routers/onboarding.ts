import { z } from "zod";
import { eq } from "drizzle-orm";
import { router, throwDomainError } from "../trpc";
import { procedure } from "../procedure";
import { db } from "@/db/client";
import { writeAudit } from "@/db/audit";
import {
  companies,
  companyCategories,
  vendorProfiles,
  users,
  uploads,
  documents,
  verificationCases,
  verificationChecks,
  categoryDocumentRules,
  vendorCategoryEnum,
} from "@/db/schema";
import { requiredDocuments, DOCUMENT_LABELS, type VendorCategory } from "@/core/verification/requirements";

const categoryValues = vendorCategoryEnum.enumValues;

const createCompanyInput = z.object({
  companyName: z.string().min(2).max(200),
  city: z.string().min(1).max(120),
  state: z.string().min(1).max(120),
  categories: z.array(z.enum(categoryValues)).min(1),
});

const bankDetailsInput = z.object({
  bankAccountHolder: z.string().min(2).max(200),
  bankIfsc: z
    .string()
    .regex(/^[A-Z]{4}0[A-Z0-9]{6}$/, "Enter a valid 11-character IFSC code"),
  bankAccountNumber: z.string().min(6).max(30),
});

const markDocumentUploadedInput = z.object({
  documentType: z.enum(Object.keys(DOCUMENT_LABELS) as [string, ...string[]]),
  uploadId: z.uuid(),
});

async function loadRequiredDocuments(companyId: string) {
  const [categoryRows, rules] = await Promise.all([
    db.select({ category: companyCategories.category }).from(companyCategories).where(eq(companyCategories.companyId, companyId)),
    db.select().from(categoryDocumentRules),
  ]);
  const categories = categoryRows.map((r) => r.category) as VendorCategory[];
  return requiredDocuments(categories, rules);
}

// Phase 1 (demo-light): T-1.4/T-1.5 business-domain + company creation,
// T-1.6/T-1.7 document + bank collection, T-1.8 submission — collapsed
// into one small router rather than the full task split, per this
// session's MVP-light scope decision.
export const onboardingRouter = router({
  createCompany: procedure
    .meta({ policy: "authed" })
    .input(createCompanyInput)
    .mutation(async ({ ctx, input }) => {
      if (ctx.companyId) throwDomainError("CONFLICT", "Your account is already linked to a company.");
      if (!ctx.userId) throwDomainError("UNAUTHENTICATED", "Sign in to continue.");

      const companyId = await db.transaction(async (tx) => {
        const [company] = await tx
          .insert(companies)
          .values({ accountType: "vendor", name: input.companyName })
          .returning();
        if (!company) throwDomainError("VALIDATION_FAILED", "Could not create company.");

        await tx.insert(vendorProfiles).values({ companyId: company.id, city: input.city, state: input.state });
        await tx.insert(companyCategories).values(input.categories.map((category) => ({ companyId: company.id, category })));
        await tx.update(users).set({ companyId: company.id, role: "owner" }).where(eq(users.id, ctx.userId!));

        await writeAudit(
          {
            actorType: "user",
            actorId: ctx.userId,
            actorLabel: input.companyName,
            eventType: "onboarding.company_created",
            context: { companyName: input.companyName, accountType: "vendor" },
            subjectType: "company",
            subjectId: company.id,
          },
          tx,
        );

        return company.id;
      });

      return { companyId };
    }),

  requiredDocuments: procedure.meta({ policy: "vendor:viewProfile" }).query(async ({ ctx }) => {
    const required = await loadRequiredDocuments(ctx.companyId!);
    const existing = await db
      .select({
        documentType: documents.documentType,
        status: documents.status,
        uploadId: documents.uploadId,
        fileName: uploads.originalFilename,
        byteSize: uploads.byteSize,
      })
      .from(documents)
      .leftJoin(uploads, eq(uploads.id, documents.uploadId))
      .where(eq(documents.companyId, ctx.companyId!));
    const byType = new Map(existing.map((d) => [d.documentType, d]));
    return required.map((documentType) => {
      const row = byType.get(documentType);
      return {
        documentType,
        label: DOCUMENT_LABELS[documentType],
        status: row?.status ?? "missing",
        uploadId: row?.uploadId ?? null,
        fileName: row?.fileName ?? null,
        byteSize: row?.byteSize ?? null,
      };
    });
  }),

  markDocumentUploaded: procedure
    .meta({ policy: "vendor:manageStatutoryDocuments" })
    .input(markDocumentUploadedInput)
    .mutation(async ({ ctx, input }) => {
      const [upload] = await db.select().from(uploads).where(eq(uploads.id, input.uploadId)).limit(1);
      if (!upload || upload.companyId !== ctx.companyId || upload.status !== "completed") {
        throwDomainError("FORBIDDEN", "This upload was not completed by your company.");
      }

      const documentType = input.documentType as (typeof documents.$inferInsert)["documentType"];
      await db
        .insert(documents)
        .values({ companyId: ctx.companyId!, documentType, uploadId: upload.id, status: "uploaded" })
        .onConflictDoUpdate({
          target: [documents.companyId, documents.documentType],
          set: { uploadId: upload.id, status: "uploaded", updatedAt: new Date() },
        });

      return { ok: true };
    }),

  saveBankDetails: procedure
    .meta({ policy: "vendor:viewOrEditBankDetails" })
    .input(bankDetailsInput)
    .mutation(async ({ ctx, input }) => {
      await db.update(vendorProfiles).set({ ...input, updatedAt: new Date() }).where(eq(vendorProfiles.companyId, ctx.companyId!));
      return { ok: true };
    }),

  submitForVerification: procedure.meta({ policy: "vendor:submitForVerification" }).mutation(async ({ ctx }) => {
    const companyId = ctx.companyId!;
    const required = await loadRequiredDocuments(companyId);
    const existingDocs = await db.select().from(documents).where(eq(documents.companyId, companyId));
    const uploadedTypes = new Set(existingDocs.filter((d) => d.status === "uploaded").map((d) => d.documentType));
    const missing = required.filter((t) => !uploadedTypes.has(t));
    if (missing.length > 0) {
      throwDomainError(
        "VALIDATION_FAILED",
        `Upload the missing documents before submitting: ${missing.map((t) => DOCUMENT_LABELS[t]).join(", ")}`,
      );
    }

    const [existingCase] = await db.select().from(verificationCases).where(eq(verificationCases.companyId, companyId)).limit(1);

    if (existingCase) {
      if (existingCase.status === "in_review") throwDomainError("CONFLICT", "This company already has a case in review.");
      if (existingCase.status === "approved") throwDomainError("CONFLICT", "This company is already verified.");
      // status === "rejected": the re-upload loop — resubmit in place.
      await db
        .update(verificationCases)
        .set({ status: "in_review", reason: null, decidedByActorType: null, decidedAt: null, submittedAt: new Date() })
        .where(eq(verificationCases.id, existingCase.id));
      await db.update(verificationChecks).set({ status: "pending", updatedAt: new Date() }).where(eq(verificationChecks.caseId, existingCase.id));
      await writeAudit({
        actorType: "user",
        actorId: ctx.userId,
        actorLabel: ctx.email ?? "vendor",
        eventType: "onboarding.submitted",
        context: { companyName: ctx.email ?? "company", requiredCheckCount: required.length },
        subjectType: "verification_case",
        subjectId: existingCase.id,
      });
      return { caseId: existingCase.id };
    }

    const caseId = await db.transaction(async (tx) => {
      const [created] = await tx
        .insert(verificationCases)
        .values({ companyId, requiredCheckCount: required.length })
        .returning();
      if (!created) throwDomainError("VALIDATION_FAILED", "Could not create verification case.");

      await tx.insert(verificationChecks).values(required.map((documentType) => ({ caseId: created.id, documentType })));

      await writeAudit(
        {
          actorType: "user",
          actorId: ctx.userId,
          actorLabel: ctx.email ?? "vendor",
          eventType: "onboarding.submitted",
          context: { companyName: ctx.email ?? "company", requiredCheckCount: required.length },
          subjectType: "verification_case",
          subjectId: created.id,
        },
        tx,
      );

      return created.id;
    });

    return { caseId };
  }),

  status: procedure.meta({ policy: "vendor:viewProfile" }).query(async ({ ctx }) => {
    const [verificationCase] = await db
      .select()
      .from(verificationCases)
      .where(eq(verificationCases.companyId, ctx.companyId!))
      .limit(1);
    if (!verificationCase) return null;

    const checks = await db.select().from(verificationChecks).where(eq(verificationChecks.caseId, verificationCase.id));
    return {
      status: verificationCase.status,
      reason: verificationCase.reason,
      submittedAt: verificationCase.submittedAt,
      decidedAt: verificationCase.decidedAt,
      checks: checks.map((c) => ({ documentType: c.documentType, label: DOCUMENT_LABELS[c.documentType], status: c.status })),
    };
  }),
});
