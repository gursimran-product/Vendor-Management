CREATE TYPE "public"."upload_bucket" AS ENUM('documents', 'portfolio', 'evidence');--> statement-breakpoint
CREATE TYPE "public"."upload_status" AS ENUM('pending', 'completed');--> statement-breakpoint
CREATE TABLE "uploads" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"company_id" uuid NOT NULL,
	"bucket" "upload_bucket" NOT NULL,
	"storage_key" text NOT NULL,
	"original_filename" text NOT NULL,
	"mime_type" text NOT NULL,
	"byte_size" integer NOT NULL,
	"status" "upload_status" DEFAULT 'pending' NOT NULL,
	"uploaded_by" uuid NOT NULL,
	"intent_expires_at" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"completed_at" timestamp with time zone,
	CONSTRAINT "uploads_storage_key_unique" UNIQUE("storage_key")
);
--> statement-breakpoint
ALTER TABLE "uploads" ADD CONSTRAINT "uploads_company_id_companies_id_fk" FOREIGN KEY ("company_id") REFERENCES "public"."companies"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "uploads" ADD CONSTRAINT "uploads_uploaded_by_users_id_fk" FOREIGN KEY ("uploaded_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint

-- T-0.12 / ARCHITECTURE.md §7.7: same tenant-isolation pattern as every
-- other company-scoped table — app_user gets full CRUD, RLS scopes
-- every row to the session's SET LOCAL app.company_id.
GRANT SELECT, INSERT, UPDATE, DELETE ON uploads TO app_user;--> statement-breakpoint

ALTER TABLE uploads ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE uploads FORCE ROW LEVEL SECURITY;--> statement-breakpoint

CREATE POLICY tenant_isolation_uploads ON uploads
  USING (company_id = NULLIF(current_setting('app.company_id', true), '')::uuid);--> statement-breakpoint

-- ARCHITECTURE.md §8.1: three private buckets. `public = false` is the
-- platform's own access gate — combined with the RLS policies below, a
-- client holding only the anon key has no path to any object in them.
INSERT INTO storage.buckets (id, name, public)
VALUES ('documents', 'documents', false), ('portfolio', 'portfolio', false), ('evidence', 'evidence', false)
ON CONFLICT (id) DO NOTHING;--> statement-breakpoint

-- ARCHITECTURE.md §8.2 layer 4 / NFR-PRIV-004: "denies select on the
-- documents bucket to any role other than the service role used by
-- vendor/staff paths." Explicit and self-documenting rather than relying
-- on "no policy exists" — every signed URL in this app is minted by
-- src/integrations/storage/signing.ts using the service role, which
-- bypasses RLS entirely, so `anon`/`authenticated` never legitimately
-- need direct SELECT on any of these three private buckets.
CREATE POLICY tb_private_buckets_deny_direct_select ON storage.objects
  FOR SELECT
  TO anon, authenticated
  USING (bucket_id NOT IN ('documents', 'portfolio', 'evidence'));--> statement-breakpoint

-- Same reasoning for writes: uploads.intent issues a signed-upload
-- token (validated by the storage API itself, independent of this
-- policy) rather than granting the client a standing INSERT policy.
CREATE POLICY tb_private_buckets_deny_direct_insert ON storage.objects
  FOR INSERT
  TO anon, authenticated
  WITH CHECK (bucket_id NOT IN ('documents', 'portfolio', 'evidence'));
