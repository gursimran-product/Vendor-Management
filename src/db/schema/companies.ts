import { pgTable, uuid, text, timestamp } from "drizzle-orm/pg-core";
import { companyAccountTypeEnum, companyStatusEnum } from "./enums";

export const companies = pgTable("companies", {
  id: uuid("id").primaryKey().defaultRandom(),
  // Immutable after creation — enforced by a BEFORE UPDATE trigger, not
  // just application code (ERD.md FR-AUTH-004, ARCHITECTURE.md §5.2 P4).
  accountType: companyAccountTypeEnum("account_type").notNull(),
  status: companyStatusEnum("status").notNull().default("active"),
  name: text("name").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});
