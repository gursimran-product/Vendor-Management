import { pgTable, uuid, text, timestamp, jsonb } from "drizzle-orm/pg-core";
import { auditActorTypeEnum } from "./enums";

// No FK constraints on actorId/subjectId — deliberate. An append-only
// compliance log must remain insertable and readable even if the row it
// references is later modified in ways referential integrity would
// otherwise fight (and actorId can point at users OR staff_users
// depending on actorType, which a single FK can't express anyway).
export const auditEntries = pgTable("audit_entries", {
  id: uuid("id").primaryKey().defaultRandom(),
  actorType: auditActorTypeEnum("actor_type").notNull(),
  actorId: uuid("actor_id"),
  actorLabel: text("actor_label").notNull(),
  eventType: text("event_type").notNull(),
  summary: text("summary").notNull(),
  subjectType: text("subject_type"),
  subjectId: uuid("subject_id"),
  metadata: jsonb("metadata").notNull().default({}),
  // Hash chain (ERD.md §1.7 FR-AUDIT-003) — deferred to U-4. Nullable
  // and left unpopulated so that upgrade backfills rather than migrates.
  prevHash: text("prev_hash"),
  rowHash: text("row_hash"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});
