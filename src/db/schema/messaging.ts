import { pgTable, uuid, text, timestamp, unique } from "drizzle-orm/pg-core";
import { companies } from "./companies";
import { users } from "./users";
import { uploads } from "./uploads";

// Phase 4 (T-4.1), demo-light: one thread per (buyer, vendor) pair —
// buyers initiate, vendors may only reply (enforced in the router, not
// the schema). No client_nonce idempotency or denormalised unread
// counters (T-4.1's full scope) — unread is a plain `readAt IS NULL`
// query, cheap enough at demo scale.
export const threads = pgTable(
  "threads",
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
  (t) => [unique("threads_buyer_vendor_key").on(t.buyerCompanyId, t.vendorCompanyId)],
);

export const messages = pgTable("messages", {
  id: uuid("id").primaryKey().defaultRandom(),
  threadId: uuid("thread_id")
    .notNull()
    .references(() => threads.id, { onDelete: "cascade" }),
  senderCompanyId: uuid("sender_company_id")
    .notNull()
    .references(() => companies.id, { onDelete: "cascade" }),
  senderUserId: uuid("sender_user_id")
    .notNull()
    .references(() => users.id),
  body: text("body").notNull(),
  // V9/B6 both foreground a catalogue-PDF attachment bubble — this was
  // cut from the original MVP-light pass (T-4.3) for schedule, not
  // correctness; reuses the `evidence` bucket (unrestricted for both
  // account types, unlike `documents`) rather than adding a fourth
  // bucket to ARCHITECTURE.md §8.1's fixed three.
  attachmentUploadId: uuid("attachment_upload_id").references(() => uploads.id),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  // Null until the *other* party in the thread reads it — a thread only
  // ever has two companies, so a single nullable timestamp per message
  // is enough (no per-recipient read-receipt table needed at this
  // scale).
  readAt: timestamp("read_at", { withTimezone: true }),
});
