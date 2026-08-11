import { pgTable, uuid, timestamp, unique } from "drizzle-orm/pg-core";
import { companies } from "./companies";

// Phase 3 (T-3.x), demo-light: bookmark is a lightweight save; a
// managed relationship is the stronger "we work with this vendor" tie
// later phases gate on (messaging's MANAGED_RELATIONSHIP_REQUIRED,
// ERD-CROSSCUTTING.md §6.1) — kept as two separate tables now so that
// gate has real data to check when Phase 4 builds it, rather than a
// refactor.
export const bookmarks = pgTable(
  "bookmarks",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    buyerCompanyId: uuid("buyer_company_id")
      .notNull()
      .references(() => companies.id, { onDelete: "cascade" }),
    vendorCompanyId: uuid("vendor_company_id")
      .notNull()
      .references(() => companies.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [unique("bookmarks_buyer_vendor_key").on(t.buyerCompanyId, t.vendorCompanyId)],
);

export const managedRelationships = pgTable(
  "managed_relationships",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    buyerCompanyId: uuid("buyer_company_id")
      .notNull()
      .references(() => companies.id, { onDelete: "cascade" }),
    vendorCompanyId: uuid("vendor_company_id")
      .notNull()
      .references(() => companies.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [unique("managed_relationships_buyer_vendor_key").on(t.buyerCompanyId, t.vendorCompanyId)],
);
