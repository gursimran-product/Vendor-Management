CREATE TYPE "public"."quantity_unit" AS ENUM('pcs', 'yds', 'units', 'kg', 'sets');--> statement-breakpoint
ALTER TABLE "vendor_profiles" ADD COLUMN "about_text" text;--> statement-breakpoint
ALTER TABLE "vendor_profiles" ADD COLUMN "founded_year" integer;--> statement-breakpoint
ALTER TABLE "vendor_profiles" ADD COLUMN "employee_range_label" text;--> statement-breakpoint
ALTER TABLE "vendor_profiles" ADD COLUMN "monthly_capacity_qty" integer;--> statement-breakpoint
ALTER TABLE "vendor_profiles" ADD COLUMN "monthly_capacity_unit" "quantity_unit";--> statement-breakpoint
ALTER TABLE "vendor_profiles" ADD COLUMN "moq_qty" integer;--> statement-breakpoint
ALTER TABLE "vendor_profiles" ADD COLUMN "moq_unit" "quantity_unit";--> statement-breakpoint
ALTER TABLE "vendor_profiles" ADD COLUMN "lead_time_min_days" integer;--> statement-breakpoint
ALTER TABLE "vendor_profiles" ADD COLUMN "lead_time_max_days" integer;--> statement-breakpoint
ALTER TABLE "documents" ADD COLUMN "expires_at" timestamp with time zone;