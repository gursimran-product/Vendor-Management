import { pgTable, uuid, text, timestamp } from "drizzle-orm/pg-core";
import { disputeStatusEnum, disputeOutcomeEnum, auditActorTypeEnum } from "./enums";
import { companies } from "./companies";

// Phase 5 (T-5.1), demo-light: the claim (`description`) and the
// vendor's `response` live on the same row rather than a
// `dispute_events` log with per-event visibility flags — the
// asymmetric-visibility rule (§7.9.3 / OI-3) is enforced by the router
// only ever selecting `response` into a buyer-facing payload once
// `status = 'resolved'`, never by a flag on the data itself.
export const disputes = pgTable("disputes", {
  id: uuid("id").primaryKey().defaultRandom(),
  buyerCompanyId: uuid("buyer_company_id")
    .notNull()
    .references(() => companies.id, { onDelete: "cascade" }),
  vendorCompanyId: uuid("vendor_company_id")
    .notNull()
    .references(() => companies.id, { onDelete: "cascade" }),
  orderReference: text("order_reference").notNull(),
  category: text("category").notNull(),
  description: text("description").notNull(),
  status: disputeStatusEnum("status").notNull().default("awaiting_vendor_response"),
  response: text("response"),
  outcome: disputeOutcomeEnum("outcome"),
  reasoning: text("reasoning"),
  decidedByActorType: auditActorTypeEnum("decided_by_actor_type"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  respondedAt: timestamp("responded_at", { withTimezone: true }),
  decidedAt: timestamp("decided_at", { withTimezone: true }),
});
