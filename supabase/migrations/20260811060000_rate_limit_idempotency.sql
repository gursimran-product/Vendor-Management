CREATE TABLE "rate_limit_counters" (
	"key" text NOT NULL,
	"window_start" timestamp with time zone NOT NULL,
	"count" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "rate_limit_counters_key_window_start_pk" PRIMARY KEY("key","window_start")
);
--> statement-breakpoint
CREATE TABLE "idempotency_keys" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"procedure_path" text NOT NULL,
	"idempotency_key" text NOT NULL,
	"result" jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	CONSTRAINT "idempotency_keys_user_id_procedure_path_idempotency_key_unique" UNIQUE("user_id","procedure_path","idempotency_key")
);
--> statement-breakpoint

-- T-0.13: operational/infra tables, not tenant-facing data — no RLS.
-- Every key/row is constructed entirely server-side from AuthContext
-- (never from raw client-supplied filters), so there's no untrusted
-- input path a Postgres policy would need to guard against; the
-- tenant-isolation concern that RLS solves elsewhere doesn't apply here
-- the way it does to companies/users/uploads. Same reasoning already
-- used for staff_users (T-0.4), scoped up from read-only to full CRUD
-- since both tables are actively written by every request that hits a
-- rate-limited or idempotent-marked procedure.
GRANT SELECT, INSERT, UPDATE ON rate_limit_counters TO app_user;--> statement-breakpoint
GRANT SELECT, INSERT ON idempotency_keys TO app_user;
