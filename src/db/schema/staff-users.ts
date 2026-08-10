import { pgTable, uuid, text, timestamp } from "drizzle-orm/pg-core";
import { citext } from "./types";
import { staffRoleEnum, staffUserStatusEnum } from "./enums";

// Schema exists per ERD.md §2.5 so U-16 (the admin console) needs no
// migration — but no row is ever created in v3.0. Platform-team actions
// happen on Demo Control instead (see Docs/CLAUDE.md's v3.0 scope box)
// and are attributed to a fixed 'demo_control' audit actor, never a row
// in this table. Do not seed it.
export const staffUsers = pgTable("staff_users", {
  id: uuid("id").primaryKey().defaultRandom(),
  fullName: text("full_name").notNull(),
  email: citext("email").notNull().unique(),
  role: staffRoleEnum("role").notNull(),
  status: staffUserStatusEnum("status").notNull().default("invited"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});
