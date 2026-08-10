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
  // Null for SSO-only accounts (FR-SET-001 AC-1: Disconnect is refused
  // until a password is set, so the account can't become unreachable).
  passwordHash: text("password_hash"),
  // v3.0: set at sign-up time (no email channel to gate on — ERD-AUTH.md
  // FR-AUTH-006 AC-D1). Restored as a real verify-and-resend flow at U-17.
  emailVerifiedAt: timestamp("email_verified_at", { withTimezone: true }),
  // FR-AUTH-007, deferred in demo: phone numbers are collected and
  // format-validated but never verified — this stays null in v3.0.
  phoneVerifiedAt: timestamp("phone_verified_at", { withTimezone: true }),
  // FR-AUTH-008: incrementing this invalidates every existing session at
  // its next request (password change, "sign out everywhere").
  sessionVersion: integer("session_version").notNull().default(0),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});
