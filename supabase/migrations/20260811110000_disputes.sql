CREATE TYPE "public"."dispute_outcome" AS ENUM('buyer_favour', 'vendor_favour', 'partial', 'no_action');--> statement-breakpoint
CREATE TYPE "public"."dispute_status" AS ENUM('awaiting_vendor_response', 'ready_for_decision', 'resolved', 'withdrawn');--> statement-breakpoint
CREATE TABLE "disputes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"buyer_company_id" uuid NOT NULL,
	"vendor_company_id" uuid NOT NULL,
	"order_reference" text NOT NULL,
	"category" text NOT NULL,
	"description" text NOT NULL,
	"status" "dispute_status" DEFAULT 'awaiting_vendor_response' NOT NULL,
	"response" text,
	"outcome" "dispute_outcome",
	"reasoning" text,
	"decided_by_actor_type" "audit_actor_type",
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"responded_at" timestamp with time zone,
	"decided_at" timestamp with time zone
);
--> statement-breakpoint
ALTER TABLE "disputes" ADD CONSTRAINT "disputes_buyer_company_id_companies_id_fk" FOREIGN KEY ("buyer_company_id") REFERENCES "public"."companies"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "disputes" ADD CONSTRAINT "disputes_vendor_company_id_companies_id_fk" FOREIGN KEY ("vendor_company_id") REFERENCES "public"."companies"("id") ON DELETE cascade ON UPDATE no action;