import { pgTable, uuid, text, jsonb, timestamp, unique } from "drizzle-orm/pg-core";

// ERD-CROSSCUTTING.md §6.2 / FR-XC-004: results cached 24h keyed by
// (user, procedure, key). No FK on user_id — same reasoning as
// audit_entries: a cache row outliving the user row it references for
// a few hours is harmless, and this table gets no compliance
// requirement that would demand referential integrity.
export const idempotencyKeys = pgTable(
  "idempotency_keys",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id").notNull(),
    procedurePath: text("procedure_path").notNull(),
    idempotencyKey: text("idempotency_key").notNull(),
    // JSON-serialised procedure result. Internal cache only — never
    // touches superjson/the wire — so Date/Map/Set inputs round-trip as
    // whatever JSON.stringify produces (ISO strings, plain objects). No
    // current caller stores a Date in a cached result; revisit if one does.
    result: jsonb("result").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  },
  (t) => [unique().on(t.userId, t.procedurePath, t.idempotencyKey)],
);
