import { pgTable, uuid, text, integer, timestamp } from "drizzle-orm/pg-core";
import { companies } from "./companies";
import { quantityUnitEnum } from "./enums";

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
  // B2/B3/V6 "operational capabilities" — V3's full company-profile step
  // (legal entity name, team invites, social links) is not built this
  // pass (see PROGRESS.md's Phase-1-light scope note); these are just
  // the fields buyer discovery/profile screens actually render.
  aboutText: text("about_text"),
  foundedYear: integer("founded_year"),
  employeeRangeLabel: text("employee_range_label"),
  monthlyCapacityQty: integer("monthly_capacity_qty"),
  monthlyCapacityUnit: quantityUnitEnum("monthly_capacity_unit"),
  moqQty: integer("moq_qty"),
  moqUnit: quantityUnitEnum("moq_unit"),
  leadTimeMinDays: integer("lead_time_min_days"),
  leadTimeMaxDays: integer("lead_time_max_days"),
  // Set once a verification case is approved from Demo Control — makes
  // the vendor discoverable to buyers (FR-VPROF-001's "published"
  // concept, demo-light).
  publishedAt: timestamp("published_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});
