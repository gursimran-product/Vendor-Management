CREATE TYPE "public"."audit_actor_type" AS ENUM('user', 'staff', 'system', 'demo_control');--> statement-breakpoint
CREATE TABLE "audit_entries" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"actor_type" "audit_actor_type" NOT NULL,
	"actor_id" uuid,
	"actor_label" text NOT NULL,
	"event_type" text NOT NULL,
	"summary" text NOT NULL,
	"subject_type" text,
	"subject_id" uuid,
	"metadata" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"prev_hash" text,
	"row_hash" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);--> statement-breakpoint

-- FR-AUDIT-002 / ARCHITECTURE.md §16.1: append-only, two independent
-- mechanisms. (1) Grants: the app role gets INSERT + SELECT only, never
-- UPDATE/DELETE. (2) Trigger: raises unconditionally, defending against
-- a future migration that accidentally grants more — same pattern as
-- the account_type immutability trigger in the identity migration.
GRANT INSERT, SELECT ON audit_entries TO app_user;--> statement-breakpoint

CREATE OR REPLACE FUNCTION prevent_audit_entries_mutation()
RETURNS TRIGGER AS $$
BEGIN
  RAISE EXCEPTION 'audit_entries is append-only: % is not permitted', TG_OP;
END;
$$ LANGUAGE plpgsql;--> statement-breakpoint

CREATE TRIGGER trg_audit_entries_append_only
BEFORE UPDATE OR DELETE ON audit_entries
FOR EACH ROW
EXECUTE FUNCTION prevent_audit_entries_mutation();
