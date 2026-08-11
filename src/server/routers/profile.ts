import { z } from "zod";
import { eq, and, sql } from "drizzle-orm";
import { router, throwDomainError } from "../trpc";
import { procedure } from "../procedure";
import { db } from "@/db/client";
import { writeAudit } from "@/db/audit";
import { hashPassword, verifyPassword } from "@/auth/password";
import { assertCan } from "@/auth/policy";
import {
  companies,
  vendorProfiles,
  companyCategories,
  verificationCases,
  verificationChecks,
  uploads,
  users,
  disputes,
  portfolioItems,
  workHistory,
  shareLinks,
} from "@/db/schema";
import { DOCUMENT_LABELS } from "@/core/verification/requirements";
import { computeTrustScore } from "@/core/trust/score";

const operationalProfileInput = z.object({
  aboutText: z.string().max(2000).optional(),
  foundedYear: z.number().int().min(1900).max(2100).optional(),
  employeeRangeLabel: z.string().max(60).optional(),
  monthlyCapacityQty: z.number().int().positive().optional(),
  monthlyCapacityUnit: z.enum(["pcs", "yds", "units", "kg", "sets"]).optional(),
  moqQty: z.number().int().positive().optional(),
  moqUnit: z.enum(["pcs", "yds", "units", "kg", "sets"]).optional(),
  leadTimeMinDays: z.number().int().positive().optional(),
  leadTimeMaxDays: z.number().int().positive().optional(),
});

// V6 — the vendor's own view of the profile buyers see, plus the trust
// score and sharing controls that only the owner-side ever gets.
// Deliberately reuses the same tables `buyerRouter.vendorProfile`
// reads (§3.1's boundary is about buyers, not about this endpoint) but
// keeps its own resolver — the two callers need different fields (this
// one always returns the case even before it's published) and different
// policies (`vendor:viewProfile`, not `buyer:searchAndViewVendors`).
export const profileRouter = router({
  myProfile: procedure.meta({ policy: "vendor:viewProfile" }).query(async ({ ctx }) => {
    const companyId = ctx.companyId!;
    const [company] = await db.select().from(companies).where(eq(companies.id, companyId)).limit(1);
    if (!company) throwDomainError("NOT_FOUND", "Company not found.");

    const [profile] = await db.select().from(vendorProfiles).where(eq(vendorProfiles.companyId, companyId)).limit(1);
    const categoryRows = await db.select({ category: companyCategories.category }).from(companyCategories).where(eq(companyCategories.companyId, companyId));

    const [verificationCase] = await db.select().from(verificationCases).where(eq(verificationCases.companyId, companyId)).limit(1);
    const checks = verificationCase
      ? (await db.select().from(verificationChecks).where(eq(verificationChecks.caseId, verificationCase.id))).map((c) => ({
          documentType: c.documentType,
          label: DOCUMENT_LABELS[c.documentType],
          status: c.status,
          updatedAt: c.updatedAt,
        }))
      : [];

    const verifiedCount = checks.filter((c) => c.status === "verified").length;

    const [disputeAgg] = await db
      .select({
        total: sql<number>`count(*)::int`,
        resolvedAgainstVendor: sql<number>`count(*) filter (where ${disputes.outcome} = 'buyer_favour')::int`,
      })
      .from(disputes)
      .where(eq(disputes.vendorCompanyId, companyId));

    const trustScore = computeTrustScore({
      requiredCheckCount: checks.length,
      verifiedCheckCount: verifiedCount,
      companyCreatedAt: company.createdAt,
      now: new Date(),
      disputesAgainstVendor: disputeAgg?.total ?? 0,
      disputesResolvedAgainstVendor: disputeAgg?.resolvedAgainstVendor ?? 0,
    });

    const [share] = await db.select().from(shareLinks).where(eq(shareLinks.companyId, companyId)).limit(1);

    return {
      companyId: company.id,
      name: company.name,
      city: profile?.city ?? null,
      state: profile?.state ?? null,
      categories: categoryRows.map((r) => r.category),
      publishedAt: profile?.publishedAt ?? null,
      aboutText: profile?.aboutText ?? null,
      foundedYear: profile?.foundedYear ?? null,
      employeeRangeLabel: profile?.employeeRangeLabel ?? null,
      monthlyCapacityQty: profile?.monthlyCapacityQty ?? null,
      monthlyCapacityUnit: profile?.monthlyCapacityUnit ?? null,
      moqQty: profile?.moqQty ?? null,
      moqUnit: profile?.moqUnit ?? null,
      leadTimeMinDays: profile?.leadTimeMinDays ?? null,
      leadTimeMaxDays: profile?.leadTimeMaxDays ?? null,
      verification: verificationCase
        ? { status: verificationCase.status, submittedAt: verificationCase.submittedAt, decidedAt: verificationCase.decidedAt, checks }
        : null,
      trustScore,
      shareUrl: share ? `/p/${share.token}` : null,
    };
  }),

  updateOperationalProfile: procedure
    .meta({ policy: "vendor:editCompanyDetails" })
    .input(operationalProfileInput)
    .mutation(async ({ ctx, input }) => {
      await db.update(vendorProfiles).set({ ...input, updatedAt: new Date() }).where(eq(vendorProfiles.companyId, ctx.companyId!));
      return { ok: true };
    }),

  createShareLink: procedure.meta({ policy: "vendor:manageShareLinks" }).mutation(async ({ ctx }) => {
    const companyId = ctx.companyId!;
    const [existing] = await db.select().from(shareLinks).where(eq(shareLinks.companyId, companyId)).limit(1);
    if (existing) return { token: existing.token };

    const token = crypto.randomUUID().replace(/-/g, "");
    await db.insert(shareLinks).values({ companyId, token });
    await writeAudit({
      actorType: "user",
      actorId: ctx.userId,
      actorLabel: ctx.email ?? "vendor",
      eventType: "profile.share_link_created",
      context: {},
      subjectType: "company",
      subjectId: companyId,
    });
    return { token };
  }),

  // Portfolio — V7. `kind: "photo" | "catalogue"` both point at a
  // completed upload in the `portfolio` bucket; `kind: "link"` carries
  // label + url and no upload.
  listPortfolio: procedure.meta({ policy: "vendor:viewProfile" }).query(async ({ ctx }) => {
    const rows = await db.select().from(portfolioItems).where(eq(portfolioItems.companyId, ctx.companyId!));
    return rows;
  }),

  addPortfolioUpload: procedure
    .meta({ policy: "vendor:editPortfolio" })
    .input(z.object({ kind: z.enum(["photo", "catalogue"]), uploadId: z.uuid(), label: z.string().max(200).optional() }))
    .mutation(async ({ ctx, input }) => {
      const [upload] = await db.select().from(uploads).where(eq(uploads.id, input.uploadId)).limit(1);
      if (!upload || upload.companyId !== ctx.companyId || upload.status !== "completed" || upload.bucket !== "portfolio") {
        throwDomainError("FORBIDDEN", "This upload was not completed by your company.");
      }
      const [row] = await db
        .insert(portfolioItems)
        .values({ companyId: ctx.companyId!, kind: input.kind, uploadId: input.uploadId, label: input.label ?? upload.originalFilename })
        .returning();
      return row;
    }),

  // V7's per-catalogue-file "Replace" — updates the existing row's
  // uploadId/label in place rather than remove+add, so the item keeps
  // its id and position in the list instead of jumping to the end.
  replacePortfolioUpload: procedure
    .meta({ policy: "vendor:editPortfolio" })
    .input(z.object({ itemId: z.uuid(), uploadId: z.uuid(), label: z.string().max(200).optional() }))
    .mutation(async ({ ctx, input }) => {
      const [upload] = await db.select().from(uploads).where(eq(uploads.id, input.uploadId)).limit(1);
      if (!upload || upload.companyId !== ctx.companyId || upload.status !== "completed" || upload.bucket !== "portfolio") {
        throwDomainError("FORBIDDEN", "This upload was not completed by your company.");
      }
      const [row] = await db
        .update(portfolioItems)
        .set({ uploadId: input.uploadId, label: input.label ?? upload.originalFilename })
        .where(and(eq(portfolioItems.id, input.itemId), eq(portfolioItems.companyId, ctx.companyId!)))
        .returning();
      if (!row) throwDomainError("NOT_FOUND", "Portfolio item not found.");
      return row;
    }),

  addPortfolioLink: procedure
    .meta({ policy: "vendor:editPortfolio" })
    .input(z.object({ label: z.string().min(1).max(120), url: z.url() }))
    .mutation(async ({ ctx, input }) => {
      const [row] = await db
        .insert(portfolioItems)
        .values({ companyId: ctx.companyId!, kind: "link", label: input.label, url: input.url })
        .returning();
      return row;
    }),

  removePortfolioItem: procedure
    .meta({ policy: "vendor:editPortfolio" })
    .input(z.object({ itemId: z.uuid() }))
    .mutation(async ({ ctx, input }) => {
      await db.delete(portfolioItems).where(and(eq(portfolioItems.id, input.itemId), eq(portfolioItems.companyId, ctx.companyId!)));
      return { ok: true };
    }),

  listWorkHistory: procedure.meta({ policy: "vendor:viewProfile" }).query(async ({ ctx }) => {
    return db.select().from(workHistory).where(eq(workHistory.companyId, ctx.companyId!));
  }),

  addWorkHistory: procedure
    .meta({ policy: "vendor:editPortfolio" })
    .input(
      z.object({
        clientName: z.string().min(1).max(200),
        description: z.string().min(1).max(500),
        periodLabel: z.string().min(1).max(80),
        status: z.enum(["completed", "in_progress"]),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const [row] = await db.insert(workHistory).values({ companyId: ctx.companyId!, ...input }).returning();
      return row;
    }),

  removeWorkHistory: procedure
    .meta({ policy: "vendor:editPortfolio" })
    .input(z.object({ itemId: z.uuid() }))
    .mutation(async ({ ctx, input }) => {
      await db.delete(workHistory).where(and(eq(workHistory.id, input.itemId), eq(workHistory.companyId, ctx.companyId!)));
      return { ok: true };
    }),

  // Settings (V10) — no mockup for the buyer equivalent (OI-7: "mirrors
  // V10 minus vendor sections"), but every mutation below is
  // account-type-neutral, so both sides can call it.
  updateAccount: procedure
    .meta({ policy: "authed" })
    .input(z.object({ fullName: z.string().min(2).max(200), phone: z.string().max(20).optional() }))
    .mutation(async ({ ctx, input }) => {
      await db.update(users).set({ fullName: input.fullName, phone: input.phone, updatedAt: new Date() }).where(eq(users.id, ctx.userId!));
      return { ok: true };
    }),

  changePassword: procedure
    .meta({ policy: "authed" })
    .input(z.object({ currentPassword: z.string().min(1), newPassword: z.string().min(8).max(200) }))
    .mutation(async ({ ctx, input }) => {
      const [user] = await db.select().from(users).where(eq(users.id, ctx.userId!)).limit(1);
      if (!user?.passwordHash || !(await verifyPassword(user.passwordHash, input.currentPassword))) {
        throwDomainError("VALIDATION_FAILED", "Current password is incorrect.");
      }
      const passwordHash = await hashPassword(input.newPassword);
      // FR-AUTH-008: bump session_version so every other session
      // (including the browser this request came from, next request
      // on) is signed out — same mechanism T-0.5 built for revocation.
      await db
        .update(users)
        .set({ passwordHash, sessionVersion: sql`${users.sessionVersion} + 1`, updatedAt: new Date() })
        .where(eq(users.id, ctx.userId!));
      await writeAudit({
        actorType: "user",
        actorId: ctx.userId,
        actorLabel: ctx.email ?? "user",
        eventType: "auth.password_changed",
        context: {},
        subjectType: "user",
        subjectId: ctx.userId!,
      });
      return { ok: true };
    }),

  // "deactivateAccount" carries the same allowed-roles (owner-only) in
  // both matrices, but the policy string's scope prefix ("vendor:" /
  // "buyer:") is static per-procedure and this one page serves both
  // account types — so this is `authed` with a manual assertCan()
  // against whichever matrix ctx.accountType actually is, rather than
  // two near-duplicate procedures for one identical rule.
  deactivateAccount: procedure.meta({ policy: "authed" }).mutation(async ({ ctx }) => {
    assertCan(ctx.accountType!, ctx.role, "deactivateAccount");
    await db.update(companies).set({ status: "deactivated", updatedAt: new Date() }).where(eq(companies.id, ctx.companyId!));
    await writeAudit({
      actorType: "user",
      actorId: ctx.userId,
      actorLabel: ctx.email ?? "vendor",
      eventType: "profile.account_deactivated",
      context: {},
      subjectType: "company",
      subjectId: ctx.companyId!,
    });
    return { ok: true };
  }),
});
