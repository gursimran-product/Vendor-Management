CREATE TYPE "public"."document_type" AS ENUM('gst_certificate', 'pan_card', 'coi_mca', 'udyam_msme', 'factory_license', 'iec_code', 'cancelled_cheque', 'address_proof', 'epfo_esic', 'itr_ack', 'sedex_smeta', 'iso_9001', 'other');--> statement-breakpoint
CREATE TABLE "category_document_rules" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"category" "vendor_category" NOT NULL,
	"document_type" "document_type" NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "category_document_rules_category_document_type_unique" UNIQUE("category","document_type")
);
--> statement-breakpoint
CREATE TABLE "platform_settings" (
	"id" text PRIMARY KEY DEFAULT 'singleton' NOT NULL,
	"review_target_hours" integer DEFAULT 8 NOT NULL,
	"dispute_resolution_target_days" integer DEFAULT 5 NOT NULL,
	"cert_expiry_reminder_days" integer DEFAULT 60 NOT NULL,
	"reupload_grace_period_days" integer DEFAULT 14 NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "platform_settings_is_singleton" CHECK ("platform_settings"."id" = 'singleton')
);
--> statement-breakpoint

-- T-0.14: seeded reference/config data, not demo fixtures — seeded here
-- in the migration itself (not T-0.16's `pnpm seed` skeleton) so both
-- tables are populated after any `supabase db reset` or fresh deploy,
-- with no dependency on a separate seed step having run. FR-SET-003/
-- 004: "seeded, not editable" in v3.0 (restored at U-16).
INSERT INTO platform_settings (id) VALUES ('singleton');--> statement-breakpoint

-- FR-SET-004 / FR-VER-001: only the *category-conditional* documents —
-- the always-required baseline (gst_certificate, pan_card,
-- cancelled_cheque, address_proof, epfo_esic) is FR-VER-001's own
-- separate `baseline{...}` term, not duplicated per category here.
--
-- No literal 16-row table exists in the ERD; this is a reasoned
-- extension from PRD's worked examples ("Full-package → GST, PAN, MCA,
-- Bank, Factory license; Exporter → …, IEC code; Design studio/ODM →
-- GST, PAN, Bank only") and FR-VER-001 AC-1/AC-2 (design_odm excludes
-- factory_license/iec; exporter includes iec) — flagged here as a
-- judgment call, not a literal spec transcription:
--   * The five manufacturing/production categories require proof of
--     incorporation and a factory license.
--   * exporter additionally requires an IEC code (and incorporation).
--   * design_odm and the nine product-segment categories (ladies_
--     apparel .. industrial_safety) describe WHAT a vendor makes, not
--     their legal/manufacturing structure, and get no documented
--     conditional requirement — they carry only the universal baseline.
INSERT INTO category_document_rules (category, document_type) VALUES
	('full_package', 'coi_mca'), ('full_package', 'factory_license'),
	('cmt_jobwork', 'coi_mca'), ('cmt_jobwork', 'factory_license'),
	('fabric_mill', 'coi_mca'), ('fabric_mill', 'factory_license'),
	('printing_dyeing', 'coi_mca'), ('printing_dyeing', 'factory_license'),
	('trims_packaging', 'coi_mca'), ('trims_packaging', 'factory_license'),
	('exporter', 'coi_mca'), ('exporter', 'iec_code');--> statement-breakpoint

-- Read-only for the app role — nothing in v3.0 writes to either table
-- (both are "seeded, not editable" until U-16 restores the admin
-- editing screen). Same reasoning already used for staff_users (T-0.4).
GRANT SELECT ON platform_settings TO app_user;--> statement-breakpoint
GRANT SELECT ON category_document_rules TO app_user;
