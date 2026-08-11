import { z } from "zod";
import { eq, and, isNotNull } from "drizzle-orm";
import { router, throwDomainError } from "../trpc";
import { procedure } from "../procedure";
import { db } from "@/db/client";
import {
  companies,
  vendorProfiles,
  companyCategories,
  verificationCases,
  verificationChecks,
  bookmarks,
  managedRelationships,
} from "@/db/schema";
import { DOCUMENT_LABELS } from "@/core/verification/requirements";

const companyIdInput = z.object({ companyId: z.uuid() });

async function categoriesFor(companyId: string) {
  const rows = await db.select({ category: companyCategories.category }).from(companyCategories).where(eq(companyCategories.companyId, companyId));
  return rows.map((r) => r.category);
}

// Phase 3 (T-3.3), demo-light: a single discover list, no filters,
// search, or ranking — just the privacy boundary's shape (§3.1): a
// buyer only ever gets company/city/state/category, never a document or
// bank field, because this query never selects from those tables.
export const buyerRouter = router({
  discover: procedure.meta({ policy: "buyer:searchAndViewVendors" }).query(async () => {
    const rows = await db
      .select({
        companyId: companies.id,
        name: companies.name,
        city: vendorProfiles.city,
        state: vendorProfiles.state,
        publishedAt: vendorProfiles.publishedAt,
      })
      .from(companies)
      .innerJoin(vendorProfiles, eq(vendorProfiles.companyId, companies.id))
      .where(and(eq(companies.accountType, "vendor"), isNotNull(vendorProfiles.publishedAt)));

    const categoryRows = await db.select().from(companyCategories);
    const categoriesByCompany = new Map<string, string[]>();
    for (const row of categoryRows) {
      const list = categoriesByCompany.get(row.companyId) ?? [];
      list.push(row.category);
      categoriesByCompany.set(row.companyId, list);
    }

    return rows.map((r) => ({ ...r, categories: categoriesByCompany.get(r.companyId) ?? [] }));
  }),

  // B3, demo-light: verification *outcomes and dates* only (§3.1) — the
  // check rows carry a document type and a status, never a file or a
  // link to one, because this query never joins `documents` or
  // `uploads`. Bank fields don't exist on this shape at all.
  vendorProfile: procedure
    .meta({ policy: "buyer:searchAndViewVendors" })
    .input(companyIdInput)
    .query(async ({ ctx, input }) => {
      const [company] = await db
        .select({ id: companies.id, name: companies.name, accountType: companies.accountType })
        .from(companies)
        .where(eq(companies.id, input.companyId))
        .limit(1);
      if (!company || company.accountType !== "vendor") throwDomainError("NOT_FOUND", "Vendor not found.");

      const [profile] = await db.select().from(vendorProfiles).where(eq(vendorProfiles.companyId, input.companyId)).limit(1);
      if (!profile?.publishedAt) throwDomainError("NOT_FOUND", "Vendor not found.");

      const categories = await categoriesFor(input.companyId);

      const [verificationCase] = await db
        .select({
          status: verificationCases.status,
          decidedAt: verificationCases.decidedAt,
          submittedAt: verificationCases.submittedAt,
          requiredCheckCount: verificationCases.requiredCheckCount,
          id: verificationCases.id,
        })
        .from(verificationCases)
        .where(eq(verificationCases.companyId, input.companyId))
        .limit(1);

      const checks = verificationCase
        ? (
            await db.select().from(verificationChecks).where(eq(verificationChecks.caseId, verificationCase.id))
          ).map((c) => ({ label: DOCUMENT_LABELS[c.documentType], status: c.status }))
        : [];

      const [bookmark] = await db
        .select({ id: bookmarks.id })
        .from(bookmarks)
        .where(and(eq(bookmarks.buyerCompanyId, ctx.companyId!), eq(bookmarks.vendorCompanyId, input.companyId)))
        .limit(1);
      const [managed] = await db
        .select({ id: managedRelationships.id })
        .from(managedRelationships)
        .where(and(eq(managedRelationships.buyerCompanyId, ctx.companyId!), eq(managedRelationships.vendorCompanyId, input.companyId)))
        .limit(1);

      return {
        companyId: company.id,
        name: company.name,
        city: profile.city,
        state: profile.state,
        categories,
        verification: verificationCase
          ? { status: verificationCase.status, decidedAt: verificationCase.decidedAt, submittedAt: verificationCase.submittedAt, checks }
          : null,
        isBookmarked: Boolean(bookmark),
        isManaged: Boolean(managed),
      };
    }),

  toggleBookmark: procedure
    .meta({ policy: "buyer:bookmarkVendor" })
    .input(companyIdInput)
    .mutation(async ({ ctx, input }) => {
      const [existing] = await db
        .select({ id: bookmarks.id })
        .from(bookmarks)
        .where(and(eq(bookmarks.buyerCompanyId, ctx.companyId!), eq(bookmarks.vendorCompanyId, input.companyId)))
        .limit(1);

      if (existing) {
        await db.delete(bookmarks).where(eq(bookmarks.id, existing.id));
        return { bookmarked: false };
      }
      await db.insert(bookmarks).values({ buyerCompanyId: ctx.companyId!, vendorCompanyId: input.companyId });
      return { bookmarked: true };
    }),

  listBookmarked: procedure.meta({ policy: "buyer:bookmarkVendor" }).query(async ({ ctx }) => {
    const rows = await db
      .select({ companyId: companies.id, name: companies.name, city: vendorProfiles.city, state: vendorProfiles.state })
      .from(bookmarks)
      .innerJoin(companies, eq(companies.id, bookmarks.vendorCompanyId))
      .leftJoin(vendorProfiles, eq(vendorProfiles.companyId, companies.id))
      .where(eq(bookmarks.buyerCompanyId, ctx.companyId!));
    return rows;
  }),

  startManagedRelationship: procedure
    .meta({ policy: "buyer:manageManagedVendors" })
    .input(companyIdInput)
    .mutation(async ({ ctx, input }) => {
      await db
        .insert(managedRelationships)
        .values({ buyerCompanyId: ctx.companyId!, vendorCompanyId: input.companyId })
        .onConflictDoNothing();
      return { ok: true };
    }),

  listManaged: procedure.meta({ policy: "buyer:manageManagedVendors" }).query(async ({ ctx }) => {
    const rows = await db
      .select({ companyId: companies.id, name: companies.name, city: vendorProfiles.city, state: vendorProfiles.state })
      .from(managedRelationships)
      .innerJoin(companies, eq(companies.id, managedRelationships.vendorCompanyId))
      .leftJoin(vendorProfiles, eq(vendorProfiles.companyId, companies.id))
      .where(eq(managedRelationships.buyerCompanyId, ctx.companyId!));
    return rows;
  }),
});
