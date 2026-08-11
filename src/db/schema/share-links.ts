import { pgTable, uuid, text, integer, timestamp } from "drizzle-orm/pg-core";
import { companies } from "./companies";

// V6 "Share profile" → public route `/p/<token>` (ARCHITECTURE.md's
// `(public)/` repo-structure comment). One row per company, created on
// first "Share profile" click and reused thereafter — no expiry/
// revocation flow in this pass, just enough to make the button real.
export const shareLinks = pgTable("share_links", {
  id: uuid("id").primaryKey().defaultRandom(),
  companyId: uuid("company_id")
    .notNull()
    .unique()
    .references(() => companies.id, { onDelete: "cascade" }),
  token: text("token").notNull().unique(),
  viewCount: integer("view_count").notNull().default(0),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});
