import { z } from "zod";
import { eq, and, sql } from "drizzle-orm";
import { router, throwDomainError } from "../trpc";
import { procedure } from "../procedure";
import { db } from "@/db/client";
import { companies, vendorProfiles, companyCategories, verificationCases, verificationChecks, shareLinks } from "@/db/schema";
import { DOCUMENT_LABELS } from "@/core/verification/requirements";

// `/p/<token>` (V6 "Share profile") — unauthenticated, so this is a
// second read path onto the same privacy-safe shape `buyerRouter`
// exposes: outcomes and dates only, never a document or bank field
// (§3.1). No session context exists here to gate on account type, which
// is exactly why this query — like buyer.vendorProfile — never selects
// from `documents` or `uploads` in the first place.
export const publicRouter = router({
  sharedProfile: procedure
    .meta({ policy: "public" })
    .input(z.object({ token: z.string().min(1) }))
    .query(async ({ input }) => {
      const [share] = await db.select().from(shareLinks).where(eq(shareLinks.token, input.token)).limit(1);
      if (!share) throwDomainError("NOT_FOUND", "This share link is invalid or has expired.");

      await db.update(shareLinks).set({ viewCount: sql`${shareLinks.viewCount} + 1` }).where(eq(shareLinks.id, share.id));

      const [company] = await db
        .select({ id: companies.id, name: companies.name, accountType: companies.accountType })
        .from(companies)
        .where(eq(companies.id, share.companyId))
        .limit(1);
      if (!company || company.accountType !== "vendor") throwDomainError("NOT_FOUND", "Vendor not found.");

      const [profile] = await db.select().from(vendorProfiles).where(eq(vendorProfiles.companyId, share.companyId)).limit(1);
      if (!profile?.publishedAt) throwDomainError("NOT_FOUND", "This profile is not yet published.");

      const categories = (
        await db.select({ category: companyCategories.category }).from(companyCategories).where(eq(companyCategories.companyId, share.companyId))
      ).map((r) => r.category);

      const [verificationCase] = await db
        .select({ status: verificationCases.status, decidedAt: verificationCases.decidedAt, id: verificationCases.id })
        .from(verificationCases)
        .where(and(eq(verificationCases.companyId, share.companyId), eq(verificationCases.status, "approved")))
        .limit(1);

      const checks = verificationCase
        ? (await db.select().from(verificationChecks).where(eq(verificationChecks.caseId, verificationCase.id))).map((c) => ({
            label: DOCUMENT_LABELS[c.documentType],
            status: c.status,
          }))
        : [];

      return {
        name: company.name,
        city: profile.city,
        state: profile.state,
        categories,
        verification: verificationCase ? { status: verificationCase.status, decidedAt: verificationCase.decidedAt, checks } : null,
      };
    }),
});
