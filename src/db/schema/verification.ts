import { pgTable, uuid, text, integer, timestamp } from "drizzle-orm/pg-core";
import { verificationCaseStatusEnum, verificationCheckStatusEnum, documentTypeEnum, auditActorTypeEnum } from "./enums";
import { companies } from "./companies";

// Demo-minimum verification case (FR-VER-003 lite) — one open case per
// company enforced in application code (issueSubmission), not a partial
// unique index; the full state machine and idempotent job scheduling is
// Phase 2 (T-2.1–T-2.4) scope, deferred for this MVP session.
export const verificationCases = pgTable("verification_cases", {
  id: uuid("id").primaryKey().defaultRandom(),
  companyId: uuid("company_id")
    .notNull()
    .references(() => companies.id, { onDelete: "cascade" }),
  status: verificationCaseStatusEnum("status").notNull().default("in_review"),
  requiredCheckCount: integer("required_check_count").notNull(),
  // Reject / request-resubmission reason, surfaced verbatim to the
  // vendor — the one Demo Control invariant this session keeps whole.
  reason: text("reason"),
  decidedByActorType: auditActorTypeEnum("decided_by_actor_type"),
  submittedAt: timestamp("submitted_at", { withTimezone: true }).notNull().defaultNow(),
  decidedAt: timestamp("decided_at", { withTimezone: true }),
});

export const verificationChecks = pgTable("verification_checks", {
  id: uuid("id").primaryKey().defaultRandom(),
  caseId: uuid("case_id")
    .notNull()
    .references(() => verificationCases.id, { onDelete: "cascade" }),
  documentType: documentTypeEnum("document_type").notNull(),
  status: verificationCheckStatusEnum("status").notNull().default("pending"),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});
