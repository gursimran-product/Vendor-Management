import { pgTable, text, timestamp, integer, primaryKey } from "drizzle-orm/pg-core";

// Sliding-window-counter algorithm (NFR-SEC-012 / IMPLEMENTATION_PLAN.md
// T-0.13 "sliding window"): one row per (key, fixed windowMs bucket).
// A check weights the *previous* bucket's count by how much of it still
// falls inside the trailing window, avoiding the burst-at-the-boundary
// flaw of a plain fixed window while needing only two row reads/writes
// per check — no per-request event log. `key` encodes procedure path +
// subject, e.g. "uploads.intentDocument:company:<uuid>".
export const rateLimitCounters = pgTable(
  "rate_limit_counters",
  {
    key: text("key").notNull(),
    windowStart: timestamp("window_start", { withTimezone: true }).notNull(),
    count: integer("count").notNull().default(0),
  },
  (t) => [primaryKey({ columns: [t.key, t.windowStart] })],
);
