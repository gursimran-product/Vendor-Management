import { pgTable, uuid, timestamp, unique } from "drizzle-orm/pg-core";
import { companies } from "./companies";
import { vendorCategoryEnum } from "./enums";

// Shared by both account types: a vendor's business-domain multi-select
// (PRD §7.2 step 1) and a buyer's "what are you sourcing" chips (PRD
// §8.2) are the same underlying relation against the same 16-value
// taxonomy (ERD.md §2.1).
export const companyCategories = pgTable(
  "company_categories",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    companyId: uuid("company_id")
      .notNull()
      .references(() => companies.id, { onDelete: "cascade" }),
    category: vendorCategoryEnum("category").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [unique("company_categories_company_id_category_key").on(table.companyId, table.category)],
);
