import { eq, inArray } from "drizzle-orm";
import { db } from "./client";
import { platformSettings, categoryDocumentRules } from "./schema/settings";
import { vendorCategoryEnum } from "./schema/enums";
import type { InferSelectModel } from "drizzle-orm";

export type VendorCategory = (typeof vendorCategoryEnum.enumValues)[number];

// Docs/CLAUDE.md §5.1: "platform_settings is read through an accessor
// even though nothing edits it [in v3.0]" — this file is that accessor.
// No consumer anywhere in the app should query these two tables
// directly; every literal SLA window, reminder period, or per-category
// document list must come from here (FR-SET-003/004's DoD).

export type PlatformSettings = InferSelectModel<typeof platformSettings>;

export async function getPlatformSettings(): Promise<PlatformSettings> {
  const [row] = await db.select().from(platformSettings).where(eq(platformSettings.id, "singleton")).limit(1);
  if (!row) {
    // Genuinely unreachable once the seed migration has run — surfaced
    // loudly rather than silently falling back to hardcoded defaults,
    // which is exactly the failure mode this accessor exists to prevent.
    throw new Error("platform_settings has no seeded row — has the T-0.14 migration been applied?");
  }
  return row;
}

// FR-SET-004: the category-conditional documents only — FR-VER-001's
// always-required baseline (gst_certificate, pan_card, cancelled_cheque,
// address_proof, epfo_esic) is that requirement's own separate term,
// not duplicated into this table or this function's return value.
// T-2.2's requiredChecks() is the consumer that unions this with the
// baseline and the vendor's declared-inapplicable checks.
export async function getCategoryConditionalDocuments(categories: VendorCategory[]): Promise<string[]> {
  if (categories.length === 0) return [];
  const rows = await db
    .select({ documentType: categoryDocumentRules.documentType })
    .from(categoryDocumentRules)
    .where(inArray(categoryDocumentRules.category, categories));
  return [...new Set(rows.map((r) => r.documentType))];
}
