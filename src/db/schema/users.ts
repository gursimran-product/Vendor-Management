import { pgTable, uuid, text, timestamp, integer } from "drizzle-orm/pg-core";
import { citext } from "./types";
import { companies } from "./companies";
import { userStatusEnum, companyRoleEnum } from "./enums";

export const users = pgTable("users", {
  id: uuid("id").primaryKey().defaultRandom(),
  // Nullable: FR-AUTH-002 — vendor sign-up creates a user with no company
  // yet ("just your name and email to start"); the company is created in
  // onboarding step 2.
  companyId: uuid("company_id").references(() => companies.id, { onDelete: "cascade" }),
  fullName: text("full_name").notNull(),
  email: citext("email").notNull().unique(),
  phone: text("phone"),
  jobTitle: text("job_title"),
  // Null until a company exists (mirrors companyId).
  role: companyRoleEnum("role"),
  status: userStatusEnum("status").notNull().default("invited"),
  // FR-AUTH-008: incrementing this invalidates every existing session at
  // its next request (password change, "sign out everywhere").
  sessionVersion: integer("session_version").notNull().default(0),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});
