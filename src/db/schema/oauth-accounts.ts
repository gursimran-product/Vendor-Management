import { pgTable, uuid, text, timestamp, unique } from "drizzle-orm/pg-core";
import { users } from "./users";

// Hand-rolled instead of an Auth.js Adapter's own accounts table — the
// session strategy here is JWT + a custom session_version revocation
// check (ERD-AUTH.md FR-AUTH-008), which a stock adapter doesn't provide
// either way, so there is nothing an adapter would save us.
export const oauthAccounts = pgTable(
  "oauth_accounts",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    provider: text("provider").notNull(),
    providerAccountId: text("provider_account_id").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    unique("oauth_accounts_provider_account_key").on(table.provider, table.providerAccountId),
    unique("oauth_accounts_user_id_provider_key").on(table.userId, table.provider),
  ],
);
