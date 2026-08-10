-- citext backs the case-insensitive email columns below (ERD.md §5.8
-- normalisation rule). gen_random_uuid() used by uuid PK defaults is
-- built into Postgres core since v13 — no pgcrypto extension needed.
CREATE EXTENSION IF NOT EXISTS citext;--> statement-breakpoint
CREATE TYPE "public"."company_account_type" AS ENUM('vendor', 'buyer');--> statement-breakpoint
CREATE TYPE "public"."company_role" AS ENUM('owner', 'admin', 'merchandiser', 'finance', 'viewer');--> statement-breakpoint
CREATE TYPE "public"."company_status" AS ENUM('active', 'deactivated');--> statement-breakpoint
CREATE TYPE "public"."staff_role" AS ENUM('super_admin', 'verification_reviewer', 'dispute_mediator', 'read_only');--> statement-breakpoint
CREATE TYPE "public"."staff_user_status" AS ENUM('invited', 'active', 'disabled');--> statement-breakpoint
CREATE TYPE "public"."user_status" AS ENUM('invited', 'active', 'suspended');--> statement-breakpoint
CREATE TYPE "public"."vendor_category" AS ENUM('full_package', 'cmt_jobwork', 'fabric_mill', 'printing_dyeing', 'trims_packaging', 'design_odm', 'exporter', 'ladies_apparel', 'menswear', 'kidswear', 'ethnicwear', 'sportswear', 'winterwear', 'leather_goods', 'home_textiles', 'industrial_safety');--> statement-breakpoint
CREATE TABLE "companies" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"account_type" "company_account_type" NOT NULL,
	"status" "company_status" DEFAULT 'active' NOT NULL,
	"name" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "users" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"company_id" uuid,
	"full_name" text NOT NULL,
	"email" "citext" NOT NULL,
	"phone" text,
	"job_title" text,
	"role" "company_role",
	"status" "user_status" DEFAULT 'invited' NOT NULL,
	"session_version" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "users_email_unique" UNIQUE("email")
);
--> statement-breakpoint
CREATE TABLE "staff_users" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"full_name" text NOT NULL,
	"email" "citext" NOT NULL,
	"role" "staff_role" NOT NULL,
	"status" "staff_user_status" DEFAULT 'invited' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "staff_users_email_unique" UNIQUE("email")
);
--> statement-breakpoint
CREATE TABLE "company_categories" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"company_id" uuid NOT NULL,
	"category" "vendor_category" NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "company_categories_company_id_category_key" UNIQUE("company_id","category")
);
--> statement-breakpoint
ALTER TABLE "users" ADD CONSTRAINT "users_company_id_companies_id_fk" FOREIGN KEY ("company_id") REFERENCES "public"."companies"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "company_categories" ADD CONSTRAINT "company_categories_company_id_companies_id_fk" FOREIGN KEY ("company_id") REFERENCES "public"."companies"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint

-- FR-AUTH-004 / ARCHITECTURE.md §5.2 P4: account_type is mutually
-- exclusive and immutable, enforced structurally — not by convention,
-- not only in application code. A raw SQL UPDATE under the app role
-- must raise, independent of any TypeScript ever being called.
CREATE OR REPLACE FUNCTION prevent_account_type_change()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.account_type IS DISTINCT FROM OLD.account_type THEN
    RAISE EXCEPTION 'companies.account_type is immutable and cannot be changed once set (company %)', OLD.id;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;--> statement-breakpoint

CREATE TRIGGER trg_companies_account_type_immutable
BEFORE UPDATE ON companies
FOR EACH ROW
EXECUTE FUNCTION prevent_account_type_change();--> statement-breakpoint

-- FR-AUTH-044 / ARCHITECTURE.md §7.7: tenant isolation via
-- SET LOCAL app.company_id per transaction. RLS is bypassed for
-- superusers and BYPASSRLS roles — the `postgres` role used for
-- migrations does NOT have policies enforced against it, so a
-- non-superuser application role is required for these policies to mean
-- anything at runtime. Password is a local-dev-only placeholder; T-0.5
-- wires the real connection string once the app's query layer exists.
DO $$
BEGIN
  IF NOT EXISTS (SELECT FROM pg_catalog.pg_roles WHERE rolname = 'app_user') THEN
    CREATE ROLE app_user LOGIN PASSWORD 'app_user_local_dev_password';
  END IF;
END
$$;--> statement-breakpoint

GRANT USAGE ON SCHEMA public TO app_user;--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE, DELETE ON companies, users, company_categories TO app_user;--> statement-breakpoint
-- staff_users is not tenant-scoped (global staff registry, empty in
-- v3.0) — read-only for the app role, no RLS needed on it here.
GRANT SELECT ON staff_users TO app_user;--> statement-breakpoint

ALTER TABLE companies ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE companies FORCE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE users ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE users FORCE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE company_categories ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE company_categories FORCE ROW LEVEL SECURITY;--> statement-breakpoint

-- companies: reading/changing an existing company is tenant-scoped;
-- creating a brand-new one during sign-up necessarily happens before
-- any app.company_id session exists, so INSERT is unrestricted here.
CREATE POLICY tenant_isolation_companies_select ON companies
  FOR SELECT
  USING (id = NULLIF(current_setting('app.company_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY tenant_isolation_companies_update ON companies
  FOR UPDATE
  USING (id = NULLIF(current_setting('app.company_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY tenant_isolation_companies_delete ON companies
  FOR DELETE
  USING (id = NULLIF(current_setting('app.company_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY companies_insert_unrestricted ON companies
  FOR INSERT
  WITH CHECK (true);--> statement-breakpoint

-- users / company_categories: fully tenant-scoped for now. The
-- pre-onboarding case (a vendor's first user exists before their
-- company does, FR-AUTH-002) has no company_id to scope by yet — T-0.5/
-- T-1.1 will decide whether that insert goes through a service-role
-- bypass or a refined policy once the real sign-up procedure exists.
CREATE POLICY tenant_isolation_users ON users
  USING (company_id = NULLIF(current_setting('app.company_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY tenant_isolation_company_categories ON company_categories
  USING (company_id = NULLIF(current_setting('app.company_id', true), '')::uuid);