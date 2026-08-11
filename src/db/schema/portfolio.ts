import { pgTable, uuid, text, timestamp } from "drizzle-orm/pg-core";
import { portfolioItemKindEnum, workHistoryStatusEnum } from "./enums";
import { companies } from "./companies";
import { uploads } from "./uploads";

// V7: photos and catalogue files both point at an upload (portfolio
// bucket); a link item carries a label + URL instead and no upload.
export const portfolioItems = pgTable("portfolio_items", {
  id: uuid("id").primaryKey().defaultRandom(),
  companyId: uuid("company_id")
    .notNull()
    .references(() => companies.id, { onDelete: "cascade" }),
  kind: portfolioItemKindEnum("kind").notNull(),
  uploadId: uuid("upload_id").references(() => uploads.id),
  label: text("label"),
  url: text("url"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

// V6/V7 "Past companies & work history" — vendor-entered, demo-light
// (see enums.ts's comment on workHistoryStatusEnum).
export const workHistory = pgTable("work_history", {
  id: uuid("id").primaryKey().defaultRandom(),
  companyId: uuid("company_id")
    .notNull()
    .references(() => companies.id, { onDelete: "cascade" }),
  clientName: text("client_name").notNull(),
  description: text("description").notNull(),
  periodLabel: text("period_label").notNull(),
  status: workHistoryStatusEnum("status").notNull().default("completed"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});
