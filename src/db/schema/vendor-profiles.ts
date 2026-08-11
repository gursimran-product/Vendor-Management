import { pgTable, uuid, text, timestamp } from "drizzle-orm/pg-core";
import { companies } from "./companies";

// One row per vendor company, created at onboarding step 1. Kept
// separate from `companies` (whose columns are the account-type-neutral
// core, immutable-by-trigger) rather than widening that table —
// demo-light stand-in for the full V2–V4 profile spread across several
// tables in the real plan.
export const vendorProfiles = pgTable("vendor_profiles", {
  companyId: uuid("company_id")
    .primaryKey()
    .references(() => companies.id, { onDelete: "cascade" }),
  city: text("city").notNull(),
  state: text("state").notNull(),
  bankAccountHolder: text("bank_account_holder"),
  bankIfsc: text("bank_ifsc"),
  bankAccountNumber: text("bank_account_number"),
  // Set once a verification case is approved from Demo Control — makes
  // the vendor discoverable to buyers (FR-VPROF-001's "published"
  // concept, demo-light).
  publishedAt: timestamp("published_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});
