import { pgEnum } from "drizzle-orm/pg-core";

// Every value here must match ERD.md §2 exactly — a value in code but not
// in the ERD (or vice versa) is a defect (ERD.md §11.3 check 4).

export const companyAccountTypeEnum = pgEnum("company_account_type", ["vendor", "buyer"]);

export const companyStatusEnum = pgEnum("company_status", ["active", "deactivated"]);

export const userStatusEnum = pgEnum("user_status", ["invited", "active", "suspended"]);

export const staffUserStatusEnum = pgEnum("staff_user_status", ["invited", "active", "disabled"]);

// One shared enum for vendor (5) and buyer (3 of the same 5) company
// roles — ERD.md §2.5. Which subset an account_type may use is an RBAC
// concern (T-0.8), not a schema concern.
export const companyRoleEnum = pgEnum("company_role", [
  "owner",
  "admin",
  "merchandiser",
  "finance",
  "viewer",
]);

// Platform staff roles — schema exists per ERD.md §2.5, but no row is ever
// created in v3.0 (Demo Control stands in for the admin console; see
// Docs/CLAUDE.md's v3.0 scope box). Restored at U-16.
export const staffRoleEnum = pgEnum("staff_role", [
  "super_admin",
  "verification_reviewer",
  "dispute_mediator",
  "read_only",
]);

// The 16-category taxonomy — ERD.md §2.1. Shared by vendor "business
// domain" selection and buyer "what are you sourcing" chips.
export const vendorCategoryEnum = pgEnum("vendor_category", [
  "full_package",
  "cmt_jobwork",
  "fabric_mill",
  "printing_dyeing",
  "trims_packaging",
  "design_odm",
  "exporter",
  "ladies_apparel",
  "menswear",
  "kidswear",
  "ethnicwear",
  "sportswear",
  "winterwear",
  "leather_goods",
  "home_textiles",
  "industrial_safety",
]);

// ERD.md §2.6: 'demo_control' is deliberately distinct from 'system' —
// an operator's decision on Demo Control must never read back as an
// automatic one. Retired at U-16 in favour of 'staff'; historic rows
// keep the value.
export const auditActorTypeEnum = pgEnum("audit_actor_type", ["user", "staff", "system", "demo_control"]);

// ARCHITECTURE.md §8.1 bucket layout — matches Supabase Storage bucket
// ids exactly, so a row's `bucket` value is usable directly as the
// storage API's bucket argument with no translation table.
export const uploadBucketEnum = pgEnum("upload_bucket", ["documents", "portfolio", "evidence"]);

// T-0.12's own two-call lifecycle (FR-DOC-001): 'pending' from
// uploads.intent, 'completed' once uploads.complete attaches it. The
// fuller scan_status state machine (pending/clean/infected) is T-1.6's
// build, not this task's — see IMPLEMENTATION_PLAN.md T-0.12 vs T-1.6
// Build lines.
export const uploadStatusEnum = pgEnum("upload_status", ["pending", "completed"]);

// ERD.md §2.2 — the 13 document types, verbatim.
export const documentTypeEnum = pgEnum("document_type", [
  "gst_certificate",
  "pan_card",
  "coi_mca",
  "udyam_msme",
  "factory_license",
  "iec_code",
  "cancelled_cheque",
  "address_proof",
  "epfo_esic",
  "itr_ack",
  "sedex_smeta",
  "iso_9001",
  "other",
]);

// Demo-light document lifecycle: one row per (company, documentType), no
// versioning (ERD.md §3.5's superseded-by chain is Phase-1-full scope,
// deferred for the MVP session — see PROGRESS.md).
export const documentStatusEnum = pgEnum("document_status", ["missing", "uploaded"]);

// Demo-minimum verification case, standing in for the full FR-VER-008
// state machine (T-2.1) — Phase 2 scope. `in_review` covers both
// `new_submission` and `manual_review` for this build.
export const verificationCaseStatusEnum = pgEnum("verification_case_status", [
  "in_review",
  "approved",
  "rejected",
]);

export const verificationCheckStatusEnum = pgEnum("verification_check_status", [
  "pending",
  "verified",
  "failed",
]);

// Demo-minimum dispute lifecycle, standing in for the full ERD.md §6.3
// state machine + dispute_events visible_to_buyer/visible_to_vendor
// event log (T-5.1) — here, asymmetric visibility is just "which
// columns a query selects", not per-event flags.
export const disputeStatusEnum = pgEnum("dispute_status", [
  "awaiting_vendor_response",
  "ready_for_decision",
  "resolved",
  "withdrawn",
]);

export const disputeOutcomeEnum = pgEnum("dispute_outcome", ["buyer_favour", "vendor_favour", "partial", "no_action"]);

// V7 "Portfolio & catalogue" — a photo/catalogue item always carries an
// upload (documents/portfolio bucket); a link item never does.
export const portfolioItemKindEnum = pgEnum("portfolio_item_kind", ["photo", "catalogue", "link"]);

// V6/V7 "Past companies & work history" — demo-light, vendor-entered
// only. The full model (buyer-confirmed, feeding the trust score's
// on-time-delivery component per OI-1) is out of scope for this pass;
// see src/core/trust/score.ts.
export const workHistoryStatusEnum = pgEnum("work_history_status", ["completed", "in_progress"]);

// Docs/CLAUDE.md §8 traps table: "Assuming MOQ is always 'pcs' — units
// vary by category." Used for both monthly capacity and MOQ (B2/B3/V6
// operational-capabilities fields).
export const quantityUnitEnum = pgEnum("quantity_unit", ["pcs", "yds", "units", "kg", "sets"]);
