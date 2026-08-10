# TrustBridge — Technical Architecture & Implementation Plan

**Status:** v3.0 — **demo build, vendor + buyer scope** · companion to `Docs/PRD.md`
**Date:** 2026-08-10
**Scope:** Full-stack architecture for the vendor / buyer / admin platform described in the PRD, covering all 46 mockup screens, every documented use case, and the edge cases each one implies.

> ### ⚠️ This is a demo build — read this first
>
> **Target: a working demo for a handful of users, at ₹0 / $0 recurring cost.** Every technology below is on a free tier or self-hosted. There are **no paid services, no per-call API fees, and no real money movement** anywhere in this design.
>
> Four consequences that shape everything:
>
> 1. **Verification providers are mocked.** Real GSTIN/PAN/MCA/Udyam lookups cost ₹5–20 per call through a KYC aggregator, and penny-drop moves real money. The demo uses a deterministic mock provider (§9.3) that can produce *any* outcome on demand — which makes the demo better, not worse, because every failure path is reproducible.
> 2. **Synthetic data only.** No real GST certificates, PAN cards, bank details, or personal data go into the demo. This is a hard rule (P10) and it is what removes the DPDP Act, data-residency, pen-test, and WORM-retention burden from this phase.
> 3. **No SMS anywhere.** Indian transactional SMS requires DLT registration (~₹5,900 entity fee plus weeks of lead time) before a single message sends. The demo drops SMS entirely — TOTP covers 2FA, email and in-app cover notifications.
> 4. **One deployable, not four.** Vendor and buyer ship as route groups in a single Next.js app.
> 5. **The admin console is not built (v3.0).** Vendor and buyer flows are the demo. The eleven admin screens are replaced by one hidden **Demo Control** page (§17) that simulates platform-team decisions — approve a vendor, reject a document with a reason, issue a dispute decision. This cuts ~20 ideal-days while preserving every behaviour the vendor and buyer flows depend on.
> 6. **No notification system.** No email, no SMS, no notification centre. Unread message badges remain, because they are part of messaging working.
>
> **§30 is the production upgrade path** — every shortcut taken here is listed there with its trigger and its real cost, so nothing is silently lost. Read it before this demo is put in front of real vendors or real documents.

---

## Table of contents

1. [Architectural principles](#1-architectural-principles)
2. [Tech stack — decisions and rationale](#2-tech-stack--decisions-and-rationale)
3. [System topology](#3-system-topology)
4. [Repository structure](#4-repository-structure)
5. [Domain model & database schema](#5-domain-model--database-schema)
6. [State machines](#6-state-machines)
7. [Identity, authentication & authorization](#7-identity-authentication--authorization)
8. [Document storage & the buyer-privacy boundary](#8-document-storage--the-buyer-privacy-boundary)
9. [Verification subsystem](#9-verification-subsystem)
10. [Discovery & search](#10-discovery--search)
11. [Trust score engine](#11-trust-score-engine)
12. [Messaging & realtime](#12-messaging--realtime)
13. [Disputes & mediation](#13-disputes--mediation)
14. [Background jobs, scheduling & SLAs](#14-background-jobs-scheduling--slas)
15. [Notifications](#15-notifications)
16. [Audit log & compliance](#16-audit-log--compliance)
17. [Admin console](#17-admin-console)
18. [Reporting & analytics](#18-reporting--analytics)
19. [Frontend architecture](#19-frontend-architecture)
20. [Mobile responsiveness strategy](#20-mobile-responsiveness-strategy)
21. [API design](#21-api-design)
22. [Cross-cutting concerns](#22-cross-cutting-concerns)
23. [Edge case register](#23-edge-case-register)
24. [Security & compliance posture](#24-security--compliance-posture)
25. [Testing strategy](#25-testing-strategy)
26. [Environments, CI/CD & operations](#26-environments-cicd--operations)
27. [Performance budgets & scaling plan](#27-performance-budgets--scaling-plan)
28. [Delivery phases](#28-delivery-phases)
29. [Risk register](#29-risk-register)
30. [Production upgrade path](#30-production-upgrade-path)

---

## 1. Architectural principles

These are the constraints every decision below is measured against. They come directly from the PRD, not from generic best practice.

| # | Principle | Consequence |
|---|---|---|
| P1 | **The buyer-privacy boundary is absolute.** Buyers see verification *outcomes*, never document contents or bank details. | Enforced at the storage-policy and query layers, not the UI. A buyer session can never obtain a signed URL for a compliance document. See §8. |
| P2 | **The audit log is the system of record for trust.** "Immutable and exportable for compliance." | Append-only table, no UPDATE/DELETE grants. *(v3.0 demo: entries are written and the append-only trigger is enforced; hash chaining, the A7 UI and export are deferred — nothing in the demo reads them.)* See §16. |
| P3 | **Verification is hybrid and never fully automatic.** Passing all automated checks routes to `Manual review`, never to `Approved`. | The state machine forbids an auto-approve transition. A human decision is always recorded with an actor — in the v3.0 demo that decision is made in **Demo Control** (§17) rather than A3, but it is still an explicit, attributed, audited action. See §6.1, §9. |
| P4 | **Account type is mutually exclusive** (vendor XOR buyer, PRD §4.5). | Enforced by a DB constraint and by separate authorization contexts. No dual-role code paths exist. |
| P5 | **Configuration is data, not code.** SLAs, required documents per category, reminder windows, security toggles are all admin-editable (PRD §9.9). | A `platform_settings` singleton plus a `category_document_rules` table drive runtime behaviour, including the "N/M checks" denominator. |
| P6 | **Two visual systems, one product.** Industry (vendor/admin) and editorial (buyer) are deliberate, not drift. | Theme is a route-group-scoped CSS custom-property set, not per-component conditionals. See §19.3. |
| P7 | **Desktop-only surfaces fail gracefully, never silently.** Onboarding step 3 and the admin console are desktop-only by design. | An explicit interstitial, not a broken layout or a hidden route. See §20.4. |
| P8 | **Every external dependency can fail.** GST/PAN/MCA APIs, penny-drop, email, SMS. | Every integration is idempotent, retried with backoff, circuit-broken, and degrades to the manual review queue rather than blocking a vendor. See §9.4. |
| P9 | **Data residency is India** *(deferred — see P10)*. Compliance documents of Indian entities fall under the DPDP Act 2023. | Database region set to Mumbai (`ap-south-1`) where the free tier allows it. Full residency guarantees are a production concern; see §24 and §30. |
| P10 | **Demo means synthetic data only.** No real GST certificates, PAN cards, bank details, or personal data enter this system. | This single constraint is what makes ₹0 hosting defensible. It removes DPDP obligations, statutory retention, WORM storage, and pen-testing from *this phase* — not from the product. Enforced by a seed-data-only policy and a visible environment banner. Breaking it invalidates §24. |
| P11 | **Zero recurring cost is a design constraint, not an aspiration.** | Every dependency must have a free tier that comfortably fits two users, or be self-hosted. Anything metered per call is mocked. When a free tier is outgrown, §30 names the trigger and the replacement. |

---

## 2. Tech stack — decisions and rationale

### 2.1 The stack

Everything below is free tier or self-hosted. The **Cost** column is actual recurring spend at demo scale.

| Layer | Choice | Cost | Why this and not the alternative |
|---|---|---|---|
| Language | **TypeScript** (strict) | free | One language across app, domain logic, and scripts. `strict: true`, `noUncheckedIndexedAccess: true`. |
| Runtime | **Node.js 22 LTS** | free | Stable LTS through the build window. |
| Web framework | **Next.js 15 (App Router) + React 19** | free | Server Components keep document-heavy pages fast without a large client bundle; route groups map cleanly onto the two visual themes and three personas; Server Actions cover form-heavy onboarding. One framework serves UI, API, and scheduled endpoints — which is what collapses four deployables into one. |
| Styling | **Tailwind CSS v4** | free | The mockups are bespoke (hairline borders, square corners, 1px-gap grids). Utility CSS with a token layer beats fighting an opinionated component library. v4's CSS-first `@theme` makes the dual-theme setup clean. |
| Headless primitives | **Radix UI** | free | Accessible dialog/select/tabs/toggle/tooltip primitives, unstyled. Covers the dispute modal, role dropdowns, tab chips and toggles — and delivers much of `NFR-A11Y-*` for free. |
| API layer | **tRPC v11** | free | End-to-end type safety with zero codegen. |
| Validation | **Zod v3** | free | One schema shared by tRPC input validation, form validation, and parsing. |
| Database | **Supabase Postgres 16** (free tier) | **₹0** | 500MB, region-selectable (choose Mumbai). Relational model with heavy join/aggregate needs; native FTS + `pg_trgm` covers discovery; RLS available for defence in depth. Free tier pauses after ~7 days idle and resumes on request — acceptable for a demo, documented in §26.3. |
| ORM / query | **Drizzle ORM** | free | SQL-first, no query-engine binary, migrations are readable SQL in version control. Reporting queries drop to raw SQL cleanly. |
| Object storage | **Supabase Storage** (free tier) | **₹0** | 1GB, private buckets, signed URLs with TTL — exactly the primitives §8 needs. Same vendor as the database means one service to configure. *Fallback if outgrown:* Cloudflare R2 (10GB free, zero egress fees). |
| Auth | **Auth.js (NextAuth) v5** | free | Self-hosted. Google OAuth (free to register) + email/password credentials. TOTP 2FA via `otplib`. *Rejected:* Clerk/WorkOS — generous free tiers, but they meter MAU and add a hosted identity dependency for capability two users don't need. Microsoft OAuth dropped for the demo: one fewer app registration to maintain. |
| Realtime | **Polling — TanStack Query `refetchInterval`** | free | 5s while a live view is focused, paused when the tab is hidden. At two users this is indistinguishable from push, needs no long-lived connections, and deletes an entire deployable. *Rejected:* SSE — serverless execution-duration caps make held-open connections fragile. Supabase Realtime is available free if push ever becomes necessary. |
| Background jobs | **Next.js `after()` + Vercel Cron** | free | Post-response work (notifications, mock check execution) runs in `after()`. Nightly work (expiry sweep, trust reconcile, SLA sweep) is one idempotent `POST /api/cron/nightly` guarded by a shared secret, declared in `vercel.json` and invoked by Vercel Cron. *Rejected:* BullMQ + Redis — an entire queueing subsystem for jobs that, with mocked providers, finish in milliseconds. |
| Rate limiting | **Postgres counters** | free | A `rate_limit_counters` table with a sliding window. At two users, Redis buys nothing. |
| Verification APIs | **Mock provider (deterministic)** | **₹0** | Real aggregators charge per call and penny-drop moves real money. The mock implements the identical `VerificationProvider` interface (§9.3) and is *pattern-driven*, so any outcome — verified, name mismatch, cancelled GSTIN, provider timeout — is reproducible on demand. Swapping in a real provider is one adapter file. |
| Email | **None (v3.0)** — not even a sink | **₹0** | The whole notification system is deferred (§15, U-17). Every state change a vendor or buyer cares about is visible in-app on a polled screen, and a demo never leaves the platform. *v2.0 shipped a `sent_emails` sink with a viewer; that returns at U-17.* |
| SMS | **None** | **₹0** | Indian transactional SMS requires DLT registration (~₹5,900 entity fee, weeks of lead time) before the first message sends. Dropped entirely. |
| Antivirus | **Stub scanner** (interface preserved) | **₹0** | Real scanning needs a long-running ClamAV process. The stub marks files `clean` while the `scan_status` state machine stays fully implemented, so wiring a real scanner later touches one module. **This is a real security gap — see §30.** |
| Observability | **Vercel logs + Sentry free tier** (optional) | **₹0** | Sentry free covers 5k errors/month. *Rejected:* OpenTelemetry + Grafana — infrastructure cost and operational burden for a two-user demo. |
| Hosting | **Vercel Hobby** | **₹0** | Zero-config Next.js deploys, per-PR preview environments, 100GB bandwidth. **Licence note:** Hobby is non-commercial only — if this becomes commercial, Pro is $20/month (§30). *Rejected:* AWS ECS Fargate + RDS Multi-AZ + ElastiCache ≈ $150–250/month for a demo two people use. |
| Cron trigger | **Vercel Cron** (`vercel.json`) | free | Hobby allows 2 cron jobs at daily granularity — we need exactly one, daily, so it fits without upgrading. Same platform as the deployment: no cross-system secret, no second CI service. *Fallback:* a GitHub Actions scheduled workflow hitting the same endpoint, if sub-daily runs are ever needed on Hobby. |
| Repo | **Single Next.js app, pnpm** | free | *Rejected:* Turborepo with four deployables — real benefit at four apps, pure overhead at one. Internal boundaries are preserved as directories (§4). |
| Testing | **Vitest + Playwright** | free | Unit/integration/E2E. *Rejected:* Testcontainers — spins a real Postgres per suite, slow on free CI; a dedicated Supabase test schema suffices. Load testing dropped (§25). |
| IaC | **None** — dashboard + committed config | free | *Rejected:* Terraform — two managed services configured once. `supabase/config.toml` and `vercel.json` are committed; setup is a README checklist. |

**Total recurring cost: ₹0 / $0.** Upgrade triggers are named in §30.

### 2.2 Explicitly rejected options

- **AWS (ECS Fargate + RDS Multi-AZ + ElastiCache + CloudFront/WAF)** — the production-correct answer and roughly $150–250/month. Indefensible for a demo two people use. Vercel + Supabase free tiers give the same developer experience at zero cost.
- **A queueing subsystem (BullMQ + Redis)** — justified when jobs are slow, retried and numerous. With mocked providers, "jobs" are function calls finishing in milliseconds. `after()` plus one nightly cron endpoint covers every scheduled behaviour the ERD requires.
- **A separate realtime service** — polling at two users is the honest choice; see the Realtime row.
- **Real KYC / penny-drop integrations** — per-call fees and real money movement, for a demo whose *interesting* behaviour is the failure paths a mock reproduces on command.
- **SMS of any kind** — DLT registration is a weeks-long, paid, India-specific prerequisite that buys a demo nothing.
- **A separate SPA + standalone API** — doubles the surface for no gain. Server Components plus tRPC already give a server-rendered, low-bundle app with typed RPC.
- **MongoDB / document store** — the model is deeply relational (companies → members → documents → verification cases → audit entries) with reporting aggregations. Wrong tool at any budget.
- **Elasticsearch** — Postgres FTS + trigram handles orders of magnitude more vendors than a demo will hold. Migration trigger in §10.4.
- **Storing documents in the database** — objects go to Supabase Storage; the DB holds metadata and access policy only. The free-tier database is 500MB and files would consume it immediately.

---

## 3. System topology

```mermaid
flowchart TB
    subgraph Client
      VB["Vendor + Buyer browser<br/>(desktop / mobile)"]
      AD["Admin browser<br/>(desktop only)"]
    end

    subgraph Vercel["Vercel Hobby — free"]
      APP["Next.js 15 app<br/>route groups:<br/>(vendor) · (buyer) · (admin)<br/>+ tRPC + cron endpoint"]
    end

    subgraph Supabase["Supabase — free tier"]
      PG[("Postgres 16<br/>500MB · Mumbai")]
      ST[("Storage 1GB<br/>documents / portfolio / evidence")]
    end

    subgraph Internal["In-process modules (no external cost)"]
      MOCK["Mock verification provider<br/>GSTIN · PAN · MCA · Udyam · penny-drop"]
      AV["Stub AV scanner"]
    end

    CRON["Vercel Cron<br/>nightly 03:00 IST"]

    VB --> APP
    AD --> APP
    VB -. "poll 5s" .-> APP
    APP --> PG & ST
    APP --> MOCK & MAIL & AV
    CRON -- "POST /api/cron/nightly<br/>(shared secret)" --> APP
```

**Two runtime services in total: Vercel and Supabase** (plus GitHub for source and CI). All free. Nothing is metered per call.

### 3.1 One deployment, three route groups — and what that costs us

The production design in v1.0 put the admin console on its own subdomain and deployment. The demo consolidates it into a route group (`/admin`) inside the single Next.js app, guarded by role.

**What we keep:**
- **Separate auth realm in software** — admin sessions use a distinct cookie name and secret, and a marketplace session is never accepted for an admin route (`FR-ADM-001` is preserved in behaviour).
- **Server-side authorization** on every admin procedure, unchanged (§7.6).

**What we lose — stated plainly:**
- **Blast-radius isolation.** Admin route code now lives in the same application as buyer-facing code. An XSS or dependency compromise on the marketplace side is no longer structurally walled off from admin functionality.
- **Network-level restriction.** There is no separate origin to put behind an IP allowlist or VPN.
- **Independent deploy cadence.** Admin changes redeploy everything.

**Why that's acceptable *for a demo* and not beyond it:** with synthetic data (P10) there is nothing behind the admin console worth stealing. The moment real vendor documents enter the system, the separate deployment returns — §30 records this as upgrade **U-1**, and it is a half-day change because the route-group boundary already matches the future app boundary.

---

## 4. Repository structure

One application, with the internal boundaries that mattered in the multi-app design preserved as directories. `src/core` remains framework-free and independently testable — that discipline is what keeps §30's upgrades cheap.

```
trustbridge/
├── src/
│   ├── app/
│   │   ├── (auth)/           # /login, /signup, /verify-email — role toggle lives here
│   │   ├── (vendor)/         # Industry theme
│   │   │   ├── onboarding/{domain,profile,documents,submitted}
│   │   │   ├── overview/ verification/ profile/ documents/
│   │   │   ├── portfolio/ messages/ disputes/ settings/
│   │   ├── (buyer)/          # editorial theme
│   │   │   ├── discover/ vendors/[slug]/ bookmarked/
│   │   │   ├── working-with/ messages/ disputes/[id]/ settings/
│   │   ├── (admin)/admin/    # Industry theme — own auth realm, desktop-only
│   │   │   ├── login/ dashboard/ queue/ disputes/ reports/
│   │   │   ├── team/ audit-log/ settings/ sent-emails/
│   │   ├── (public)/         # shared profile links (/p/<token>), legal pages
│   │   └── api/
│   │       ├── trpc/[trpc]/  # tRPC handler
│   │       └── cron/nightly/ # secret-guarded scheduled work
│   ├── core/                 # domain logic: state machines, trust score,
│   │                         # required-doc resolution, SLA computation.
│   │                         # ZERO framework imports — pure + unit tested.
│   ├── db/                   # Drizzle schema, migrations, seed, repositories
│   ├── auth/                 # Auth.js config, session shapes, RBAC policy engine
│   ├── integrations/         # provider interfaces + mock implementations
│   │   ├── verification/     # mock KYC + mock penny-drop (swap point)
│   │   └── antivirus/        # stub scanner (swap point)
│   │                         # email/ returns at U-17
│   ├── server/               # tRPC routers, middleware, policy enforcement
│   └── ui/                   # shared primitives + BOTH theme token sets
├── supabase/                 # config.toml, migrations, seed
├── vercel.json               # cron schedule, headers
├── .github/workflows/        # ci.yml
└── Docs/                     # PRD.md, ARCHITECTURE.md, ERD.md, mockups
```

**Dependency rules (enforced by ESLint boundaries):**
- `src/core` imports nothing but types — no Next.js, no Drizzle, no network. Domain rules stay testable without a database or a browser.
- `src/app` never imports `src/db` directly; it goes through `src/server`.
- `src/integrations` is only ever reached through its interfaces, so the mock→real swap is a single-file change per provider.

**Why keep the boundaries when it's one app?** Because §30's upgrades — extracting the admin app, adding a real queue, swapping in real providers — are only cheap if the seams already exist. Collapsing the *deployment* is a cost decision; collapsing the *architecture* would be a mistake we'd pay for later.

---

## 5. Domain model & database schema

### 5.1 Entity relationship overview

```mermaid
erDiagram
    COMPANY ||--o{ USER : "employs"
    COMPANY ||--o| VENDOR_PROFILE : "has (if type=vendor)"
    COMPANY ||--o{ COMPANY_CATEGORY : "operates in"
    COMPANY ||--o{ DOCUMENT : "submits"
    COMPANY ||--o{ VERIFICATION_CASE : "undergoes"
    VERIFICATION_CASE ||--o{ VERIFICATION_CHECK : "contains"
    VERIFICATION_CHECK }o--o| DOCUMENT : "evidenced by"
    VENDOR_PROFILE ||--o{ PORTFOLIO_ITEM : "shows"
    VENDOR_PROFILE ||--o{ WORK_HISTORY : "lists"
    VENDOR_PROFILE ||--o{ EXTERNAL_LINK : "links"
    COMPANY ||--o{ RELATIONSHIP : "as buyer"
    COMPANY ||--o{ RELATIONSHIP : "as vendor"
    RELATIONSHIP ||--o{ DISPUTE : "may raise"
    DISPUTE ||--o{ DISPUTE_EVENT : "timeline"
    DISPUTE ||--o{ EVIDENCE : "attachments"
    THREAD ||--o{ MESSAGE : "contains"
    MESSAGE ||--o{ ATTACHMENT : "carries"
    STAFF_USER ||--o{ AUDIT_ENTRY : "actor"
    VENDOR_PROFILE ||--o{ TRUST_SCORE_SNAPSHOT : "scored"
```

### 5.2 Core tables

Written as Drizzle-shaped definitions; abbreviated to the columns that carry meaning.

#### `companies`
```ts
id            uuid pk
account_type  enum('vendor','buyer')       // P4 — immutable after creation
legal_name    text
trade_name    text
entity_type   enum('proprietorship','partnership','llp','private_limited',
                   'public_limited','opc','huf','trust','society')
year_established  smallint
employee_band enum('1-10','11-50','51-120','120-250','250-500','500+')
city          text
state          text                        // ISO 3166-2:IN subdivision code
registered_address  text
slug          citext unique                // /vendors/meridian-apparel
status        enum('active','deactivated') default 'active'
deactivated_at timestamptz
created_at / updated_at
```
- **Constraint:** `account_type` has no UPDATE grant for the application role — enforced by a `BEFORE UPDATE` trigger raising an exception if it changes. Implements P4 at the storage layer, not just in code.
- `slug` is generated from `trade_name`, collision-suffixed, and immutable once a profile has been published (external links must not rot).

#### `users`
```ts
id            uuid pk
company_id    uuid fk -> companies (nullable during signup, see §7.2)
full_name     text
job_title     text                         // "Managing Director" (V10 Account)
email         citext unique
email_verified_at timestamptz
phone         text                         // E.164
phone_verified_at timestamptz
password_hash text                         // argon2id, null for SSO-only
role          enum('owner','admin','merchandiser','finance','viewer')
status        enum('invited','active','suspended')
invited_by    uuid fk -> users
invite_token_hash text
invite_expires_at timestamptz
last_active_at timestamptz
```
- Vendor-side roles per PRD §4.1. Buyer companies use the same enum with `owner`/`admin`/`viewer` meaningful and the rest unused — this resolves PRD open question #7 with a model that costs nothing now and scopes later without a migration.

#### `staff_users` (platform team — deliberately a separate table)
```ts
id            uuid pk
full_name / email(citext unique)
role          enum('super_admin','verification_reviewer','dispute_mediator','read_only')
team_label    text                         // "Verification team"
status        enum('invited','active','disabled')
totp_secret_encrypted  bytea               // KMS-encrypted
totp_confirmed_at timestamptz
sso_subject   text unique
last_active_at timestamptz
```
Staff are **not** company members. Keeping them in a separate table means no query on the marketplace side can ever accidentally surface a staff account, and admin authorization can never be satisfied by a marketplace session.

#### `company_categories`
```ts
company_id + category_code  (composite pk)
```
`category_code` is one of the 16 PRD §5 values. Multi-select by design.

#### `vendor_profiles`
```ts
company_id    uuid pk fk -> companies
about         text
monthly_capacity_value  integer
monthly_capacity_unit   enum('pcs','yds','units','kg','sets')
moq_value / moq_unit                       // unit varies by category (PRD §8.3)
lead_time_min_days / lead_time_max_days
annual_turnover_band  enum(...)            // '₹5–25 crore' etc.
published_at  timestamptz                  // null until verification approved
visibility_contact_info    boolean default true
visibility_financials      boolean default false
// bank details: NO toggle — never shared. Enforced by absence, not a flag.
share_view_count_current_month integer
```

#### `portfolio_items`, `work_history`, `external_links`
```
portfolio_items: id, company_id, kind enum('photo','catalogue'),
                 storage_key, file_name, byte_size, mime, sort_order,
                 scan_status enum('pending','clean','infected'), width, height

work_history:    id, company_id, client_name, description,
                 started_on, ended_on (null = ongoing),
                 status enum('completed','in_progress') GENERATED from ended_on,
                 sort_order

external_links:  id, company_id, label, url, kind enum('website','instagram',
                 'linkedin','behance','whatsapp','custom')
```

#### `documents`
```ts
id             uuid pk
company_id     uuid fk
doc_type       enum('gst_certificate','pan_card','coi_mca','udyam_msme',
                    'factory_license','iec_code','cancelled_cheque',
                    'address_proof','epfo_esic','itr_ack',
                    'sedex_smeta','iso_9001','other')
storage_key    text                        // s3 key, private bucket
file_name / byte_size / mime / sha256
scan_status    enum('pending','clean','infected','error')
status         enum('not_uploaded','uploaded','in_review','verified',
                    'awaiting_reupload','rejected','expired')
issued_on      date
expires_on     date                        // certifications only
rejection_reason text                      // "Utility bill image unclear"
superseded_by  uuid fk -> documents        // replacement chain, never delete
uploaded_by    uuid fk -> users
version        integer
```
- **Documents are never hard-deleted or overwritten.** "Replace" creates a new row and sets `superseded_by` on the old one. The audit trail must be able to show the exact file a reviewer approved.
- `sha256` enables duplicate detection (§23.5) and integrity proof.

#### `verification_cases` / `verification_checks`
```ts
verification_cases:
  id, company_id, status enum('new_submission','manual_review',
                              'approved','rejected'),
  submitted_at, assigned_staff_id, decided_at, decided_by,
  decision_note, required_check_count, passed_check_count,
  sla_due_at, version(int)                 // optimistic lock, §23.14

verification_checks:
  id, case_id, check_type enum('gstin','pan','mca_cin','bank_penny_drop',
                               'udyam','epfo_esic','address_proof',
                               'sedex','iso_9001','factory_license','iec'),
  mode enum('automatic','manual'),
  status enum('pending','in_progress','verified','failed',
              'skipped','awaiting_reupload'),
  document_id, provider_name, provider_reference, provider_response jsonb,
  identifier_value text,                   // "27AAAPL1234C1ZV"
  verified_at, verified_by_staff_id, failure_reason,
  attempt_count, next_attempt_at
```
- `provider_response` is stored for audit and dispute defence but is **never** returned to any marketplace client.
- `required_check_count` is a snapshot of the category rules at submission time — so a later settings change doesn't retroactively alter a decided case (§23.19).

#### `platform_settings` (singleton) & `category_document_rules`
```ts
platform_settings:
  id (always 1),
  target_review_hours int default 8,
  target_dispute_resolution_business_days int default 5,
  cert_expiry_reminder_days int default 60,
  reupload_grace_days int default 14,
  require_2fa boolean default true,
  sso_only boolean default true,
  session_idle_timeout_minutes int default 30,
  notify_new_submission_digest boolean default true,
  notify_dispute_ready boolean default true,
  notify_weekly_summary boolean default false,
  updated_by, updated_at

category_document_rules:
  id, category_code, doc_type, requirement enum('required','optional'),
  active boolean, effective_from
```
Implements P5. The "N/M checks" denominator is computed from these rules per vendor, per category set.

#### `relationships` (buyer ↔ vendor)
```ts
id, buyer_company_id, vendor_company_id     // unique together
bookmarked_at        timestamptz
managed_since        timestamptz            // "Add to managed vendors"
recommended_at       timestamptz            // feeds trust score
recommendation_note  text
created_by_user_id
```
One row expresses all three PRD §8.5 states as nullable timestamps — a vendor can be bookmarked without being managed and vice versa. Tab counts are `COUNT(*) WHERE <field> IS NOT NULL`.

#### `disputes`, `dispute_events`, `evidence`
```ts
disputes:
  id, reference citext unique,             // 'DSP-1042'
  buyer_company_id, vendor_company_id, relationship_id,
  category enum('quality','delivery','payment'),
  sub_reason text,                         // "below agreed spec"
  order_reference text,                    // 'PO-4471'
  order_quantity text,
  buyer_claim text,
  vendor_response text,                    // NEVER exposed to buyer (§13.3)
  vendor_responded_at,
  status enum('awaiting_vendor_response','ready_for_decision','resolved'),
  outcome enum('buyer_favour','vendor_favour','partial','no_action'),
  resolution_reasoning text,               // published to BOTH parties
  assigned_staff_id, sla_due_at, resolved_at, version(int)

dispute_events:
  id, dispute_id, kind enum('raised','assigned','vendor_responded',
                            'buyer_added_record','vendor_added_record',
                            'admin_messaged','decided'),
  actor_type enum('buyer','vendor','staff','system'), actor_id,
  visible_to_buyer boolean, visible_to_vendor boolean,   // §13.3
  body text, occurred_at

evidence:
  id, dispute_id, submitted_by_side enum('buyer','vendor'),
  storage_key, file_name, mime, byte_size, scan_status
```

#### `threads`, `messages`, `attachments`
```ts
threads:  id, buyer_company_id, vendor_company_id (unique together),
          last_message_at, buyer_unread_count, vendor_unread_count
messages: id, thread_id, sender_company_id, sender_user_id, body,
          created_at, read_at, client_nonce (idempotency, §23.7)
attachments: id, message_id, storage_key, file_name, mime, byte_size, scan_status
```

#### `audit_entries` (append-only — see §16)
```ts
id            bigserial pk
occurred_at   timestamptz
actor_type    enum('staff','user','system')
actor_id      uuid
actor_label   text                         // denormalised: "Ananya Rao"
event_type    text                         // 'vendor.approved', 'auth.signin'
subject_type / subject_id / subject_label
summary       text                         // human-readable row for A7
metadata      jsonb                        // ip, geo, user_agent, diffs
prev_hash     bytea
row_hash      bytea                        // sha256(prev_hash || canonical(row))
```

#### `trust_score_snapshots`
```ts
id, company_id, computed_at,
doc_verification_points, recommendation_points, on_time_delivery_points,
tenure_points, dispute_free_points, total_points,
inputs jsonb                               // what the calculation saw
```
History is retained so a score change is explainable — important when a vendor asks why their score dropped after a dispute.

#### `notifications` & `notification_preferences`
```ts
notifications: id, recipient_type, recipient_id, channel enum('email','sms','in_app'),
               template_key, payload jsonb, dedupe_key (unique),
               status enum('queued','sent','failed','suppressed'),
               sent_at, error
notification_preferences: subject_type, subject_id, key, enabled
```

### 5.3 Indexing plan

| Index | Purpose |
|---|---|
| `companies(account_type, status)` | Every listing query filters both. |
| `companies USING gin(to_tsvector('english', legal_name \|\| trade_name \|\| about))` | Discovery keyword search. |
| `companies USING gin(trade_name gin_trgm_ops)` | Fuzzy/typo-tolerant vendor name search. |
| `company_categories(category_code, company_id)` | Category filter chips. |
| `vendor_profiles(published_at) WHERE published_at IS NOT NULL` | Partial index — only published vendors are discoverable. |
| `verification_cases(status, submitted_at DESC)` | Admin queue tabs + ordering. |
| `verification_cases(assigned_staff_id, status)` | "In your queue". |
| `documents(company_id, doc_type) WHERE superseded_by IS NULL` | Current document set. |
| `documents(expires_on) WHERE expires_on IS NOT NULL AND status='verified'` | Nightly expiry sweep. |
| `relationships(buyer_company_id, bookmarked_at/managed_since/recommended_at)` | Three tab counts. |
| `disputes(status, sla_due_at)` / `disputes(vendor_company_id)` | Admin queue; vendor dispute history for mediation context. |
| `messages(thread_id, created_at DESC)` | Thread pagination. |
| `audit_entries(occurred_at DESC)`, `(subject_type, subject_id)`, `gin(metadata)` | A7 log browse + search. |

### 5.4 Migration & seed

- Drizzle Kit generates SQL migrations; every migration is reviewed as SQL, checked in, and applied by a one-shot ECS task before the new app revision is scaled up.
- **Expand/contract discipline:** additive migration → deploy code reading both shapes → backfill job → contract migration. No deploy ever requires simultaneous DB+app cutover.
- Seed script provisions the PRD's illustrative data (Meridian Apparel Works, Northfield Retail Co., Ananya Rao, DSP-1042, etc.) for demo/QA environments so the app can be walked screen-by-screen against the mockups.

---

## 6. State machines

Encoded in `src/core/state/` as explicit transition tables. **No status field is ever assigned directly by a route handler** — all changes go through a transition function that validates the source state, records the actor, and emits an audit entry.

### 6.1 Verification case

```mermaid
stateDiagram-v2
    [*] --> new_submission: vendor submits (V4)
    new_submission --> manual_review: all automated checks settled
    new_submission --> new_submission: automated check retry
    manual_review --> approved: staff "Verify vendor"
    manual_review --> rejected: staff "Reject"
    manual_review --> manual_review: "Request re-submission" (doc-level)
    rejected --> new_submission: vendor resubmits
    approved --> manual_review: re-verification triggered<br/>(expiry / replaced doc / dispute escalation)
```

**Invariants:**
- There is no `new_submission → approved` edge. P3 enforced structurally, not by convention.
- `manual_review → approved` requires *every* required check to be `verified` or `skipped`. Attempting otherwise throws `IncompleteChecksError` and the UI disables the button with the reason shown.
- `approved` sets `vendor_profiles.published_at`, which is what makes the vendor discoverable. Nothing else can set that column.

### 6.2 Document / check

```
not_uploaded → uploaded → in_review → verified
                        ↘ awaiting_reupload → uploaded (new version)
                        ↘ rejected
verified → expired            (expiry sweep, certifications only)
verified → in_review          (vendor replaced the file)
```
- Entering `awaiting_reupload` starts a `reupload_grace_days` timer (default 14). On expiry: notify, then flag the case for staff attention. It never auto-rejects a vendor — an unreachable vendor is a support problem, not a fraud signal.
- A vendor replacing an already-`verified` document sends that check back to `in_review` **and**, if the case was `approved`, opens a re-verification case while leaving the profile published (a valid GST cert doesn't become invalid because a better scan was uploaded). Staff see it flagged.

### 6.3 Dispute

```mermaid
stateDiagram-v2
    [*] --> awaiting_vendor_response: buyer submits (B5 modal)
    awaiting_vendor_response --> ready_for_decision: vendor responds
    awaiting_vendor_response --> ready_for_decision: response window elapses
    ready_for_decision --> resolved: staff issues decision
    resolved --> [*]
```
- Vendor response window = `target_dispute_resolution_business_days` minus a buffer; if it lapses the case still advances so a non-responsive vendor cannot stall mediation indefinitely, and that fact is recorded as a timeline event visible to the mediator.
- **Buyer-facing labels differ from internal status** (resolves PRD open question #8). Mapping is a pure function in `src/core`:

| Internal status | Outcome | Buyer sees | Vendor sees |
|---|---|---|---|
| `awaiting_vendor_response` | — | "Admin reviewing" | "Response needed" |
| `ready_for_decision` | — | "Admin reviewing" | "Admin reviewing" |
| `resolved` | `buyer_favour` | "Resolved — in your favour" | "Resolved — credit/re-work required" |
| `resolved` | `vendor_favour` | "Closed — no action" | "Resolved — claim dismissed" |
| `resolved` | `partial` | "Resolved — partial resolution" | "Resolved — partial resolution" |
| `resolved` | `no_action` | "Closed — no action" | "Closed — no action" |

The mockup's "Resolved — refund issued" is `buyer_favour` where the reasoning specifies a refund; the label is derived from outcome, and the specifics live in `resolution_reasoning`.

### 6.4 Relationship

Not a linear machine — three independent flags. Rules:
- `managed_since` can be set without `bookmarked_at` (add directly from the profile).
- Removing a bookmark does **not** remove managed status.
- Un-managing is blocked while an open dispute exists (the dispute needs the relationship as its anchor) — the UI shows the reason rather than a disabled control with no explanation.
- `recommended_at` requires `managed_since IS NOT NULL` — you can only vouch for a vendor you've actually worked with. This protects the trust score from drive-by endorsements.

---

## 7. Identity, authentication & authorization

### 7.1 Three realms

| Realm | Host | Session cookie | Providers | 2FA |
|---|---|---|---|---|
| Marketplace (vendor + buyer) | `app.trustbridge.io` | `tb.session`, `__Host-` prefixed, SameSite=Lax | Google, Microsoft, email+password, phone+OTP | Optional (encouraged for `owner`) |
| Admin | `admin.trustbridge.io` | `tb.admin.session` | Company OIDC SSO, email+password (disable-able via `sso_only`) | **Mandatory TOTP** |
| Public profile links | `app.trustbridge.io/p/<token>` | none | share-token bearer | n/a |

Cookies: `HttpOnly`, `Secure`, `SameSite=Lax`, 30-day rolling for marketplace, **idle-timeout-bound** for admin (`session_idle_timeout_minutes`, default 30 — PRD §9.9).

### 7.2 Signup flow and the role fork

The "I am a: Vendor / Buyer" toggle (PRD §4.5) is captured **before** any auth provider is invoked and carried through the OAuth `state` parameter so it survives the round trip.

```
1. Choose Vendor | Buyer            → stored in signed, short-lived cookie + OAuth state
2. Auth (SSO or email+password)
3. Create user, company_id = NULL, intended_account_type recorded
4. Email verification                → PRD gap #1, screen designed here (§7.3)
5. Vendor: onboarding wizard creates the company with account_type='vendor'
   Buyer:  B1 form creates the company with account_type='buyer'
```

**Account-type collision (PRD §4.5 open sub-question — resolved).** If a verified identity already belongs to a company of the *other* type, sign-up is **blocked** with an explicit message: *"This email is already registered as a vendor account. Buyer and vendor accounts are separate — use a different email address to create a buyer account."* No silent linking, no dual-role account. Detection happens after identity verification (post-OAuth / post-email-verify), never on the anonymous form, so the page cannot be used to enumerate registered emails (§23.24).

### 7.3 Email & phone verification (fills PRD gap #1)

- **Email:** signed, single-use, 24h token, hashed at rest. Unverified users may complete onboarding steps 1–2 but **cannot submit for verification** (step 3) — this prevents junk in the reviewer queue while not blocking early progress. Resend is rate-limited to 3/hour/address with exponential cooldown.
- **Phone:** **deferred in the demo** — SMS is dropped entirely (§15.2), so phone numbers are collected and stored but never verified. The OTP flow (6 digits, 10-minute expiry, 5 attempts, 15-minute lockout) returns with upgrade **U-7**.

### 7.4 Buyer authentication (resolves PRD open question #2)

The B1 mockup shows only Google SSO plus form fields. Decision: **buyers get the same auth options as vendors** — Google, Microsoft, and email+password. Restricting buyers to SSO would exclude smaller brands on non-Google/Microsoft email. The B1 screen gains a password field to match V1b. Flagged to design as a deliberate deviation from the mockup.

### 7.5 Admin authentication

1. OIDC SSO (or email+password when `sso_only=false`).
2. **Mandatory TOTP** — 6 digits, ±1 window drift, replay-blocked by caching the consumed counter. Backup codes issued once at enrolment, hashed, single-use.
3. `auth.signin` audit entry written with IP, coarse geo (city/country from IP), and user agent — matching the A7 mockup row "Signed in with SSO + 2FA from Chennai, IN".
4. Session idle timeout, absolute 12-hour cap, and immediate revocation when a staff member is disabled (session versioning — see below).

**Session revocation:** each user/staff row carries a `session_version`. Bumping it (on password change, role change, disable, or "sign out everywhere") invalidates all existing sessions at the next request, since the version is embedded in the session and compared against the DB. Avoids a distributed session-store while keeping revocation immediate.

### 7.6 Authorization — the policy engine

A single `can(actor, action, resource)` function in `src/auth`, invoked in **tRPC middleware** (never only in the component). Every procedure declares its policy; a procedure without one fails a CI lint rule.

**Marketplace permission matrix (vendor company):**

| Action | Owner | Admin | Merchandiser | Finance | Viewer |
|---|---|---|---|---|---|
| Edit company profile | ✓ | ✓ | ✓ | — | — |
| Manage team & roles | ✓ | ✓ | — | — | — |
| Upload/replace statutory documents | ✓ | ✓ | — | — | — |
| View/edit bank details | ✓ | — | — | ✓ | — |
| Submit for verification | ✓ | ✓ | — | — | — |
| Edit portfolio & work history | ✓ | ✓ | ✓ | — | — |
| Read/send buyer messages | ✓ | ✓ | ✓ | — | — |
| Change sharing/visibility settings | ✓ | ✓ | — | — | — |
| Respond to a dispute | ✓ | ✓ | ✓ | — | — |
| Deactivate account | ✓ | — | — | — | — |
| Read everything above | ✓ | ✓ | ✓ | ✓ | ✓ |

**Buyer company:** `owner`/`admin` may manage relationships, raise disputes, and invite teammates; `viewer` is read-only. (Implements the PRD §4.2 gap with the minimum viable scoping.)

**Staff permission matrix:**

| Action | Super admin | Verification reviewer | Dispute mediator | Read-only |
|---|---|---|---|---|
| View verification queue & documents | ✓ | ✓ | — | — |
| Verify / reject / request re-submission | ✓ | ✓ | — | — |
| View disputes | ✓ | ✓ (read) | ✓ | — |
| Issue dispute decision | ✓ | — | ✓ | — |
| Message vendors/buyers as platform | ✓ | ✓ | ✓ | — |
| View reports | ✓ | ✓ | ✓ | ✓ |
| Export CSV | ✓ | ✓ | ✓ | ✓ |
| Manage team & roles | ✓ | — | — | — |
| Edit platform settings | ✓ | — | — | — |
| View audit log | ✓ | — | — | ✓ |

**Self-protection rules (from A6):** a staff member cannot edit their own row, cannot change their own role, and the last remaining `super_admin` cannot be demoted or disabled — enforced in a transaction with `SELECT ... FOR UPDATE` on the staff table to survive concurrent attempts (§23.15).

### 7.7 Tenant isolation

Every marketplace query is scoped by the session's `company_id` at the repository layer. Repositories take an explicit `AuthContext` as their first argument — there is no way to call `findDocuments()` without one. Postgres Row-Level Security is enabled on `documents`, `disputes`, `messages`, and `threads` as defence in depth, with the app connecting under a non-superuser role and setting `SET LOCAL app.company_id` per transaction.

---

## 8. Document storage & the buyer-privacy boundary

This section implements P1, the single most important non-negotiable in the product.

### 8.1 Bucket layout

| Bucket (Supabase Storage) | Contents | Access |
|---|---|---|
| `documents` | Statutory/compliance documents, cancelled cheque, ITR, certifications | **Private.** Signed URLs issued only to vendor-company members with the right role, and to staff with `verification_reviewer`+. TTL 120s. |
| `portfolio` | Portfolio photos, catalogue PDFs, company logos | Private bucket, signed URLs with a longer TTL (1h) — publicly *viewable* content, but never directly addressable. |
| `evidence` | Dispute evidence from both sides | **Private.** Visible to the submitting side + staff. The opposing side sees it only if the mediator marks it shared. |

All buckets: private by default, encryption at rest provided by the platform, and **RLS policies on `storage.objects`** as the enforcement layer that replaces IAM roles (see §8.2 layer 4).

**Demo deltas from the production design:**
- **No `audit-export` WORM bucket.** S3 Object Lock in COMPLIANCE mode is paid, and irreversible retention on a demo is an active liability — you cannot delete it even when you want to. Audit export is a signed on-demand download instead (§16.1). Upgrade **U-4**.
- **No customer-managed KMS keys, no cross-account access logging, no versioning.** Platform-default encryption only. Upgrade **U-5**.
- **1GB total.** Enough for a demo's synthetic files; discussed in §27.

### 8.2 The privacy enforcement chain

The rule "buyers never see documents" is enforced at **four** independent layers, so no single mistake breaks it:

1. **Type layer** — the buyer-facing tRPC router imports a `PublicVendorProfile` type that has no document field. There is no shape in which a document could be returned.
2. **Query layer** — buyer-scoped repositories select from a `vendor_public_view` SQL view that exposes check *outcomes* (`check_type`, `status`, `verified_at`, and for certifications `expires_on`) and joins no document table.
3. **Signing layer** — the signed-URL service takes an `AuthContext` and refuses to sign a `documents` key for any actor whose `account_type` is `buyer`. It throws, and the throw is logged as a security event.
4. **Storage policy layer** — a Supabase **RLS policy on `storage.objects`** denies `select` on the `documents` bucket to any role other than the service role used by vendor/staff paths. Even a compromised application layer cannot read those objects through a buyer-scoped client.

A dedicated integration test asserts layers 3 and 4 by attempting access with a buyer context and expecting failure. It is a release-blocking test.

*Demo note:* layer 4 is the one place the demo substitutes a different mechanism (storage RLS instead of IAM role separation) rather than dropping it. The guarantee is equivalent; the implementation is what the free tier provides. **This boundary is not weakened for the demo** — it is the product's core promise and survives the cost reduction intact.

### 8.3 Upload pipeline

```
client → POST /uploads/intent  (doc_type, file_name, mime, byte_size)
       ← { uploadUrl (presigned PUT, 5 min), storage_key, upload_id }
client → PUT to S3 directly (no bytes through our servers)
client → POST /uploads/complete { upload_id, sha256 }
       → enqueue: scan → validate → extract → attach
```

Worker chain per upload:
1. **Antivirus.** *Demo: a stub that marks every file `clean`.* The `scan_status` state machine, the gate blocking retrieval while `pending`, and infected-file handling (quarantine, notify uploader, security alert) are all fully implemented — only the scanner itself is stubbed, so upgrade **U-11** swaps one module. **This is a real gap: do not accept untrusted uploads until it is closed.**
2. **Content validation** — MIME sniffed from magic bytes, not the declared header (§23.4). Size re-checked server-side against the limit (10MB statutory / 25MB catalogue). Page count and PDF structure validated; encrypted/password-protected PDFs are rejected with a clear message.
3. **Normalisation** — HEIC/HEIF from iPhones converted to JPEG (§23.3); EXIF stripped (removes GPS from factory photos, which vendors don't expect to publish); images auto-rotated by EXIF orientation before stripping.
4. **Derivatives** — portfolio thumbnails at 3 widths in AVIF+WebP; PDF first-page preview for catalogue tiles.
5. **Attach** — document row transitions to `uploaded`, verification check to `in_review`; any open vendor session picks the change up on its next poll (within 5s, §12.1).

Resumable/multipart upload is used above 8MB so a 25MB catalogue on a mobile connection can survive a network blip.

### 8.4 Field-level encryption

Bank account number and TOTP secrets use envelope encryption (AWS KMS data keys, AES-256-GCM) at the application layer, so a database dump alone does not disclose them. The UI only ever renders the last 4 digits (`••••••4482`, per V4). Full decryption is permitted only for the penny-drop worker and, when explicitly re-entered, the vendor's `owner`/`finance` roles.

---

## 9. Verification subsystem

### 9.1 Determining what's required

```ts
requiredChecks(company) =
  union over company.categories of category_document_rules[category]
  ∪ baseline { gstin, pan, bank_penny_drop, address_proof, epfo_esic }
  ∖ conditionally-optional (udyam if vendor declares "not registered")
```
Result: the per-vendor denominator in "5 of 7 checks complete" (V5) and "6 / 7 checks" (A3) — the mockups show different numerators for the same vendor at different points in time, which is expected and correct.

A pure function in `src/core/verification/requirements.ts`, unit-tested against every category combination, so a settings change is provably reflected everywhere.

### 9.2 Submission → automated checks

On "Submit for verification" (V4):
1. Transactionally create `verification_case` (`new_submission`), snapshot `required_check_count`, create one `verification_check` per requirement, compute `sla_due_at = now + target_review_hours` (business hours aware, IST).
2. Enqueue one job per `mode='automatic'` check. Jobs are keyed `verify:{case_id}:{check_type}` for idempotency (§23.6).
3. Render V4b immediately — the vendor is never blocked waiting on providers.

### 9.3 Provider adapter interface

```ts
interface VerificationProvider {
  readonly name: string;
  supports(check: CheckType): boolean;
  verify(input: CheckInput): Promise<
    | { outcome: 'verified';  identifier: string; matched: MatchDetail; raw: unknown }
    | { outcome: 'failed';    reason: FailureReason; raw: unknown }
    | { outcome: 'indeterminate'; reason: string; raw: unknown }  // → manual queue
  >;
}
```
Registered per check type in config. **`indeterminate` is a first-class outcome** — provider downtime, ambiguous records, and rate-limit exhaustion all route the check to manual review rather than failing a legitimate vendor (P8).

#### The demo implementation: `MockVerificationProvider`

Real KYC aggregators charge per lookup and penny-drop moves actual money. The demo ships a deterministic mock behind the identical interface — **zero cost, and strictly better for demonstration**, because every failure path in `FR-VER-005` can be produced on command instead of hoped for.

Outcomes are driven by patterns in the submitted identifier, so a demo script is reproducible:

| Input pattern | Outcome | Demonstrates |
|---|---|---|
| GSTIN starting `27` | `verified` | The happy path |
| GSTIN starting `29` | `failed` · `name_mismatch` | Reviewer sees both name strings and the likely-match classification |
| GSTIN starting `19` | `failed` · `status_inactive` | Cancelled GST blocks approval |
| GSTIN starting `99` | `failed` · `not_found` | Registry miss |
| GSTIN starting `07` | `indeterminate` · `provider_unavailable` | Degradation to manual review (P8) |
| PAN 5th char `P` | `verified` | Individual PAN |
| PAN ending `9Z` | `failed` · `name_mismatch` | Cross-field mismatch against GST |
| Account number ending `0000` | `failed` · `account_invalid` | Bad account — vendor re-enters, no re-upload |
| Account number ending `9999` | `failed` · `beneficiary_name_mismatch` | Bank-returned name visible to staff only |
| Account number ending `5555` | pending → `verified` after 30s | Async penny-drop with polling |
| Any other value | `verified` | Frictionless default for unscripted demos |

Additional behaviour, all free:
- **Configurable latency** (`MOCK_PROVIDER_DELAY_MS`, default 1200ms) so the UI's in-progress states are visible rather than instantaneous.
- **A forced-failure switch** in admin settings (demo builds only) that makes the next N calls return `provider_unavailable`, exercising the circuit breaker and the manual-review fallback live.
- **No money moves.** The penny-drop mock records a `₹1 credited` event without any payment integration.

**Swap cost to production:** implement `VerificationProvider` against a real aggregator, register it in config, keep everything else. One file per provider. Upgrade **U-2** in §30.

### 9.4 Failure handling per check

| Situation | Handling |
|---|---|
| Provider 5xx / timeout | Retry: 5 attempts, exponential backoff with jitter (30s → 8m). Then `indeterminate` → manual queue, staff see "automated check unavailable — verify manually". |
| Provider 429 | Token-bucket rate limiter per provider, backed by Postgres counters; calls wait rather than burning retries. (Unreachable with the demo mock, which has no rate limit — retained for the real-provider swap.) |
| Circuit open (≥50% failures over 5 min) | Stop calling for 2 minutes; queued checks wait; ops alert fires. Vendor-visible status stays "In progress" — never an error the vendor can't act on. |
| GSTIN valid but name mismatch | `failed` with `reason='name_mismatch'`, showing both strings to the reviewer. Fuzzy comparison (normalised, Levenshtein ≤ 2 plus token-set ratio) flags "likely match" vs "clear mismatch" so reviewers aren't tripped by "Pvt Ltd" vs "Private Limited". |
| GSTIN cancelled/suspended | `failed`, `reason='status_inactive'`. Blocks approval — this is a genuine compliance failure, not a data-quality issue. |
| PAN ↔ GST ↔ CIN cross-mismatch | Automated cross-field consistency check; any mismatch surfaces as a distinct reviewer warning rather than silently passing. |
| Penny-drop: ₹1 credited, name mismatch | `failed`, `reason='beneficiary_name_mismatch'`, actual bank-returned name shown to reviewer only. |
| Penny-drop: account closed / invalid IFSC | `failed` with the bank's reason; vendor prompted to correct details (a re-entry, not a re-upload). |
| Penny-drop: provider pending >24h | Poll with backoff up to 48h, then `indeterminate` → manual. |
| Penny-drop charged but no callback | Reconciliation job matches by provider reference; the ₹1 is never double-charged because the request carries an idempotency key. |
| Certificate expired at upload | Immediate `failed`, `reason='already_expired'`, with a clear message — don't waste a reviewer's time. |
| Document unreadable | Reviewer sets `awaiting_reupload` with a reason string, surfaced verbatim to the vendor (V5/V8 show exactly this: "Utility bill image unclear — please re-upload"). |

### 9.5 Manual review (A3)

- **Assignment:** round-robin among active `verification_reviewer` staff, weighted by open-case count; a case can be claimed/reassigned manually. `assigned_staff_id = NULL` surfaces in A1's "Needs your attention" as "no reviewer assigned".
- **Concurrency:** the case row carries a `version` column; the decision mutation does `UPDATE ... WHERE version = $expected`. A losing writer gets a "This case was updated by Vikram Shah a moment ago — reload to see the current state" message rather than a silent overwrite (§23.14).
- **Document viewing:** reviewers get a 120-second signed URL rendered in a sandboxed viewer (`<iframe sandbox>` for PDFs, `<img>` for images). Every view writes an audit entry — who looked at which document, when.
- **Actions:** per-document (View / Verify / Reject / Request re-submission / Message vendor) and case-level (Verify vendor / Reject / Request re-submission). Case-level `Verify vendor` is disabled with an explanatory tooltip until all required checks are `verified` or `skipped`.
- **On approval:** set `published_at`, recompute trust score, emit `vendor.approved` audit entry, notify vendor (email + in-app), invalidate discovery caches.

### 9.6 Ongoing lifecycle: expiry & re-verification

A nightly job (03:00 IST):
1. Certifications with `expires_on ≤ today + cert_expiry_reminder_days` → surface in A8's expiring table and A1's attention feed; send the vendor a reminder (deduped so it fires at 60/30/7/1 days, not daily).
2. `expires_on < today` → document `expired`, the check reverts to `pending`, the vendor's profile shows the certification as lapsed. **The vendor stays published** — an expired SEDEX audit reduces the trust score and shows as lapsed, but doesn't delist a company whose GST and PAN are fine. Delisting is a manual staff decision.
3. Reminders are idempotent via `notifications.dedupe_key = 'cert_expiry:{document_id}:{days_out}'`.

---

## 10. Discovery & search

### 10.1 Query composition

Filters from B2/M1: category chips, "Verified only" toggle, keyword search, and implicit constraints (published, active, account_type='vendor'). Optional filters the data model already supports and the UI can grow into: MOQ range, lead-time max, state/city, certification held.

```sql
SELECT ... FROM companies c
JOIN vendor_profiles vp ON vp.company_id = c.id
WHERE c.account_type='vendor' AND c.status='active'
  AND vp.published_at IS NOT NULL
  AND ($verified_only IS FALSE OR vc.status='approved')
  AND ($categories IS NULL OR EXISTS (SELECT 1 FROM company_categories ...))
  AND ($q IS NULL OR search_vector @@ websearch_to_tsquery($q)
       OR c.trade_name % $q)                       -- trigram fallback
ORDER BY <ranking>, c.id                            -- stable tiebreak
```

### 10.2 Ranking (resolves PRD open question #3)

"Sorted by best match" is defined as a transparent weighted score, recomputed into a materialised `discovery_rank` column nightly and on trust-score change:

```
rank = 0.40 × normalised(trust_score)
     + 0.25 × text_relevance (ts_rank_cd, 0 when no keyword)
     + 0.15 × profile_completeness   (about, ≥3 portfolio photos, capabilities, ≥1 work history)
     + 0.10 × responsiveness         (median first-reply time to buyer messages, 30-day)
     + 0.10 × recency of activity    (last profile update / last login, decayed)
```
- **`Verifying` vendors are ranked but visually de-emphasised** (muted CTA per B2), matching the mockup. They are never boosted above a verified vendor at equal relevance — a hard floor, not just a weight.
- No paid placement in v1. If introduced later it must be labelled — flagged now so it isn't retrofitted invisibly.
- Buyers get a "Sorted by: Best match / Trust score / Newest / Fastest lead time" control; the algorithm is documented in a help link rather than being a black box.

### 10.3 Pagination & caching

Keyset pagination (`(rank, id) < (last_rank, last_id)`) — stable under concurrent writes, unlike OFFSET. Facet counts (category chip counts, "128 vendors match") are cached in-process for 60s keyed by filter signature — at demo scale a per-instance memory cache suffices and needs no Redis.

### 10.4 Migration trigger to a dedicated search engine

Move to Typesense/OpenSearch when any holds: >25,000 published vendors, p95 discovery query >300ms, or the product requires multi-field faceted search with per-facet counts. Until then Postgres is correct and one less system to run.

---

## 11. Trust score engine

### 11.1 Canonical model (resolves PRD open question #6)

One breakdown, summing to 100, rendered at three densities:

| Component | Max | Computation |
|---|---|---|
| Document verification | 40 | `40 × (verified_required_checks / required_checks)`, minus 5 per currently-lapsed certification (floored at 0). |
| Buyer recommendations | 25 | `min(25, 5 × distinct_recommending_buyers)`, each weighted ×1.0 if the relationship is ≥90 days old, ×0.5 if newer (anti-gaming). |
| On-time delivery | 20 | See §11.2. |
| Platform tenure | 10 | `min(10, months_since_approval)`. |
| Dispute-free record | 5 | 5 with no disputes resolved against the vendor in 12 months; −2 per `buyer_favour`, −1 per `partial`; floored at 0. |

Desktop (V6) renders all five rows; the buyer profile sidebar and mobile (MV4/M2) render the top components with the last two combined as "Tenure & disputes /15". Same numbers, three densities — implemented as one function with three presentation adapters.

### 11.2 On-time delivery (resolves PRD open question #5)

No order-management system exists in the mockups, so there is no organic source for this metric. **v1 decision:** the component is derived from **buyer-confirmed work-history entries**. When a vendor adds a work-history entry naming a buyer that exists on the platform, that buyer receives a confirmation prompt ("Did Meridian deliver this on time?" → On time / Late / Didn't work with them). Score:

```
on_time_points = 20 × (confirmed_on_time / confirmed_total)   when confirmed_total ≥ 3
               = 20 × 0.6  (neutral baseline)                 when confirmed_total < 3
```
A neutral baseline avoids punishing new vendors for lacking history while not gifting them a perfect score. Unconfirmed and disputed entries are excluded. This is explicitly labelled in the UI as "based on N confirmed engagements" so the number is never mistaken for shipment telemetry. **Flagged for product sign-off** — it's the one place the architecture invents a mechanism the mockups don't show.

### 11.3 Computation strategy

- **Event-driven** recompute on: verification approval, check status change, certification expiry, recommendation added/removed, dispute resolved, work-history confirmation, monthly tenure tick.
- **Nightly reconciliation** recomputes every active vendor and alerts on any drift >1 point — catches missed events rather than trusting the event stream.
- Each computation writes a `trust_score_snapshot` with its `inputs` jsonb, so "why did my score drop?" is answerable from data rather than reasoning.
- Computation is a pure function of a fetched input bundle — fully unit-testable with no DB.

---

## 12. Messaging & realtime

### 12.1 Transport

Sends are ordinary HTTP POSTs (tRPC mutation). **Receives are polled**, not pushed — the demo has no realtime service, no Redis pub/sub, and no long-lived connections.

| Polled view | Interval | Consumers |
|---|---|---|
| Message thread | 5s focused · paused hidden | Both sides of a conversation |
| Verification status (V5/MV2) | 5s focused · paused hidden | Vendor (satisfies V5's "updates live" promise) |
| Notification badge counts | 30s | Vendor + buyer nav |
| Admin queue (A2) | 10s focused | Staff |
| Dispute detail | 10s focused | Both parties + mediator |

Implemented with TanStack Query `refetchInterval` plus `refetchOnWindowFocus`, with polling **suspended while the tab is hidden** (`document.visibilityState`) so an idle open tab costs nothing.

**Why polling is the right call here, not a compromise:** two users generate at most a handful of requests per minute, comfortably inside free-tier limits. The user-visible difference from push is under five seconds on views people are actively watching. In exchange we delete a deployable, a Redis instance, a reconnection/replay protocol, and an entire class of connection-state bugs. The ERD's realtime acceptance criteria are written as *"within 5 seconds"* rather than *"within 2 seconds"* to match (`FR-VER-009` AC-4, `FR-MSG-006`).

**Upgrade path (U-3):** Supabase Realtime is free and speaks Postgres change streams — if push becomes necessary, subscriptions replace `refetchInterval` at the query-hook layer without touching routers or domain logic.

### 12.2 Messaging rules & edge cases

- **Thread uniqueness:** one thread per (buyer, vendor) pair, created on first message. A `UNIQUE` constraint plus `ON CONFLICT DO NOTHING` handles the race where both sides message simultaneously.
- **Who may initiate:** buyers may message any *published* vendor. Vendors may only reply, not cold-start — matching the PRD's buyer-initiated outreach model.
- **Unverified vendors** can read messages but cannot send attachments until approved (limits use of the platform as an anonymous file-distribution channel).
- **Idempotency:** each send carries a `client_nonce`; duplicate nonces return the existing message. Prevents double-sends on flaky mobile connections.
- **Ordering:** server-assigned `created_at` plus a per-thread monotonic sequence; clients render optimistically and reconcile on ack.
- **Unread counts** are denormalised on `threads` and updated in the same transaction as the insert, so the nav badge can never disagree with the thread list.
- **Attachments** ride the §8.3 pipeline; a message with a pending scan renders as "Scanning…" and becomes downloadable only on `clean`.
- **Rate limiting:** 30 messages/minute/user, 10 new-thread initiations/hour/buyer company — blunts spam-blasting of vendors (§23.20).
- **Blocking & reporting:** a vendor can report a buyer; three reports auto-flag the buyer company for staff review. A blocked pair's thread becomes read-only for both.
- **Retention:** messages retained for the account's life; a deactivated company's threads become read-only for the counterparty rather than vanishing (the counterparty may need the record for a dispute).

---

## 13. Disputes & mediation

### 13.1 Raising (B5)

Preconditions enforced server-side, not just by hiding the button: the raising company is a `buyer`, an active `relationship` with `managed_since IS NOT NULL` exists, and no open dispute exists for that pair *for the same order reference* (multiple concurrent disputes against one vendor for different POs are allowed; duplicates on the same PO are not).

Reference IDs are generated from a Postgres sequence formatted `DSP-{n}` — sequential, human-quotable, and non-guessable in the sense that matters (authorization is checked; the ID is not a secret).

### 13.2 Mediation (A5)

- Auto-assigned to a `dispute_mediator` by round-robin; `sla_due_at = raised_at + target_dispute_resolution_business_days` computed against an **IST business calendar including Indian public holidays** (a naive +5 days lands on Diwali and produces a missed SLA nobody could have met — §23.13).
- The mediator sees both sides' text and all pooled evidence.
- Decision requires an outcome selection **and** non-empty reasoning; the reasoning is published verbatim to both parties. This is enforced by schema validation, not UI-only.
- Issuing a decision is transactional: dispute → `resolved`, timeline event, audit entry, notifications to both parties, trust-score recompute, and relationship status refresh — all or nothing.

### 13.3 Asymmetric visibility (confirms PRD §8.6)

The buyer sees *that* the vendor responded but not the response text, until the decision publishes the mediator's reasoning. Implemented via `dispute_events.visible_to_buyer` / `visible_to_vendor` flags and a buyer-scoped view that never selects `disputes.vendor_response`. Verified by an integration test that asserts the buyer API response contains no substring of the vendor's response.

**Product note:** this asymmetry is faithful to the mockups but is unusual for mediation — most platforms show both sides each other's positions. Flagged for confirmation; the flags-based design makes reversing it a one-line policy change, not a rewrite.

### 13.4 Edge cases

| Case | Handling |
|---|---|
| Vendor never responds | Auto-advance to `ready_for_decision` at the window's end, recorded as a timeline event the mediator can weigh. |
| Buyer withdraws | Allowed while `awaiting_vendor_response`; status → `resolved`, outcome `no_action`, reason "withdrawn by buyer". No trust-score penalty to the vendor. |
| Buyer deactivates mid-dispute | Dispute continues; the vendor's right to a resolution isn't contingent on the counterparty staying active. |
| Vendor deactivates mid-dispute | Deactivation is permitted but the profile stays delisted and the dispute proceeds; reactivation is blocked until resolution. |
| Evidence uploaded after decision | Blocked with an explanation; the case is closed. An appeal is a new case referencing the old one (`related_dispute_id`). |
| Mediator conflict of interest | A mediator may release a case back to the pool with a recorded reason. |
| Mediator disabled with open cases | Disabling a staff member with assigned open cases requires reassignment first — the UI forces the choice rather than orphaning cases. |

---

## 14. Background jobs, scheduling & SLAs

There is **no queue and no worker deployment**. With mocked providers, the work that justified BullMQ finishes in milliseconds. Two mechanisms cover everything:

**1. Post-response work — Next.js `after()`**

Runs after the response is flushed, inside the same request lifecycle. Used for work that must not block the user but must happen promptly.

| Trigger | Work |
|---|---|
| Submit for verification | Execute mock automated checks, advance the case |
| Document upload complete | Stub AV scan, MIME validation, HEIC convert, derivatives |
| ~~Any notification-producing event~~ | *Not built in v3.0 (§15, U-17)* |
| Verification/dispute decision | Recompute trust score, invalidate caches |

**2. Scheduled work — one idempotent cron endpoint**

`POST /api/cron/nightly`, guarded by a `CRON_SECRET` bearer token, declared in `vercel.json` and invoked daily at 03:00 IST by **Vercel Cron**. It runs each task in sequence and reports per-task results:

| Task | Behaviour |
|---|---|
| Certification expiry sweep | Expire lapsed docs, revert checks, emit reminders at 60/30/7/1 days |
| Re-upload grace sweep | Emit 7/3/1-day reminders; flag lapsed cases for staff |
| Trust score reconciliation | Recompute all active vendors; log drift > 1 point |
| SLA breach sweep | Flag breaching cases into the admin attention feed |
| Discovery rank refresh | Recompute `discovery_rank` |
| Audit chain verification | Walk the hash chain; alert on a break |

**Cross-cutting job rules (unchanged from the production design — these are correctness properties, not cost decisions):**
- Every task is **idempotent** and safe to run twice. The cron endpoint can be hit manually without harm — which is also how it is tested and demoed.
- Failures are recorded to a `job_runs` table with task name, outcome and error, surfaced on the admin ops page. No silent loss.
- A run lock in Postgres prevents overlap if a run is triggered while one is in flight.
- All scheduling is **IST-anchored** with an explicit business calendar (§23.13).

**Retry behaviour:** `after()` work retries in-process up to 3 times with backoff. Anything still failing is written to `job_runs` and surfaced to staff rather than being lost — the manual queue is the backstop, exactly as in the production design.

**Upgrade path (U-6):** when real providers introduce genuine latency and rate limits, reintroduce a queue. The work is already expressed as discrete idempotent functions in `src/core`, so the change is a scheduler swap, not a rewrite.

**SLA computation** (`src/core/sla`): a pure function over (start instant, business-day/hour budget, holiday calendar) → due instant. Used identically for review SLAs, dispute targets, and re-upload grace periods, so vendor-facing dates and admin-facing dates can never disagree.

---

## 15. Notifications

### 15.1 Matrix

| Event | Vendor | Buyer | Staff | Channels |
|---|---|---|---|---|
| Each verification check settles | ✓ | — | — | email (batched), in-app |
| Document needs re-upload | ✓ | — | — | email + **SMS** (urgent per V10 preference) |
| Vendor approved / rejected | ✓ | — | — | email, in-app |
| Certification expiring (60/30/7/1 days) | ✓ | — | ✓ (digest) | email, in-app |
| New message | ✓ | ✓ | — | email (if unread >10 min), in-app |
| Dispute raised | ✓ | ✓ (ack) | ✓ | email, in-app |
| Vendor responded to dispute | — | ✓ (fact only) | ✓ | email, in-app |
| Dispute decided | ✓ | ✓ | — | email, in-app |
| New submission in queue | — | — | ✓ (digest) | email |
| Dispute ready for decision | — | — | ✓ | email, in-app |
| Weekly platform summary | — | — | ✓ (off by default) | email |
| Recommendation received | ✓ | — | — | email, in-app |
| Team invite | ✓/✓ | ✓ | ✓ | email |

### 15.2 Rules

- **Preferences are honoured per §7.6 role and V10 toggles**, with a hard exception: security-critical notices (password change, new device sign-in, account deactivation, document rejection blocking verification) are transactional and cannot be muted.
- **Batching:** verification-check emails coalesce into one digest per 15 minutes, so a vendor whose four automated checks land together gets one email, not four.
- **Deduplication:** `notifications.dedupe_key` unique constraint makes re-sends impossible even if work is retried.

**v3.0 — the notification system is not built**

No email, no SMS, no notification centre, no `sent_emails` viewer. The `notifications` and `notification_preferences` tables are still created (the preference toggles are visible product surface on V10 and the schema should not need a migration later), but **no notification is produced**.

| Channel | v3.0 |
|---|---|
| **Unread message badges** | **Built** — part of messaging working (`FR-MSG-007`) |
| In-app notification centre | Not built |
| Email | Not built. No sink, no viewer, no provider |
| SMS | Not built (also not built in v2.0) |

**Consequence for email verification:** `FR-AUTH-006` cannot function without an email channel, so in the demo **sign-up marks the address verified immediately**. The gate it protected (an unverified vendor cannot submit for verification) is retained in code but always passes. Restored at U-7.

**What this costs the demo:** nothing visible. Every state change the vendor or buyer cares about is visible in-app on a polled screen — V5 for verification, the thread for messages, the dispute detail for disputes. Notifications were the *off*-platform channel, and a demo never leaves the platform.

---

**Deferred design (v2.0) — restored at U-7:**

| Channel | Demo behaviour |
|---|---|
| **In-app** | Fully implemented. Notification centre, unread badges, per-preference filtering. This is the primary channel. |
| **Email** | Rendered with React Email and **written to a `sent_emails` table** instead of being transmitted. An admin page at `/admin/sent-emails` lists every message with its recipient, template, subject and full rendered HTML preview. |
| **SMS** | **Removed entirely.** The channel enum retains `sms` so the schema and preference model are unchanged, but no `sms` notification is ever produced. |

**Why an email sink beats a real provider for this demo:** it needs no domain, no DKIM/SPF/DMARC setup, no deliverability reputation, and cannot accidentally email a real person from a test fixture. It also makes the notification flow *demonstrable* — you can show the exact email a vendor would receive, mid-demo, without leaving the app. Wiring Resend's free tier (3,000/month) behind the same `EmailSender` interface is a one-file change once a real domain exists (upgrade **U-7**).

**Consequences of dropping SMS, recorded honestly:**
- `FR-AUTH-007` (phone OTP verification) is **deferred** — phone numbers are collected and stored but not verified.
- `FR-NOTIF-005` (DLT template registration) is **withdrawn for the demo** and returns with SMS.
- The V10 "SMS for urgent document requests" toggle renders **disabled with the label "Coming soon"** rather than being silently inert — a control that claims to do something it doesn't is worse than an absent one.
- 2FA is unaffected: admin 2FA is TOTP-only by design (§7.5), which never needed SMS.

**Bounce handling** is deferred with the email provider; the `sent_emails` sink cannot bounce.

---

## 16. Audit log & compliance

Implements P2 — "immutable and exportable for compliance" is a build requirement, not copy.

### 16.1 Immutability mechanics

1. **No grants:** the application database role has `INSERT` and `SELECT` on `audit_entries` and nothing else. `UPDATE`/`DELETE` are not granted to any role the app can assume.
2. **Trigger guard:** a `BEFORE UPDATE OR DELETE` trigger raises an exception unconditionally — defence against a mistaken future migration granting more.
3. **Hash chaining:** each row stores `prev_hash` (previous row's `row_hash`) and `row_hash = sha256(prev_hash || canonical_json(row))`. A nightly verifier walks the chain and alerts on any break. Tampering that bypasses the trigger still breaks the chain.
4. **Export:** audit entries are exportable on demand as newline-delimited JSON or CSV with a signed manifest, streamed from a cursor.

> **Demo delta:** the production design wrote daily exports to an **S3 Object Lock (COMPLIANCE mode, 7-year)** bucket that not even the root account can delete. That is paid storage, and irreversible retention is an active liability on a demo — you cannot clean up test data even when you want to. The demo keeps mechanisms 1–3 in full (they are pure SQL and code, and cost nothing) and replaces WORM with on-demand export. **Mechanism 3, the hash chain, is what preserves tamper-evidence in the meantime** — a demo can still prove its audit log is intact. Upgrade **U-4**.

### 16.2 What is logged

Every state transition (§6), every authentication event (success and failure, with IP and coarse geo), every document view by staff, every settings change (with a before/after diff in `metadata`), every team invitation/role change, every data export, every dispute decision, and every privacy-relevant action (share-link creation, visibility toggle change).

Each entry carries a human-readable `summary` — the A7 mockup renders these directly, so they are composed at write time from a template registry rather than being generated at read time from raw fields.

### 16.3 Access & retention

`super_admin` and `read_only` roles may view/search/export (per §7.6). Retention: 7 years for audit entries; PII inside `metadata` is minimised at write time (no document contents, no message bodies — references only).

---

## 17. Admin console

> ## ⚠️ v3.0 — the admin console is not built
>
> The eleven admin screens below remain the **production specification**. For the demo they are replaced by **one hidden page: Demo Control** (§17.0). This section is retained because it is what U-16 restores, not because it is being built now.

### 17.0 Demo Control — the admin simulation

**Route:** `/demo-control` · **Access:** shared-secret gate (`DEMO_CONTROL_SECRET`), excluded from production builds by a build-time flag · **Theme:** Industry · **Desktop-only**

A single utilitarian page that lets whoever is running a demo drive the state transitions the vendor and buyer flows react to. It is a **stage control, not a product surface** — no polish, no empty states, no mobile layout.

**What it does:**

| Control | Effect | Preserves |
|---|---|---|
| Vendor list with case status and `N/M` checks | Read-only overview | — |
| **Verify / Reject** a document, with a reason field | Document → `verified` / `awaiting_reupload`; reason shown verbatim to the vendor on V5 and V8 | `FR-VER-013` |
| **Approve vendor** | Case → `approved`, `published_at` set, trust score recomputed, audit entry, vendor discoverable. **Disabled until every required check is `verified` or `skipped`**, with the tooltip naming what is outstanding | `FR-VER-014` — the "human approves" invariant |
| **Reject vendor** (reason required) | Case → `rejected`; vendor sees the reason and a resubmit path | `FR-VER-015` |
| **Issue dispute decision** — outcome radio + required reasoning | Dispute → `resolved`; reasoning published to both parties; trust score recomputed | `FR-DSP-010` |
| **Auto-advance toggle + delay** (default on, 30s) | Manual checks (`epfo_esic`, `address_proof`) self-verify after the delay, so an unattended demo still progresses | — |
| **Forced provider failure** switch | Next N automated checks return `provider_unavailable`, exercising the degradation path | `FR-VER-006` |
| **Reset demo data** | Re-runs the seed | — |

**Why a control panel rather than pure auto-advance:** the single most persuasive moment in a demo is a **document rejection followed by the vendor's re-upload** — it is what distinguishes a verification platform from a directory. Auto-advance can only ever show the happy path. This page costs ~1.5 days against the admin console's ~20 and keeps that moment.

**What it deliberately does not do:** no dashboard, no queue with tabs and assignment, no team management, no audit-log search, no reports, no settings editing, no staff auth realm, no 2FA. Those are `FR-ADM-*`, `FR-RPT-*`, `FR-AUDIT-005/006`, `FR-SET-003..007` — all deferred to **U-16**.

**Invariants it must still honour:**
- Every action writes an audit entry attributed to `demo-control` (never `system`, so a real approval is never confused with an automatic one).
- Approval remains gated on all required checks settling — the no-auto-approve rule is enforced here exactly as it would be in A3.
- Dispute decisions still require non-empty reasoning, validated by schema.

### 17.1 Screen-to-implementation map *(production specification — deferred)*

| Screen | Implementation notes |
|---|---|
| A0 / A0b Sign-in + 2FA | §7.5. OTP inputs are one `<input>` per digit with paste-splitting and auto-advance; rate-limited 5 attempts/10 min, then a 15-minute lock with an audit entry. |
| A1 Dashboard | KPI tiles from cached aggregates (60s TTL); "Needs your attention" is a UNION over unassigned cases, expiring certs, and disputes ready for decision, ordered by urgency then age; "Team activity today" from `audit_entries` grouped by actor. |
| A2 Verification queue | Server-rendered table, keyset paginated, tab counts from a single grouped query. Polls every 10s so two reviewers see each other's claims; optimistic locking is the actual guard (§9.5). |
| A3 Vendor review detail | §9.5. Optimistic locking, per-document and case-level actions, sandboxed document viewer, per-vendor audit trail. |
| A4 Disputes queue | Same pattern as A2, filtered by mediator permission. |
| A5 Mediation detail | §13.2. Decision form is a single transaction; the reasoning field is required and published. |
| A6 Team & roles | §7.6 self-protection rules. Invites are single-use, 72h, hashed tokens; "Resend invite" rotates the token and invalidates the prior one. |
| A7 Audit log | §16. Search by vendor/case/admin uses the GIN index on `metadata` plus trigram on `summary`. Export streams NDJSON/CSV. |
| A8 Reports | §18. |
| A9 Settings | Writes to `platform_settings` + `category_document_rules`, each change diffed into the audit log. Changing required documents applies to *future* submissions only; in-flight cases keep their snapshot (§23.19). |

### 17.2 Staff impersonation — deliberately excluded

No "view as vendor" impersonation in v1. It would create a hole in the buyer-privacy boundary and an audit ambiguity ("did the vendor do this, or did staff?"). If support needs it later, it must be a separate, heavily-audited, consent-gated feature — noted so it isn't added casually.

---

## 18. Reporting & analytics

- **Query strategy:** each of A8's panels is a parameterised SQL query in `src/db/reports/`, reviewed as SQL. *Demo:* queries run against the primary — the free tier has no read replica and at demo volume none is needed.
- **Period-over-period deltas** (e.g. "↑ 12% vs. prior 30d") compute both windows in one query via `FILTER (WHERE ...)` aggregates — one round trip, no drift between the two numbers.
- **Materialised views** for `vendors_by_category` and `dispute_outcomes_90d`, refreshed hourly `CONCURRENTLY`. The expiring-certifications table queries live data (it drives an action).
- **CSV export** streams from a cursor rather than buffering — a 2-year export must not hold the whole result set in memory. Exports over 50k rows are queued and emailed as a signed, 24h-expiring link, and the export itself is audit-logged.
- **Timezone:** all report boundaries are IST calendar days. "Last 30 days" means 30 IST days ending at the current IST day boundary — stated in the UI so a report is reproducible.
- **Zero/edge states:** every panel has a defined empty state ("No certifications expiring in this window"), and deltas render as "—" rather than "∞%" when the prior period was zero (§23.22).

---

## 19. Frontend architecture

### 19.1 Rendering strategy

| Surface | Strategy | Why |
|---|---|---|
| Discovery (B2/M1) | Server Component + streaming, `dynamic` with 60s cache on facet counts | Fast first paint on a mostly-read page; filters are URL state so results are shareable and back-button-correct. |
| Vendor profile (B3/M2) | Server Component, ISR-style revalidation on profile update | Content is stable between edits. |
| Onboarding (V2–V4) | Client Components with Server Actions | Heavy form state, autosave, file uploads. |
| Verification status (V5/MV2) | Server-rendered shell + client-polled check rows (5s, focus-gated) | Delivers the "updates live" promise (§12.1). |
| Messages (V9/B6/M4) | Client Component + polling (5s, focus-gated) | Inherently interactive. |
| Admin tables (A2/A4/A7) | Server Components with URL-driven filters | Dense, mostly read, deep-linkable. |

### 19.2 State management

- **URL is the source of truth** for filters, tabs, and pagination (`nuqs`) — so a filtered discovery view or a queue tab is shareable and survives refresh.
- **TanStack Query** for client-side server state (messages, live counts) with `refetchInterval` polling, paused while the tab is hidden.
- **React Hook Form + Zod** for all forms, sharing the exact schema the server validates with — no drift between client and server rules.
- **No global client store.** Nothing in this product needs one; adding one invites incidental coupling.

### 19.3 The dual theme system (P6)

```css
/* src/ui/themes/industry.css */
[data-theme="industry"] {
  --bg: #f2f2f3;      --surface: #e9e9ea;   --text: #1d1f20;
  --accent: #5980a6;  --accent-ink: #416180; --accent-deep: #2c455d;
  --accent-tint: #eef6ff; --alert: #2b2b2d;
  --hairline: rgb(29 31 32 / .16);
  --radius: 0px;
  --font-display: "Barlow Condensed"; --font-body: "Barlow";
}
/* src/ui/themes/editorial.css */
[data-theme="editorial"] {
  --bg: #F7F3EC;      --surface: #ffffff;   --text: #17130F;
  --accent: #E63A2E;  --accent-ink: #C22A20; --accent-tint: #FDEAE8;
  --success: #1F6E43; --dark-surface: #17130F;
  --hairline: rgb(23 19 15 / .12);
  --radius: 12px;     --radius-pill: 999px;
  --font-display: "Playfair Display"; --font-body: "Work Sans";
}
```

- The attribute is set once on `<html>` per route group layout — `(vendor)` and admin get `industry`, `(buyer)` gets `editorial`. **No component ever branches on theme**; they consume tokens.
- Shared primitives in `src/ui` (Button, Field, Badge, Table, Modal, Toggle, Tabs, FileDrop, StatusChip) are token-driven and render correctly under both themes. Verified by Storybook stories rendered in both themes and snapshot-tested.
- Fonts self-hosted (`next/font/local`) with `font-display: swap` and preloaded subsets — no Google Fonts request, which matters for both performance and avoiding a third-country data transfer.
- Status chips derive from a single `statusTone(status)` map, so the vendor, buyer, and admin views of the same underlying state can never disagree visually.

### 19.4 Accessibility

WCAG 2.2 AA as the bar. Concretely: Radix primitives supply focus management and ARIA for dialogs/tabs/selects; all status is conveyed by text and icon, never colour alone (the Industry system's "tone and weight, not new hues" rule makes this essential); visible focus rings tokenised per theme; the file-drop zones have keyboard-accessible fallback buttons; the 6-box OTP input is a labelled group with paste support; forms associate errors via `aria-describedby`; contrast is CI-checked against both token sets. Automated axe checks in Playwright plus a manual keyboard/screen-reader pass per release.

---

## 20. Mobile responsiveness strategy

### 20.1 Approach

Mobile-first CSS, single responsive codebase — no separate mobile app or `/m/` routes. The mockups' 390px mobile frames (MV1–MV4, M1–M5) are the small-breakpoint rendering of the same routes, not different pages.

**Breakpoints** (Tailwind defaults, used deliberately):

| Token | Min width | Layout behaviour |
|---|---|---|
| base | 0 | Single column. Sidebar → bottom tab bar or drawer. Tables → stacked cards. |
| `sm` | 640 | Two-column form fields where they fit. |
| `md` | 768 | Vendor sidebar becomes a persistent rail; discovery grid → 2-up. |
| `lg` | 1024 | Full desktop chrome; discovery → 3-up; profile gains its sidebar column. |
| `xl` | 1280 | Discovery → 4-up (matches B2); max content width 1440px. |

### 20.2 Pattern translations

| Desktop pattern | Mobile rendering |
|---|---|
| 216px vendor sidebar (V5–V10) | Fixed bottom tab bar (Overview / Verification / Profile / Messages / More), badge counts preserved. |
| Buyer top nav (B2–B8) | Compact app bar + hamburger drawer; search collapses to an icon expanding full-width. |
| Data tables (B7, A2, A4) | Stacked cards with label/value pairs — exactly what M5 shows for disputes. |
| Two-pane messaging (V9/B6) | Master-detail: list view → thread view with back navigation (M4). |
| Filter chip rows (B2) | Horizontally scrollable chip strip with scroll-snap + edge fade (M1). |
| Modals (B5 raise dispute) | Full-screen sheet below `sm`, centred dialog above. |
| 4-up stat grids (V6, A1) | 2-up at `sm`, 1-up below. |
| Multi-column forms | Single column; field order preserved. |
| Wide profile + sidebar (B3) | Sidebar content flows below main content in priority order: trust score → verification audit → past companies → catalogue. |

### 20.3 Mobile-specific behaviours

- Tap targets ≥44×44px; primary actions within thumb reach; sticky composer above the keyboard using `dvh` units and `visualViewport` (avoids the iOS keyboard-overlap bug that plagues fixed composers).
- Camera capture for document upload (`capture="environment"`), with HEIC→JPEG conversion server-side (§8.3) so iPhone uploads don't fail.
- Upload progress with resumability, and an explicit warning before a >10MB upload on a metered connection.
- `font-size: 16px` minimum on inputs to prevent iOS auto-zoom.
- Safe-area insets respected for the bottom tab bar on notched devices.
- Offline/flaky handling: message sends queue locally and retry with their `client_nonce`; a persistent "reconnecting" banner replaces silent failure.

### 20.4 Desktop-only surfaces (P7)

Per the PRD, onboarding step 3 (documents & financials, V4) and the entire admin console are desktop-only **by design**. They must fail *informatively*:

- **Onboarding step 3 on <768px:** steps 1–2 complete normally on mobile; step 3 renders a purpose-built interstitial — "Uploading your documents works best on a larger screen. We've saved your progress and emailed you a link to continue on a computer." with a "Continue anyway" escape hatch that renders a functional, if cramped, single-column version. Never a dead end, never a broken layout.
- **Admin console on <1024px:** a full-screen notice — "The TrustBridge admin console requires a desktop browser." No degraded mode; reviewing compliance documents on a phone is a decision-quality risk, not just a layout inconvenience.

Both are implemented as server-side rendered states based on a client hint plus a CSS fallback, so there is no flash of broken layout before JS loads.

### 20.5 Verification

Playwright runs the mobile E2E suite at 390×844 (iPhone 14) and 360×800 (common Android) in addition to 1440×900. Visual regression snapshots are captured at all three widths for every screen with a mockup counterpart.

---

## 21. API design

### 21.1 tRPC router layout

```
appRouter
├── auth        signup, login, verifyEmail, verifyPhone, enable2fa, session
├── onboarding  saveDomain, saveProfile, uploadIntent, submitForVerification
├── vendor      profile.get/update, documents.list/replace, portfolio.*,
│               workHistory.*, links.*, verification.status, sharing.update
├── buyer       discover.search, vendors.get, relationships.bookmark/manage/recommend,
│               disputes.raise/list/get/addRecord
├── messaging   threads.list, thread.get, message.send, message.markRead
├── notifications  list, markRead, preferences.update
└── admin  (mounted under the (admin) route group, separate root router)
    ├── queue      list, get, assign, verifyCheck, rejectCheck, requestResubmission,
    │              verifyVendor, rejectVendor
    ├── disputes   list, get, assign, release, decide, messageParties
    ├── team       list, invite, resendInvite, updateRole, disable
    ├── audit      search, export
    ├── reports    kpis, byCategory, disputeOutcomes, expiringCerts, exportCsv
    └── settings   get, update
```

The admin router is a **separate root router with its own auth realm**. In the demo it ships inside the same application (§3.1); it is never mounted on a marketplace route and never reachable with a marketplace session. Upgrade **U-1** restores physical separation.

### 21.2 Conventions

- Every procedure declares `.meta({ policy })`; middleware evaluates it before the resolver. A procedure without a policy fails CI.
- Mutations that create or charge accept an `idempotencyKey`; results are stored in an `idempotency_keys` table for 24h keyed by (user, procedure, key).
- Errors are typed domain errors mapped to stable codes (`VERIFICATION_INCOMPLETE`, `RELATIONSHIP_REQUIRED`, `DOCUMENT_INFECTED`), never raw exception text — no internal detail leaks to the client.
- All list procedures are keyset-paginated with a consistent `{ items, nextCursor }` shape.

### 21.3 Rate limiting

Sliding-window counters in a Postgres `rate_limit_counters` table, keyed by IP for anonymous and by user for authenticated (upgrade **U-12** moves these to Redis if abuse appears):

| Surface | Limit |
|---|---|
| Login / OTP attempts | 5 / 10 min, then progressive lockout |
| Signup | 3 / hour / IP |
| Email/SMS resend | 3 / hour / address |
| File upload intent | 20 / hour / company |
| Message send | 30 / min / user |
| New thread initiation | 10 / hour / buyer company |
| Discovery search | 60 / min / user |
| Dispute raise | 5 / day / buyer company |
| Admin export | 10 / hour / staff |

Exceeding a limit returns `429` with `Retry-After`; the UI renders a specific message, never a generic failure.

### 21.4 Public / partner API

Out of scope for v1, but the boundary is drawn: any future public REST/webhook surface mounts at `api.trustbridge.io` as its own deployment with its own token-based auth and its own rate limits, consuming `src/core` — it will not reuse marketplace session auth.

---

## 22. Cross-cutting concerns

### 22.1 Configuration

Environment variables validated at boot by a Zod schema; the process **refuses to start** on a missing or malformed value rather than failing at first use. Secrets in AWS Secrets Manager, injected by ECS, rotated quarterly (DB credentials automatically).

### 22.2 Observability

Scaled to match a two-user demo. The discipline is kept; the infrastructure is not.

- **Logging:** structured JSON to Vercel's log drain, carrying `request_id`/`company_id`/`actor_id`, with a PII scrubber that strips document contents, message bodies, OTPs and bank numbers before emission. **Kept in full — it costs nothing and it is what makes the demo debuggable.**
- **Errors:** Sentry free tier (5k events/month) if configured; otherwise Vercel logs. PII scrubbing applies either way.
- **Business visibility:** rather than a metrics stack, the admin ops page reads live from Postgres — queue depth by status, SLA breaches, verification outcomes by check type, `job_runs` history, audit-chain status. Same questions answered, one SQL query instead of a time-series database.
- **Tracing:** dropped. `request_id` correlation in logs is sufficient at this scale.
- **Alerting:** dropped as paging; the nightly cron reports failures into `job_runs` and the admin attention feed. Upgrade **U-8** restores real alerting when there are users whose experience degrades unnoticed.

### 22.3 Internationalisation readiness

Copy lives in message catalogues (`next-intl`) from day one with English as the only shipped locale. Given the vendor base (Tiruppur, Ludhiana, Coimbatore, Jaipur), Hindi and Tamil are the likely next locales; retrofitting extraction later is far more expensive than doing it now. Dates render as IST with explicit formatting, currency as INR with Indian digit grouping (`₹5,00,000`, not `₹500,000`), and phone numbers validate as E.164 with `+91` default.

### 22.4 Data lifecycle

- **Deactivation (V10)** is a soft state: profile delisted, checks paused, messages read-only, data retained. Reactivation restores state. Blocked while a dispute is open (§13.4).
- **Deletion request (DPDP Act):** a staff-executed workflow that anonymises PII, retains legally-required compliance records for their statutory period, and writes an audit entry. Not a `DELETE FROM companies`.
- **Backups:** RDS automated backups (35-day retention) plus daily snapshots to a separate account; S3 versioning plus cross-account replication of the audit-export bucket only. **Restore is rehearsed quarterly** — an untested backup isn't a backup.

---

## 23. Edge case register

Consolidated and numbered so they can be tracked as test cases. Cases already covered in depth above are cross-referenced rather than repeated.

**Onboarding & profile**
1. **Vendor abandons onboarding mid-wizard.** Every step autosaves on blur to a draft; "Save & exit" (V2–V4) is explicit. A reminder email fires at 24h and 72h, then stops. Resuming lands on the furthest incomplete step.
2. **Vendor changes categories after submission.** Recomputes the required document set. Newly-required documents appear as `not_uploaded`, the case reverts to `manual_review`, and the vendor is told exactly which documents the change added — never a silent denominator change.
3. **HEIC/HEIF upload from iPhone.** Converted server-side to JPEG (§8.3). Without this, a large share of mobile document uploads fail.
4. **File extension lies about content** (`.pdf` that is actually an `.exe`). MIME sniffed from magic bytes; mismatch rejected with a specific message.
5. **Same file uploaded for two document types.** Allowed but flagged to the reviewer via `sha256` match ("this file was also submitted as PAN card") — a common genuine mistake and an occasional fraud signal.
6. **Duplicate submission** (double-click on "Submit for verification"). Idempotency key + unique partial index on `verification_cases(company_id) WHERE status IN ('new_submission','manual_review')`.
7. **Duplicate message send on flaky mobile.** `client_nonce` dedupe (§12.2).
8. **Two team members edit the profile simultaneously.** Last-write-wins per field with a stale-data warning banner driven by `updated_at` comparison; document actions use optimistic locking instead (data loss there is unacceptable).
9. **Owner leaves the company / is the only owner.** The last `owner` cannot be removed or demoted; ownership transfer is an explicit flow requiring the new owner to accept.
10. **Invite sent to an email already in another company.** Blocked with a clear message — a user belongs to exactly one company.

**Verification & integrations**
11. **DLT-unregistered SMS template.** Startup assertion fails the deploy (§15.2). Without this, SMS silently disappears in production and nobody notices for days.
12. **GSTIN legal name differs cosmetically** ("Pvt Ltd" vs "Private Limited"). Normalised fuzzy match with reviewer-visible both-strings comparison (§9.4).
13. **SLA lands on an Indian public holiday.** Business calendar with a maintained holiday list (§14). Also handles the state-specific holidays that differ across Tamil Nadu / Punjab / Gujarat — the calendar is national-plus-configurable.
14. **Two reviewers open the same case.** Optimistic locking with a named-collision message (§9.5).
15. **Last super admin demotes themselves.** Blocked in a locking transaction (§7.6).
16. **Provider returns success then the callback never arrives.** Reconciliation poll by provider reference; the ₹1 is never re-charged (idempotency key).
17. **Vendor's GST is cancelled after approval.** Periodic re-validation (quarterly) of previously-verified statutory identifiers; a status change flags the vendor for staff review rather than silently delisting.
18. **Certification expires while the vendor is mid-dispute.** Independent lifecycles; the expiry is recorded as mediation context but does not auto-resolve the dispute.
19. **Admin changes required-document rules mid-review.** In-flight cases keep their snapshot; the change applies to future submissions (§17.1).
20. **Buyer mass-messages every vendor.** Rate limits (§21.3) plus report/block (§12.2).

**Discovery, relationships & disputes**
21. **Vendor deactivates while bookmarked/managed.** Card renders as "No longer available"; the relationship row and message history persist so the buyer's records survive.
22. **Report period has zero prior data.** Deltas render "—", not "∞%" or "NaN%" (§18).
23. **Buyer raises a dispute seconds after adding a managed vendor.** Allowed — there is no legitimate reason to impose a waiting period, and rate limits (5/day) cover abuse.
24. **Signup email enumeration.** Account-type collision is only revealed after identity verification, and generic messaging is used pre-verification (§7.2).
25. **Share link forwarded beyond the intended buyer.** Share tokens are per-recipient, revocable, expiring, and access-logged; the "shared with N buyers this month" counter (V6) is derived from that log. Revoking a token is immediate.
26. **Buyer bookmarks a vendor, vendor is then rejected in verification.** Vendor disappears from discovery; the bookmark persists but renders as "Verification pending" rather than exposing the rejection (a rejection is not the buyer's business).
27. **Clock skew / DST.** Everything is stored in UTC (`timestamptz`) and rendered in IST. India has no DST, but storage discipline protects against a future non-IST market.
28. **Extremely long free text** (about, dispute claims). Server-enforced length caps with graceful client counters; no truncation surprises after save.
29. **Emoji / non-Latin script in company names.** Postgres is UTF-8 throughout; slug generation transliterates and falls back to a numeric slug rather than producing an empty one.
30. **A vendor with zero portfolio items, zero work history, or no about text.** Every profile section has a defined empty state on all three surfaces (vendor edit view, buyer view, mobile), and profile completeness (§10.2) reflects the gap rather than the page looking broken.

---

## 24. Security & compliance posture

| Area | Measure |
|---|---|
| Transport | TLS 1.3, HSTS with preload, TLS-only bucket policies. |
| Headers | Strict CSP with nonces (no `unsafe-inline`), `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy` denying all unused features. |
| CSRF | SameSite=Lax cookies + origin checking on all mutations. |
| Passwords | argon2id (memory-hard params tuned to ~250ms), breach-list check on set via k-anonymity range query. |
| Injection | Parameterised queries only (Drizzle); no string-built SQL anywhere, enforced by lint. |
| XSS | React escaping by default; `dangerouslySetInnerHTML` banned by lint rule; user-supplied URLs validated against an allowlist of schemes and rendered with `rel="noopener noreferrer nofollow"`. |
| File upload | AV scan, magic-byte MIME validation, size caps, no execution path, served with `Content-Disposition: attachment` and `X-Content-Type-Options: nosniff`. |
| Secrets | Secrets Manager, never in env files in the repo; git-secrets pre-commit hook. |
| Dependencies | Renovate + `pnpm audit` in CI; SBOM generated per release. |
| Admin access | Invite-only, mandatory TOTP 2FA, idle timeout, full audit (§7.5, §16). *Demo delta:* no OIDC SSO (needs a paid IdP tenant) and no IP allowlist (needs a separate origin). Email+password plus mandatory TOTP is the demo configuration. |
| Data residency | Supabase region set to Mumbai. Vercel's edge is global. **Acceptable only because of P10 (synthetic data).** Upgrade **U-9**. |
| DPDP Act 2023 | **Not applicable to the demo** — no personal data is processed (P10). The consent-capture UI and the erasure/correction workflows are still built, because they are product surface, but they operate on synthetic records. Legal review is a gate before real data, not before the demo. |
| Pen testing | **Deferred.** A third-party test costs ₹1–5 lakh and tests a system holding nothing. Required before real data — upgrade **U-10**. |
| Incident response | Deferred as a formal runbook. With synthetic data the worst case is redeploying and reseeding. |

### 24.1 Security properties kept at zero cost

These survive the cost reduction **unchanged**, because they are code and SQL rather than infrastructure — and cutting them would produce a demo that teaches the wrong lessons about the product:

- The **four-layer buyer-privacy boundary** (§8.2), including its release-blocking test.
- **Append-only audit log with hash chaining** (§16.1 mechanisms 1–3).
- **Server-side RBAC** on every procedure, with the CI lint rule that fails a policy-less procedure.
- **Tenant isolation** via `AuthContext` plus Postgres RLS.
- **argon2id** password hashing, **TOTP** 2FA, session versioning and revocation.
- **Strict CSP, security headers, parameterised queries, magic-byte MIME validation.**
- **Field-level encryption** of bank numbers and TOTP secrets.

### 24.2 Known security gaps in the demo — do not ship these to real users

| Gap | Risk | Closed by |
|---|---|---|
| **No real antivirus scanning** — the stub marks every file clean | A malicious upload is stored and servable to staff | U-11 |
| No separate admin origin | Marketplace XSS could reach admin functionality | U-1 |
| No WORM audit retention | Audit history is deletable by anyone with database access | U-4 |
| No penetration test | Unknown unknowns | U-10 |
| No rate-limit durability | Postgres counters are adequate but unhardened against distributed abuse | U-12 |
| Phone numbers unverified | Collected but never confirmed (SMS dropped) | U-7 |

The demo environment must display a persistent banner reading **"Demo environment — synthetic data only"** so no one mistakes it for a system that can safely receive real documents.

---

## 25. Testing strategy

Scaled to demo stakes: keep the tests that protect correctness and the privacy boundary, drop the ones that protect scale we don't have.

| Layer | Tool | Coverage target & focus | Demo status |
|---|---|---|---|
| Unit | Vitest | `src/core` at **≥90%** — state machines, trust score, SLA/business-calendar math, required-document resolution. Pure functions; no excuse for gaps. | **Kept in full** — cheapest, highest-value tests in the suite |
| Integration | Vitest against a dedicated Supabase test schema | Repositories, RBAC enforcement, transactional boundaries, RLS behaviour, idempotency. | **Kept**, minus Testcontainers (slow on free CI) |
| Contract | MSW against mock-provider fixtures | Every outcome the mock can produce, mapped to `FR-VER-005` failure reasons. | **Kept** — cheaper than before, since the mock *is* the fixture |
| E2E | Playwright | The 8 journeys below, at 390px and 1440px. | **Reduced** from 3 widths to 2 |
| Visual regression | Playwright screenshots | Key screens only, both themes, 2 widths. | **Reduced** from every screen — snapshot storage and maintenance time are the cost, not money |
| Accessibility | axe-core in Playwright | WCAG 2.2 AA on primary routes; zero critical violations blocks release. | **Kept** — free, and retrofitting a11y later is expensive |
| Load | — | — | **Dropped.** Two users. Restore at U-13. |
| Security scanning | `pnpm audit` in CI | Known-vulnerable dependencies. | **Reduced** — ZAP baseline and pen test deferred to U-10 |

**Release-blocking E2E journeys:**
1. Vendor signup → 3-step onboarding → submit → automated checks pass → admin manual review → approve → profile published and discoverable.
2. Document rejection → vendor re-upload → re-review → approval, with the grace-period timer observed.
3. Buyer signup → discover with filters → view profile → bookmark → add to managed → message with attachment → recommend.
4. Buyer raises dispute → vendor responds → mediator decides → both parties notified → trust score updated.
5. Admin SSO + 2FA → queue → review with document viewing → decision → audit entries present and hash chain intact.
6. Certification expiry sweep → reminder at 60/30/7/1 → expiry → profile reflects lapsed state → vendor remains published.
7. **Privacy assertion:** buyer session attempts document access through every available path (API, signed URL, view) and is denied at each. Non-negotiable, release-blocking.
8. Mobile: vendor verification status and buyer discovery→profile→message at 390px; admin console at 390px shows the desktop-required notice.

---

## 26. Environments, CI/CD & operations

**Environments — two, not four:**

| Environment | What it is | Cost |
|---|---|---|
| `local` | `supabase start` (local Postgres + Storage in Docker) + `next dev`. Mock providers and the email sink mean **no external service is needed to develop offline**. | free |
| `preview` | Vercel per-PR deployment against a Supabase preview branch, auto-seeded. | free |
| `demo` (production) | Vercel production + the Supabase free project. | free |

Staging is dropped — with two users and synthetic data, `preview` serves that purpose.

**Pipeline:**
```
PR   → typecheck → lint → unit → integration → build
     → preview deploy → E2E + a11y → review
main → migrate (Supabase CLI) → deploy → smoke test
```

- **Migrations run before deploy** under expand/contract discipline (§5.4), so a rollback never faces an incompatible schema.
- **Rollback:** Vercel keeps every deployment; rolling back is promoting the previous one — one click, seconds.
- **Feature flags:** a simple `platform_settings`-backed flag table rather than a flag service.
- **Seeding:** `pnpm seed` provisions the full PRD cast (Meridian Apparel Works, Northfield Retail Co., Ananya Rao, DSP-1042) plus vendors deliberately positioned in every verification and dispute state, so the demo can start mid-story instead of from an empty database.

### 26.3 Free-tier operational notes

Real constraints to design around, not surprises to discover live:

- **Supabase pauses a free project after ~7 days of inactivity.** First request after a pause takes a few seconds while it resumes. Before a scheduled demo, hit the app once to wake it. The nightly Vercel Cron run also keeps it warm as a side effect.
- **Vercel Hobby is licensed for personal, non-commercial use.** **Decision on record (2026-08-10): the demo runs on Hobby**, on the stated basis that it is a personal/internal prototype rather than a company-operated product. The distinction Vercel draws is personal-vs-business, not internal-vs-external, so this assumption is worth re-checking if any of the following becomes true — each is a trigger for **U-14** (Pro, $20/month per user):
  - the company owns the Vercel account or the deployment
  - it is shown to anyone outside the immediate team, including clients or investors
  - it is used in a sales, fundraising, or revenue-generating context
  - it moves from demo to any form of production use

  Upgrading is a plan change, not an architecture change — nothing else in this document depends on it.
- **Vercel Cron on Hobby: 2 jobs, daily granularity.** We use one, daily, which fits exactly. Sub-daily schedules would require Pro or the GitHub Actions fallback.
- **Serverless function duration** is capped (Hobby default 10s, extendable to 60s on `maxDuration`). This is why SSE was rejected (§12.1) and why the nightly cron endpoint runs tasks sequentially with per-task time budgets rather than as one long transaction.
- **Supabase free: 500MB database, 1GB storage.** Ample for synthetic data; §27 sets the monitoring trigger.
- **Serverless cold starts** add a few hundred milliseconds to the first request after idle. Acceptable for a demo; noted so it is not mistaken for a performance defect.

---

## 27. Performance budgets & scaling plan

**Budgets** (enforced in CI via Lighthouse CI; load-test assertions deferred to U-13):

| Metric | Target |
|---|---|
| LCP — discovery, mobile 4G | < 2.5s |
| INP | < 200ms |
| CLS | < 0.1 |
| JS bundle, buyer discovery route | < 180KB gzipped |
| p95 API latency (reads) | < 300ms |
| p95 discovery search | < 300ms |
| p95 document upload intent | < 150ms |
| Automated verification check | < 30s p95 end to end |

**Scaling path, in order of need:** read replica for reports → CDN caching of published profiles → materialised discovery rank → dedicated search engine at the §10.4 trigger → table partitioning for `audit_entries` and `messages` by month → separate worker pools per queue class. Each step is independently deployable; none require a rewrite.

---

## 28. Delivery phases

The v1.0 plan was 24–28 weeks for 4–6 engineers — a production build. **A demo is a different job.** Mocked providers, no queue, no realtime service, no IaC, and no compliance workstream remove a large share of that effort.

| Phase | Scope | Ideal-days | Exit criteria |
|---|---|---|---|
| **0 — Foundation** | Next.js app, Supabase, CI/CD, schema, auth, dual theme, UI primitives, storage policies, simplified audit | 14.25 | A themed page renders in both systems; sign-up and sign-in work; deploys automated. |
| **1 — Vendor core** | V1–V8, V10: onboarding, upload pipeline, case creation, status page, documents, trust profile, portfolio, settings | 20.5 | Vendor completes onboarding and submits; documents version; status page polls live; **every screen closes state-complete, responsive-verified and axe-clean at merge**. |
| **2 — Verification engine + Demo Control** | Mock providers (4 patterns), state machine, required-check resolver, **Demo Control page**, sweep handler | 4.75 | End-to-end verification approves a vendor from Demo Control and publishes their profile. |
| **3 — Buyer flow** | B1–B4, M1–M2, discovery + ranking, profile, relationships, trust score | 12.5 | Buyer finds and manages a vendor; **privacy assertion test passes**. |
| **4 — Messaging** | V9, B6, M4, polling, attachments, unread badges, rate limits | 5.5 | Both sides converse with attachments. |
| **5 — Disputes** | B5, B7, B8, M5 + vendor-side dispute screens; decision from Demo Control | 7.75 | Full lifecycle including published reasoning and trust-score effect. |
| **6 — Polish** | Cross-screen consistency pass, deferral integrity, performance, full seed, E2E | 5.75 | 39 screens implemented; budgets met. |

**Total: 71.0 ideal-days** (down from 91.5 in v2.0 — a 22% reduction from dropping the admin console and notifications, plus a demo-minimum cut to Phase 2).

> **Two adjustments since the v3.0 draft**, both from the token-optimisation pass — see `IMPLEMENTATION_PLAN.md §1.3`:
> - **Phase 2 cut 7.5 → 4.75** (`IMPLEMENTATION_PLAN.md §2.0`): mock-provider patterns 9 → 4, no circuit breaker or fuzzy name matching, sweep triggered manually instead of on a schedule. **`FR-VER-006` (provider degradation) defers to U-2 as a result.** The no-auto-approve edge, the verbatim rejection reason, and `demo_control` attribution are explicitly held.
> - **Per-screen state/responsive/a11y checks moved out of Phase 6** into the universal Definition of Done, redistributing 1.75d into Phases 1/3/5 and leaving a 0.75d cross-screen consistency pass. Net schedule change zero; the point was to stop re-reading the whole app at peak context.

| Team | Calendar |
|---|---|
| 1 engineer | **19–22 weeks** |
| 2 engineers | **10–12 weeks** |
| 3 engineers | **7–9 weeks** |

### 28.1 If the timeline needs to be shorter

A demo's job is to make the product legible, and some screens carry far more of that weight than others. Cut in this order:

*(Reports, audit UI, team management and platform settings are already cut in v3.0 — the list below is what remains cuttable.)*

| Cut | Saves | What the demo loses |
|---|---|---|
| Portfolio/catalogue editing (V7) — seed content, defer editing | ~1.5 days | Vendors can't add work live |
| Mobile polish beyond the 5 mocked mobile screens | ~2 days | Responsive gaps on secondary screens |
| Buyer settings (unmocked) | ~0.5 day | Buyers can't edit their own account |
| Recommend flow (unmocked) | ~1 day | Trust score's recommendation component becomes seed-only |
| Disputes entirely | ~6.5 days | Buyer flow reduces to discovery + messaging; trust score loses its dispute component |

**Never cut:** the verification lifecycle (V4→V5→A3→approved), the privacy boundary, or the dispute lifecycle. Those three *are* the product — a demo without them shows a directory, not TrustBridge.

---

## 29. Risk register

Re-rated for a demo. Risks that were about scale and compliance drop; risks that are about *the demo being mistaken for production* rise.

| Risk | Impact | Likelihood | Mitigation |
|---|---|---|---|
| **Real data is entered into the demo** | **Critical** — every deferral in §24.2 assumed synthetic data (P10) | **Medium** — demos attract real documents | Persistent "synthetic data only" banner; seeded fixtures that make real uploads unnecessary; §24.2 gap table stated in the demo handover. **This is now the top risk.** |
| **The demo is mistaken for production-ready** | High — the stub antivirus and absent pen test become someone's problem | Medium | §30 exists precisely for this. Any handover states the upgrade list explicitly. |
| Buyer-privacy boundary breached by a future change | **Critical** — the entire value proposition | Low | Four independent enforcement layers (§8.2) plus a release-blocking test. **Kept at full strength in the demo.** |
| Vercel Hobby licence breached by commercial use | Medium — licence violation | Medium | Named in §26.3; U-14 is a $20/month fix, not an architecture change. |
| Supabase free-tier limits hit mid-demo (500MB / 1GB) | Medium — demo fails live | Low | Monitoring trigger in §27; synthetic data is small; R2 fallback documented. |
| Supabase pause causes a slow first load during a demo | Low — several seconds of confusion | Medium | Wake the app before demoing; nightly cron keeps it warm. |
| Mock providers make verification look too easy | Medium — audience misjudges real-world friction | Medium | The pattern table (§9.3) is *designed* to demo failure paths; scripted demos should show a rejection and a re-upload, not only the happy path. |
| On-time-delivery metric lacks a real data source | Medium — a headline trust component may feel arbitrary | High | §11.2's buyer-confirmed work history; flagged for sign-off (ERD OI-1). |
| Asymmetric dispute visibility may be wrong | Medium — perceived unfairness | Medium | Per-event flags; reversible via policy change, not a rewrite. |
| Scope creep into order management / payments | High — the PRD explicitly excludes it | Medium | The on-time-delivery decision deliberately avoids needing an order system. |
| Two design systems double the frontend cost | Medium | Medium | Strict token discipline (P6) — one component set, two token files. No per-theme component forks. |

---

## Appendix A — Screen-to-route map

| Screen | Route | App | Theme | Mobile |
|---|---|---|---|---|
| V1 / V1b | `/login`, `/signup` | web | industry | ✓ (MV1) |
| V2 | `/onboarding/domain` | web | industry | ✓ (MV1b) |
| V3 | `/onboarding/profile` | web | industry | ✓ |
| V4 | `/onboarding/documents` | web | industry | **desktop-only** (§20.4) |
| V4b | `/onboarding/submitted` | web | industry | ✓ |
| V5 | `/verification` | web | industry | ✓ (MV2) |
| V6 | `/profile` | web | industry | ✓ (MV3/MV4) |
| V7 | `/portfolio` | web | industry | ✓ |
| V8 | `/documents` | web | industry | ✓ |
| V9 | `/messages` | web | industry | ✓ |
| V10 | `/settings` | web | industry | ✓ |
| B1 | `/signup` (buyer branch) | web | editorial | ✓ |
| B2 | `/discover` | web | editorial | ✓ (M1) |
| B3 / B3b | `/vendors/[slug]` | web | editorial | ✓ (M2) |
| B4 | `/bookmarked` | web | editorial | ✓ |
| B5 | `/working-with` | web | editorial | ✓ (M3) |
| B6 | `/messages` | web | editorial | ✓ (M4) |
| B7 | `/disputes` | web | editorial | ✓ (M5) |
| B8 | `/disputes/[id]` | web | editorial | ✓ |
| A0 / A0b | `/login`, `/login/verify` | admin | industry | **desktop-only** |
| A1 | `/dashboard` | admin | industry | **desktop-only** |
| A2 / A3 | `/queue`, `/queue/[slug]` | admin | industry | **desktop-only** |
| A4 / A5 | `/disputes`, `/disputes/[id]` | admin | industry | **desktop-only** |
| A6 | `/team` | admin | industry | **desktop-only** |
| A7 | `/audit-log` | admin | industry | **desktop-only** |
| A8 | `/reports` | admin | industry | **desktop-only** |
| A9 | `/settings` | admin | industry | **desktop-only** |

## Appendix B — PRD open questions resolved here

| PRD § | Question | Resolution |
|---|---|---|
| #1 | Email verification screen missing | Designed in §7.3 — gates verification submission, not onboarding progress. |
| #2 | Buyer auth options | §7.4 — buyers get the same options as vendors, including email+password. Deviates from B1 mockup; flagged to design. |
| #3 | Discovery ranking undefined | §10.2 — explicit weighted formula with verified-vendor floor and no paid placement. |
| #4 | "Recommend" flow undefined | §6.4 + §11.1 — requires a managed relationship; weighted by relationship age; capped at 25 points. UI still needs design. |
| #5 | On-time delivery data source | §11.2 — buyer-confirmed work history with a neutral baseline. **Needs product sign-off.** |
| #6 | Trust score breakdown inconsistency | §11.1 — one canonical model summing to 100, three presentation densities. |
| #7 | Buyer internal roles | §7.6 — same role enum, with owner/admin/viewer meaningful for buyers. |
| #8 | Dispute status label mismatch | §6.3 — one internal state machine, a pure mapping function to per-audience labels. |
| #9 | `/working-with` URL | Appendix A — retained as-is to match the mockup. |
| #10 | Dual-role companies | §5.2 — `account_type` is immutable and trigger-enforced; no dual-role path exists. |

---

## 30. Production upgrade path

Every shortcut taken for the demo, with its trigger, its cost, and its effort. **Nothing here is lost — it is deferred with a name.**

The ordering matters: **U-1, U-2 and U-11 are prerequisites for accepting any real vendor document.** The rest are scale-driven.

| ID | Upgrade | Trigger | Recurring cost | Effort |
|---|---|---|---|---|
| **U-1** | **Extract the admin console** to its own deployment and subdomain | Before real data | $0 (second Vercel project) | ~0.5 day — the route group already matches the app boundary |
| **U-2** | **Real KYC + penny-drop providers** behind the existing adapter | Before real vendors | ₹5–20 per check + provider minimums | ~1 week incl. sandbox testing |
| **U-11** | **Real antivirus scanning** (ClamAV service or an API scanner) | Before accepting real uploads | ~$5–20/mo or a small container | ~2 days |
| **U-10** | **Penetration test** + ZAP baseline in CI | Before public launch | ₹1–5 lakh per test | External, 2–3 weeks elapsed |
| **U-4** | **WORM audit retention** — S3 Object Lock, COMPLIANCE mode, 7 years | When compliance retention is contractual | ~$1–5/mo at demo volume | ~1 day |
| **U-9** | **Data residency guarantees** + DPDP workstream (consent, erasure, breach runbook, DPO) | Before real personal data | Legal review cost | 2–3 weeks with counsel |
| **U-7** | **Real email** (Resend/SES) + **SMS** (MSG91 + DLT registration) | When users must be reached off-platform | Email ~$0–20/mo; SMS ₹5,900 DLT + per-message | Email ~0.5 day; SMS ~1 week incl. DLT lead time |
| **U-3** | **Push realtime** (Supabase Realtime) replacing polling | > ~50 concurrent users, or when 5s feels slow | $0 on free tier | ~2 days at the query-hook layer |
| **U-6** | **Real job queue** (BullMQ + Redis, or Inngest/Trigger.dev free tiers) | When provider latency makes `after()` unreliable | $0–10/mo | ~3 days — work is already discrete idempotent functions |
| **U-5** | **Hardened storage** — CMK encryption, versioning, access logging | Before real documents | Small | ~1 day |
| **U-8** | **Observability** — tracing, metrics, real alerting | When users notice breakage before you do | $0–30/mo | ~1 week |
| **U-12** | **Durable rate limiting** (Redis / Upstash free tier) | On first sign of abuse | $0 free tier | ~0.5 day |
| **U-13** | **Load testing** (k6) | Before any launch with real traffic | free (self-hosted) | ~3 days |
| **U-14** | **Vercel Pro** | Any of the §26.3 commercial-use triggers, **or** when cron needs sub-daily runs, functions need longer durations, or the team needs seats | $20/mo per user | Immediate — a plan change |
| **U-15** | **Managed Postgres with backups + Multi-AZ** (Supabase Pro or RDS) | When data loss becomes unacceptable | $25/mo (Supabase Pro) upward | ~1 day migration |
| **U-16** | **The admin console** — A0–A9: staff auth realm + 2FA, queue with assignment, review detail, dispute mediation, team & roles, audit log UI, reports, platform settings. Replaces Demo Control | Before any real vendor is verified by a real team | $0 | **~20 ideal-days** — the largest single deferral |
| **U-17** | **Notification system** — in-app centre, email, preferences enforcement | When users must learn of state changes without visiting | $0–20/mo | ~3 days |

### 30.1 Cost at each stage

| Stage | Monthly cost | What it supports |
|---|---|---|
| **Demo (this document)** | **₹0 / $0** | A handful of users, synthetic data |
| **Pilot** — U-1, U-11, U-14, U-15 | ~$50–70 | Real users, real documents, a paid plan and real AV scanning |
| **Production** — + U-2, U-4, U-5, U-7, U-8, U-9, U-10 | ~$150–300 + per-check KYC fees + one-off pen test | Public launch under Indian compliance |

### 30.2 What deliberately does not change

The demo is not a throwaway. These are built correctly from the start, because retrofitting them is expensive and because a demo that models them wrongly teaches the wrong thing about the product:

- The **domain model and state machines** (§5, §6) — production-shaped from day one.
- The **buyer-privacy boundary** (§8.2) — all four layers, release-blocking test included.
- The **audit log's append-only guarantee** (§16.1). *(v3.0: hash chaining, the search UI and export are deferred with the admin console — the append-only trigger and the writer remain.)*
- **Server-side RBAC and tenant isolation** (§7.6, §7.7).
- The **provider interfaces** (§9.3) — the mock and the real implementation are interchangeable by construction.
- **Accessibility** (§19.4) — retrofitting WCAG compliance costs multiples of building it in.
- The **dual theme system** (§19.3).

The cost reduction is confined to *infrastructure and third-party services*. The architecture is unchanged.
