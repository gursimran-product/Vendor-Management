import { pgTable, uuid, text, integer, timestamp, unique, check } from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { vendorCategoryEnum, documentTypeEnum } from "./enums";

// ERD-DEFERRED.md FR-SET-003: "seeded, not editable" in v3.0 (FR-SCOPE-
// 017, restored at U-16) — a true singleton, enforced by a fixed text
// PK plus a CHECK constraint that the only legal value is that constant,
// so the table can never hold more than the one row every accessor
// assumes. Defaults are the ERD's documented values (AC-D1).
export const platformSettings = pgTable(
  "platform_settings",
  {
    id: text("id").primaryKey().default("singleton"),
    // FR-SET-003's four editable-at-U-16 values, defaults verbatim.
    reviewTargetHours: integer("review_target_hours").notNull().default(8),
    disputeResolutionTargetDays: integer("dispute_resolution_target_days").notNull().default(5),
    certExpiryReminderDays: integer("cert_expiry_reminder_days").notNull().default(60),
    reuploadGracePeriodDays: integer("reupload_grace_period_days").notNull().default(14),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [check("platform_settings_is_singleton", sql`${t.id} = 'singleton'`)],
);

// ERD-DEFERRED.md FR-SET-004: "Rules mapping each category to its
// required document set" — one row per (category, documentType). Stores
// only the *category-conditional* documents (coi_mca, factory_license,
// iec_code — the ones FR-VER-001's baseline term doesn't already cover
// unconditionally); the always-required baseline is FR-VER-001's own
// separate `baseline{...}` term, not folded in here, so this table
// doesn't carry 16× the same five rows. A category with no conditional
// documents (e.g. design_odm, or a pure product-segment category like
// menswear) legitimately has zero rows — "covers all 16 categories"
// means all 16 are known/considered by the accessor, not that each has
// at least one row.
export const categoryDocumentRules = pgTable(
  "category_document_rules",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    category: vendorCategoryEnum("category").notNull(),
    documentType: documentTypeEnum("document_type").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [unique().on(t.category, t.documentType)],
);
