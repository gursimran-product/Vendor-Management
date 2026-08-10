# TrustBridge — Implementation Plan

**Status:** v3.0 — **demo build, vendor + buyer scope**
**Date:** 2026-08-10
**Inputs:** `Docs/PRD.md` (what & why) · `Docs/ARCHITECTURE.md` (how it's designed) · `Docs/ERD.md` (what must be true) · `Docs/Apparel Vendor Platform UI Mockups/` (46 screens)

> ### What changed in v3.0
>
> **The admin console and the notification system are not built.** The build is the vendor and buyer flows. The platform-team decisions those flows react to — reject a document with a reason, approve a vendor, decide a dispute — move to a single hidden **Demo Control** page (`T-2.5`).
>
> | | v2.0 | v3.0 |
> |---|---|---|
> | Screens built | 50 | **39** |
> | Tasks | 75 | **59** |
> | Ideal-days | 91.5 | **71.0** |
> | Phases | 0–6 | 0–6 (2, 4, 5 and 6 re-scoped) |
>
> **Tasks removed:** T-0.6 (admin auth realm + TOTP), T-0.15 (email sink + viewer), T-1.2 (email verification screen), T-2.5–2.7 and T-2.9–2.11 (admin sign-in, shell, queue, dashboard, team, audit UI), T-4.5 (notification system), T-5.5 (admin dispute queue), T-6.1 (reports), T-6.2 (platform settings).
> **Tasks added:** T-2.5 (Demo Control), T-6.1 (deferral-integrity sweep).
> **Task IDs are not renumbered** where a task survives — a removed ID stays removed, so a branch or commit referencing `T-2.8` still resolves to the same intent. Removed IDs are listed with their upgrade ID in §14.4.
>
> Every removal has an upgrade ID in `ARCHITECTURE.md §30` — **U-16** (admin console, ~20 ideal-days) and **U-17** (notifications, ~3 ideal-days). Nothing is cancelled; it is deferred with a name.

---

## Table of contents

1. [How to use this plan](#1-how-to-use-this-plan)
2. [Prerequisites & account setup](#2-prerequisites--account-setup)
3. [Working conventions](#3-working-conventions)
4. [Phase 0 — Foundation](#4-phase-0--foundation)
5. [Phase 1 — Vendor core](#5-phase-1--vendor-core)
6. [Phase 2 — Verification engine & Demo Control](#6-phase-2--verification-engine--demo-control)
7. [Phase 3 — Buyer flow](#7-phase-3--buyer-flow)
8. [Phase 4 — Messaging](#8-phase-4--messaging)
9. [Phase 5 — Disputes](#9-phase-5--disputes)
10. [Phase 6 — Polish & release](#10-phase-6--polish--release)
11. [Seed data specification](#11-seed-data-specification)
12. [Test implementation plan](#12-test-implementation-plan)
13. [Deployment runbook](#13-deployment-runbook)
14. [Coverage matrices](#14-coverage-matrices)
15. [Sequencing risks & contingencies](#15-sequencing-risks--contingencies)
16. [End-to-end review of this plan](#16-end-to-end-review-of-this-plan)

---

## 1. How to use this plan

This is the **build order**. PRD says what to build, ARCHITECTURE says how it is designed, ERD says what must be true for it to be accepted. This document says *in what order to do the work, and what "done" means for each piece*.

### 1.1 Task format

```
T-<phase>.<n> · Title
Depends: <task IDs>   Covers: <requirement IDs from ERD.md>
Build:  what to create
Files:  where it lives
DoD:    the checks that close the task
```

**Every task names the ERD requirements it satisfies.** §14.1 inverts that mapping so any requirement can be traced to the task that delivers it — a requirement with no task is a hole, and §16 verifies there are none.

### 1.2 Task states

`todo` → `in progress` → `in review` → `done`. A task is **not** done until its DoD passes, including the tests named in it. Partial credit is how demos end up with screens that look right and behave wrong.

### 1.3 Estimates

Task estimates are in **ideal engineering days** — focused work, no meetings, no context switching. They sum to **71.0 ideal-days** across all seven phases (down from 91.5 in v2.0 — a 22% reduction).

| Phase | v2.0 | v3.0 | **Current** | What moved |
|---|---:|---:|---:|---|
| 0 — Foundation | 17.5 | 14.25 | **14.25** | No admin auth realm, no TOTP, no email sink; one router instead of two |
| 1 — Vendor core | 20.5 | 19.5 | **20.5** | No email-verification screen; **+1.0 absorbing the per-screen sweeps** (§3.1) |
| 2 — Verification & Demo Control | 14.5 | 7.5 | **4.75** | Six admin screens → one Demo Control page; then **cut to demo-minimum** (§2.0) |
| 3 — Buyer flow | 12 | 12 | **12.5** | No scope reduction — half the demo; **+0.5 absorbing sweeps** |
| 4 — Messaging | 7 | 5.5 | **5.5** | Notification system removed; unread badges absorb 0.5d |
| 5 — Disputes | 9.5 | 7.5 | **7.75** | A4/A5 → a decision form on Demo Control; **+0.25 absorbing sweeps** |
| 6 — Polish & release | 10.5 | 7.5 | **5.75** | No reports/settings; **per-screen sweeps moved into §3.1**, leaving one consistency pass; +0.5d deferral-integrity sweep |
| **Total** | **91.5** | **73.75** | **71.0** | |

**Two of these columns move days; only one removes work.** The sweep fold (Phases 1/3/5/6) is a *relocation* — net zero schedule, large token saving, because a screen closed while its files are open costs a fraction of the same screen re-opened cold at peak context. The Phase 2 cut (−2.75d) is the only genuine scope reduction, and §2.0 records exactly what it gave up.

Calendar translation at ~65% efficiency (the realistic figure for a build with design decisions still open):

| Team | v2.0 | Current |
|---|---|---|
| 1 engineer | 24–28 weeks | **19–22 weeks** |
| 2 engineers | 13–16 weeks | **10–12 weeks** |
| 3 engineers | 9–11 weeks | **7–9 weeks** |

> **Two corrections to ARCHITECTURE.md §28, both flagged not yet applied** (§16.2 records them):
> 1. §28 states "12–16 weeks for 1–2 engineers". Task-level estimation shows that holds for **two** engineers, not one — a solo build is roughly double.
> 2. ~~§28's v3.0 roll-up reads **71.5** ideal-days against a task-level **73.75**.~~ **Closed.** After the Phase 2 demo-minimum cut and the sweep fold, task-level estimation reaches **71.0** — within half a day of §28's 71.5. The two documents now agree; no amendment needed on this point.

Phases 1 and 3 parallelise across two streams once Phase 0 lands; Phase 0 itself is largely serial. **v3.0 note:** removing the admin console removes the second parallel stream that used to exist in Phase 2, making Phases 1→2→3 more serial than before. A two-engineer team should expect Phase 2 to be a partial bottleneck.

### 1.4 The three rules that override convenience

1. **`NFR-COMP-005` — synthetic data only.** Every seed record traceable to the seed script; demo banner always visible. This licenses every deferral in the demo build.
2. **The buyer-privacy boundary ships intact.** Four layers, release-blocking test (T-3.5). No task may weaken it for expedience. **Unchanged by the v3.0 reduction.**
3. **No auto-approve.** The verification state machine has no `new_submission → approved` edge (T-2.1). A human decision is always recorded — in v3.0 from Demo Control (T-2.5), attributed to `demo_control`, never `system`. **Auto-advance may settle checks; it may never approve a case** (`FR-DEMO-005`).

**A fourth rule, new in v3.0:** *a deferral must be visible in the code, not just in a document.* Demo Control is excluded from production builds by a build-time flag; the `notifications` table is asserted empty; every deferred requirement names its upgrade ID. T-6.1 exists to check exactly this. The failure mode being guarded against is a demo that quietly becomes production because nobody could tell what was missing.

---

## 2. Prerequisites & account setup

Complete before T-0.1. All free.

| # | Step | Detail | Output |
|---|---|---|---|
| P-1 | **GitHub repo** | Private repo, `main` protected, PRs required | Repo URL |
| P-2 | **Supabase project** | Free tier. **Region: Mumbai (`ap-south-1`)**. Note the project ref | `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `DATABASE_URL` |
| P-3 | **Vercel project** | Hobby, linked to the GitHub repo. Framework preset: Next.js | Project + preview URLs |
| P-4 | **Google OAuth client** | Google Cloud Console → OAuth 2.0 Client (Web). Redirect URIs for `localhost:3000`, the preview wildcard, and production | `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` |
| P-5 | **Local tooling** | Node 22 LTS, pnpm 9+, Docker Desktop (for `supabase start`), Supabase CLI | Verified `node -v`, `pnpm -v`, `supabase -v` |
| P-6 | **Secrets generated** | `openssl rand -base64 32` for each | `AUTH_SECRET`, `CRON_SECRET`, `FIELD_ENCRYPTION_KEY`, `DEMO_CONTROL_SECRET` |

### 2.1 Environment variables (complete set)

Validated at boot by a Zod schema; **the process refuses to start if any is missing or malformed** (`NFR-DATA-005`).

| Variable | Scope | Purpose |
|---|---|---|
| `DATABASE_URL` | server | Postgres connection (pooled) |
| `DIRECT_URL` | server | Direct connection for migrations |
| `SUPABASE_URL` | server | Storage API |
| `SUPABASE_SERVICE_ROLE_KEY` | server | Storage signing (never exposed to client) |
| `AUTH_SECRET` | server | Marketplace session signing |
| `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` | server | Google OAuth |
| `CRON_SECRET` | server | Bearer token guarding `/api/cron/nightly` |
| `DEMO_CONTROL_SECRET` | server | Gates `/demo-control` (`FR-DEMO-002`). **Boot fails if unset while the demo flag is on**, so the page can never serve unguarded |
| `NEXT_PUBLIC_DEMO_CONTROL` | build | `1` in local/preview/demo, **absent in production** — the build-time flag that strips the route and its router |
| `FIELD_ENCRYPTION_KEY` | server | AES-256-GCM key for bank account numbers |
| `MOCK_PROVIDER_DELAY_MS` | server | Verification mock latency (default `1200`) |
| `NEXT_PUBLIC_APP_ENV` | client | `local` \| `preview` \| `demo` — drives the synthetic-data banner |
| `NEXT_PUBLIC_APP_URL` | client | Absolute URL for share links |
| `SENTRY_DSN` | server | Optional |

*(Removed in v3.0: `ADMIN_AUTH_SECRET` — no admin realm, returns at U-16. `RESEND_API_KEY` — no email channel, returns at U-17.)*

---

## 3. Working conventions

| Area | Convention |
|---|---|
| **Branches** | `t/<task-id>-<slug>`, e.g. `t/1.4-onboarding-documents` |
| **Commits** | Conventional Commits; body references the task and requirement IDs |
| **PRs** | One task per PR where practical. PR description lists requirement IDs and how DoD was verified |
| **Migrations** | Expand/contract only (ARCHITECTURE.md §5.4). Never a destructive change in the same migration as a code change that needs it |
| **Domain logic** | Anything that is a rule rather than a rendering lives in `src/core` with unit tests. No business logic in components or route handlers |
| **Authorization** | Declared via `.meta({ policy })` on every procedure. CI lint fails a procedure without one (`NFR-SEC-004`) |
| **Status values** | Only from ERD.md §2. Adding a value means updating §2 first |
| **Copy** | Verbatim from mockups where the mockups specify it. Message catalogue from day one (`NFR-DATA-008`) — no hardcoded user-facing strings |
| **Definition of Done** | The 9-point list in ERD.md §11.1 applies to every task, in addition to task-specific DoD |

### 3.1 Universal Definition of Done (applies to every UI task)

**Close each screen completely, while its files are open.** Items 1, 4 and 5 used to be deferred to end-of-build sweeps (T-6.3, T-6.4). They are not — a sweep re-opens every route cold, which costs far more than checking a screen you already have in front of you, and it defers discovery of layout and a11y problems until the point in the schedule where they are most expensive to fix.

1. All six screen states implemented: loading, empty, error, offline, partial-permission, stale-data (`FR-XC-001`) — **screenshot-tested in the same PR as the screen**.
2. Server-side authorization enforced and covered by a negative test per denied role.
3. Validation matches the relevant `ERD-*.md` §5 table exactly — field rules, constraints, and error copy.
4. Renders correctly at **390px, 768px, 1440px** — **verified now, not in Phase 6**.
5. **axe clean (zero critical) on this route in both themes it can render in; keyboard path walked** — in this PR.
6. Copy matches the mockup verbatim where specified.
7. Any state transition writes an audit entry.
8. Unit tests for new `src/core` logic; integration test for new procedures.
9. No hardcoded user-facing strings.

**What Phase 6 still owns:** cross-screen *consistency* — empty-state voice, status-chip tone, nav-badge behaviour, focus-ring treatment. Those are properties of the set, not of any one screen, and one pass with one pair of eyes genuinely beats seven independent judgements. See T-6.3.

---

## 4. Phase 0 — Foundation

**Goal:** a deployable, themed, authenticated shell with the audit log, storage, and RBAC already correct.
**Estimate:** 14.25 ideal-days · **Exit:** a themed page renders in both design systems; a vendor and a buyer can sign up and sign in; migrations and deploys are automated.

> **Why so much in Phase 0:** the audit log, storage policies, RBAC and theme tokens are load-bearing for every later task. Retrofitting any of them is multiples more expensive than building them first.

**T-0.1 · Repo, Next.js 15, TypeScript strict** — `0.5d`
Depends: P-1, P-5 · Covers: infrastructure
Build: `pnpm create next-app` (App Router, TS, no src-dir default → use `src/`). `tsconfig`: `strict`, `noUncheckedIndexedAccess`, `noImplicitOverride`. ESLint with boundary rules (§3): `src/core` may not import Next/Drizzle; `src/app` may not import `src/db`.
Files: `package.json`, `tsconfig.json`, `eslint.config.mjs`, `src/`
DoD: `pnpm build` passes; a deliberate boundary violation fails lint.

**T-0.2 · Tailwind v4, dual theme tokens, self-hosted fonts** — `1d`
Depends: T-0.1 · Covers: `NFR-RESP-006`, `NFR-A11Y-004`, `NFR-DATA-008`, ARCHITECTURE.md §19.3
Build: Tailwind v4 with CSS-first `@theme`. Two token files defining the complete Industry and editorial palettes per ARCHITECTURE.md §19.3. `data-theme` set once per route-group layout. Self-host Barlow, Barlow Condensed, Playfair Display, Work Sans via `next/font/local`. Contrast check script over both token sets.
Files: `src/ui/themes/{industry,editorial}.css`, `src/app/globals.css`, `src/ui/fonts.ts`
DoD: a test page renders identical markup under both themes with correct fonts and colours; contrast script passes; **no component reads the theme value**.

**T-0.3 · Supabase wiring, env validation** — `0.5d`
Depends: P-2, T-0.1 · Covers: `NFR-DATA-005`, `NFR-COMP-001` (Mumbai region), `NFR-SEC-009` (secrets store)
Build: `supabase/config.toml`; `supabase start` for local. Zod env schema; boot fails loudly on missing/malformed values. Typed `env` export.
Files: `supabase/config.toml`, `src/env.ts`
DoD: removing any required var fails startup with a message naming it.

**T-0.4 · Drizzle setup + schema migration 1 (identity)** — `1d`
Depends: T-0.3 · Covers: `FR-AUTH-004`, `FR-AUTH-044`, `NFR-SEC-005`, `NFR-AVAIL-006`, ERD §2.4–2.6
Build: Drizzle + drizzle-kit. Tables: `companies`, `users`, `staff_users`, `company_categories`. All enums from ERD.md §2. **`account_type` immutability trigger** (`BEFORE UPDATE … RAISE`). RLS enabled on tenant tables with `app.company_id` session var.
Files: `src/db/schema/*.ts`, `supabase/migrations/0001_identity.sql`
DoD: migration applies clean; a raw SQL `UPDATE` of `account_type` under the app role raises; RLS blocks cross-tenant reads (integration test).

**T-0.5 · Auth.js v5 — marketplace realm** — `1.5d`
Depends: T-0.4 · Covers: `FR-AUTH-008`, `FR-XC-007`, `NFR-SEC-003`, `NFR-SEC-006`
Build: Auth.js v5 with Google OAuth + credentials (argon2id, breach-list check via k-anonymity). Role fork carried through OAuth `state`. Cookie `tb.session`, `__Host-` prefix, `SameSite=Lax`, 30-day rolling. `session_version` column + revocation check.
Files: `src/auth/marketplace.ts`, `src/app/(auth)/*`
DoD: sign-up/sign-in work for both providers; tampering with `state` restarts at role selection; password change invalidates other sessions; sign-in responses for existing vs. non-existent emails are indistinguishable in body and timing.

> **T-0.6 · Auth.js — admin realm + TOTP — REMOVED in v3.0** (`FR-SCOPE-017`, returns at **U-16**, ~1.5d)
> No staff auth realm, no TOTP, no `staff_users` rows. Demo Control's shared-secret gate (T-2.5) is an operator gate, not an identity, and costs a fraction of this. `ADMIN_AUTH_SECRET` is removed from the environment. **The rule this task protected — a marketplace session can never authorise a platform-team action — is still enforced and still tested**, now by T-2.5's isolation assertions.

**T-0.7 · tRPC scaffolding, error codes, middleware** — `1d`
Depends: T-0.5 · Covers: ERD §6.1, §6.2, `NFR-SEC-004`
Build: Marketplace root router, plus the Demo Control router mounted **only when `NEXT_PUBLIC_DEMO_CONTROL` is set** (T-2.5 fills it). Context resolves `AuthContext`. Middleware: auth → policy → rate limit → idempotency. Typed error map from ERD §6.1. Keyset pagination helper. **CI lint rule: a procedure without `.meta({ policy })` fails the build** — including Demo Control procedures, which declare the `demoControl` policy.
Files: `src/server/trpc.ts`, `src/server/middleware/*`, `src/app/api/trpc/[trpc]/route.ts`
DoD: a policy-less procedure fails lint; each error code maps to its documented HTTP status; **a production build mounts no Demo Control procedure** (router-inspection test).

**T-0.8 · RBAC policy engine** — `0.75d`
Depends: T-0.7 · Covers: `FR-AUTH-040`, `FR-AUTH-041`, `FR-AUTH-044`
Build: `can(actor, action, resource)` in `src/auth/policy.ts`, driven by the **two** marketplace permission matrices in ERD §3 (vendor, buyer). Last-owner protection with `SELECT … FOR UPDATE` (`FR-AUTH-014`).
Files: `src/auth/policy.ts`, `src/auth/matrices.ts`
DoD: a table-driven test asserts **every cell** of both matrices; concurrent last-owner demotion test passes.
> *v3.0:* the staff matrix (`FR-AUTH-042`) and staff self-protection (`FR-AUTH-043`) are deferred to U-16. Keep `matrices.ts` shaped to take a third matrix — the policy engine's signature does not change when it returns.

**T-0.9 · UI primitives (both themes)** — `2d`
Depends: T-0.2 · Covers: `NFR-A11Y-001`, `NFR-A11Y-005`, `FR-XC-001`
Build: Radix-based, token-driven: `Button`, `Field`, `Input`, `Select`, `Textarea`, `Checkbox`, `Toggle`, `Tabs`, `Badge`/`StatusChip`, `Table`, `Modal`/`Sheet`, `FileDrop`, `ProgressBar`, `Avatar`, `EmptyState`, `Skeleton`, `Banner`, `Tooltip`. `statusTone()` map from ERD §2.7. Modal renders as full-screen sheet below `sm`.
Files: `src/ui/*`
DoD: every primitive renders correctly under both themes (snapshot test); axe clean; keyboard-operable; `statusTone` covers every status value in §2.4.

**T-0.10 · App shells & responsive navigation** — `1.25d`
Depends: T-0.9 · Covers: `NFR-RESP-001`, `NFR-RESP-002`, `NFR-RESP-004`, `NFR-RESP-007`
Build: Vendor sidebar (216px → bottom tab bar below `md`) and buyer top nav (→ app bar + drawer). **Badge counts: unread messages and re-upload-needed only** — there is no notification badge in v3.0 (`FR-SCOPE-018`). Safe-area insets.
Files: `src/app/(vendor)/layout.tsx`, `src/app/(buyer)/layout.tsx`, `src/ui/nav/*`
DoD: both shells at 390/768/1440; no horizontal scroll at ≥320px; badge counts match their source queries.
> *v3.0:* the admin shell (`FR-ADM-002`, `FR-ADM-007`) is deferred to U-16. Demo Control gets no shell — it renders standalone.

**T-0.11 · Audit log — table, trigger, writer** — `1.25d`
Depends: T-0.4 · Covers: `FR-AUDIT-001`, `FR-AUDIT-002`, `FR-AUDIT-007`, `NFR-COMP-003`
Build: `audit_entries`, including `prev_hash`/`row_hash` **columns created nullable and left unpopulated** so U-4 backfills rather than migrates. Grants: `INSERT`+`SELECT` only. `BEFORE UPDATE OR DELETE` trigger raising unconditionally. `writeAudit()` composing `summary` from a template registry. `actor_type` includes `demo_control` (ERD §2.6). PII scrubber on metadata.
Files: `src/db/schema/audit.ts`, `supabase/migrations/0002_audit.sql`, `src/core/audit/*`
DoD: UPDATE fails on privileges **and** on the trigger; DELETE fails by both; scrubber test over a seeded corpus finds no prohibited fields; **no write path emits `actor_type='system'` for an operator action**.
> *v3.0:* hash chaining and the nightly verifier (`FR-AUDIT-003`) are deferred to U-4. **Do not skip the trigger or the grants to save time with them** — those are what make the log trustworthy at all, and ERD §11.2 gates them.

**T-0.12 · Storage buckets, RLS, upload service** — `1.5d`
Depends: T-0.3, T-0.8 · Covers: `FR-DOC-001`, `NFR-PRIV-003`, `NFR-PRIV-004`, `NFR-SEC-007`
Build: Buckets `documents`, `portfolio`, `evidence` — all private. **RLS policies on `storage.objects`** denying buyer-scoped access to `documents`. `uploads.intent`/`uploads.complete`; signed-URL service taking `AuthContext` and refusing to sign `documents` for `account_type='buyer'` (throws + security-event log). TTLs: 120s documents, 1h portfolio.
Files: `src/integrations/storage/*`, `supabase/migrations/0003_storage_policies.sql`
DoD: **buyer context cannot obtain a `documents` signed URL — at the signing layer and at the storage-policy layer, tested independently.** Expired URL is rejected at TTL+1s.

**T-0.13 · Rate limiting + idempotency** — `0.5d`
Depends: T-0.7 · Covers: `NFR-SEC-012`, `FR-XC-004`, ERD §6.3
Build: `rate_limit_counters` (sliding window) and `idempotency_keys` (24h). Middleware returns `429` with `Retry-After`.
Files: `src/server/middleware/{rateLimit,idempotency}.ts`
DoD: every limit in ERD §6.3 enforced and tested; duplicate idempotency key returns the original result without a second effect.

**T-0.14 · Platform settings + category document rules (seeded)** — `0.5d`
Depends: T-0.4 · Covers: `FR-SET-003`, `FR-SET-004` (seeded, not editable), `FR-VER-001`, `P5`
Build: `platform_settings` singleton with ERD defaults; `category_document_rules` seeded for all 16 categories. **Every consumer reads through the typed accessor — no literal SLA, window, or document list anywhere in the codebase.**
Files: `src/db/schema/settings.ts`, `supabase/migrations/0004_settings.sql`
DoD: settings readable through a typed accessor; rules cover all 16 categories; a rule referencing an unknown doc type is rejected at seed time; **changing a seeded value changes the rendered behaviour with no code edit** (`FR-SET-003` AC-D2).
> *v3.0:* A9 edits these (T-6.2, deferred to U-16). Because the read path is complete, U-16 adds a form rather than refactoring consumers — the reason this task stays in Phase 0 despite its screen being cut.

> **T-0.15 · Email sink + `sent_emails` + viewer — REMOVED in v3.0** (`FR-SCOPE-018`, returns at **U-17**, ~1d)
> The demo has no email channel at all — not even a sink. Two knock-on changes, both handled in Phase 1: sign-up marks the address verified immediately (T-1.1), and team invites reveal a copyable link instead of sending one (T-1.5).

**T-0.16 · Demo banner, seed skeleton, CI, deploy** — `1d`
Depends: T-0.1, T-0.10 · Covers: `NFR-COMP-005`, `NFR-AVAIL-005`, `NFR-SEC-001`, `NFR-SEC-002`, `NFR-SEC-010`, `NFR-OBS-002`, `NFR-OBS-001` (**deferred in demo** — `request_id` log correlation replaces tracing, ARCHITECTURE §22.2)
Build: Persistent "Demo environment — synthetic data only" banner driven by `NEXT_PUBLIC_APP_ENV`. `pnpm seed` skeleton. GitHub Actions CI (typecheck → lint → unit → build). Vercel project with preview deploys. `vercel.json` with the nightly cron declaration.
Files: `.github/workflows/ci.yml`, `vercel.json`, `src/db/seed/index.ts`, `src/ui/DemoBanner.tsx`
DoD: banner visible on every page in `preview`/`demo`; PR produces a preview URL; CI green.

---

## 5. Phase 1 — Vendor core

**Goal:** a vendor can sign up, complete onboarding, upload documents, submit, and manage their profile.
**Estimate:** 20.5 ideal-days *(19.5 + 1.0 absorbed from the old T-6.3/T-6.4 sweeps — 16 screens close fully as they are built, per §3.1)* · **Exit:** vendor completes onboarding and submits; documents store and version; status page polls live; **every screen in this phase is state-complete, responsive-verified and axe-clean at merge**.
**Screens:** V1, V1b, V2, V3, V4, V4b, V5, V6, V7, V8, V10, MV1, MV1b, MV2, MV3, MV4. *(The email-verification screen is deferred with the email channel — U-17.)*

**T-1.1 · V1 / V1b — sign in & create account** — `1.5d`
Depends: T-0.5, T-0.9 · Covers: `FR-AUTH-001`, `FR-AUTH-002`, `FR-AUTH-005`, `NFR-SEC-006`, `EC-024`, ERD §5.2
Build: Split layout with marketing rail. **Role toggle topmost in DOM order.** Sign in / Create account segmented control. Google SSO. Vendor signup: full name, work email-or-phone, password — no company fields. Account-type collision message post-identity-verification only.
**Also in this task (v3.0):** sign-up sets `email_verified_at` in the same transaction (`FR-AUTH-006` AC-D1) and **no screen claims an email was sent**. The gate stays in the code path — `submitForVerification` still calls it — so U-17 re-arms it without touching call sites.
DoD: role selector precedes SSO in DOM; collision blocked with the exact ERD copy; anonymous submissions cannot enumerate emails; **clearing `email_verified_at` via a fixture still blocks submission** (`FR-AUTH-006` AC-D2), proving the gate is live rather than deleted.

> **T-1.2 · Email verification flow — REMOVED in v3.0** (`FR-SCOPE-018`, returns at **U-17**, ~1d)
> Closes **OI-8**, which was the last blocker on Phase 1. The `/verify-email` screen and the resend flow return with the email channel.

**T-1.3 · Onboarding shell — progress, autosave, resume** — `1d`
Depends: T-1.1 · Covers: `FR-ONB-001`, `FR-ONB-002`, `EC-001`
Build: 3-step progress bar, "Save & exit". Autosave on blur to a draft. Resume at furthest incomplete step. Direct navigation to an out-of-order step redirects.
> *v3.0:* the 24h/72h abandonment reminder emails are deferred to U-17. Autosave and resume — the parts that stop a vendor losing work — are unaffected and are what `EC-001` actually turns on.
DoD: value entered then browser closed persists; resume lands past completed steps; a partially complete draft survives sign-out and sign-in.

**T-1.4 · V2 — business domain** — `1d`
Depends: T-1.3 · Covers: `FR-ONB-003`, ERD §5.3, §2.1
Build: 16-category multi-select grid with descriptor subtitles; City; State (ISO 3166-2:IN). ≥1 category required.
DoD: all 16 categories with correct subtitles; zero selected blocks with the exact copy; selections create `company_categories` rows.

**T-1.5 · V3 — company profile & team invites** — `1.5d`
Depends: T-1.4, T-0.8 · Covers: `FR-ONB-004`, `FR-AUTH-013`, `FR-AUTH-014`, `FR-VPROF-011` (slug generation & immutability), `EC-029`, ERD §5.3
Build: Company details, inline team table with invite-by-email + role dropdown + role legend, optional socials. Company created with `account_type='vendor'`. Invites: single-use hashed token, 72h, resend rotates. **v3.0 delivery:** with no email channel, creating an invite reveals the link inline with a **Copy link** action and the copy "No email is sent in the demo — share this link directly" (`FR-AUTH-013` AC-D1/D2). Token generation, expiry, rotation and single-use are all real.
DoD: owner row has no Edit action; invite to an email in another company returns `USER_ALREADY_IN_COMPANY`; resend invalidates the prior token; **the revealed link is single-use and expires at 72h** — the delivery mechanism changed, the token rules did not.

**T-1.6 · Upload pipeline** — `2d`
Depends: T-0.12 · Covers: `FR-DOC-001`, `FR-DOC-002`, `FR-DOC-003`, `FR-DOC-004`, `FR-DOC-010`, `NFR-SEC-007`, `FR-SCOPE-012`, `EC-003`, `EC-004`, `EC-005`, `EC-039`
Build: Presigned intent → direct PUT → complete. Magic-byte MIME sniffing; size caps (10MB/25MB); encrypted-PDF rejection; zero-byte rejection. HEIC→JPEG; EXIF orientation applied then **all EXIF stripped**; derivatives (3 widths AVIF+WebP, PDF first-page preview). **Stub AV scanner behind the real interface** with the full `scan_status` gate. SHA-256 duplicate advisory. Multipart above 8MB.
DoD: `.pdf` with `MZ` header rejected and object deleted; GPS EXIF absent from stored file and every derivative; a `pending` scan is not retrievable by anyone including staff; injected `infected` result is never served.

**T-1.7 · V4 — documents & financials + desktop-only interstitial** — `2d`
Depends: T-1.5, T-1.6, T-0.14 · Covers: `FR-ONB-005`, `FR-ONB-007`, `FR-VER-001`, `NFR-DATA-003` (bank field encryption), ERD §5.4, `NFR-RESP-008`
Build: Statutory grid resolved from category rules; bank block (holder, IFSC with bank/branch echo, account number + confirm field, masked display, cancelled cheque); optional financials. Certification expiry date required where applicable. **Below 768px: interstitial with saved progress and a "Continue anyway" single-column fallback, server-rendered with a CSS fallback.**
> *v3.0:* the interstitial's "we've emailed you a link to continue on a computer" is replaced by "your progress is saved — open TrustBridge on a computer to finish" plus a copyable URL. **The copy must not promise an email that will not arrive.** This is now the only desktop-only surface a real user meets, so it is where `NFR-RESP-008` is proven.
DoD: exporter sees IEC required; design-studio-only sees no factory licence; account number renders masked; interstitial renders at 390px **with JS disabled**; no interstitial or onboarding copy references an email.

**T-1.8 · Submit for verification + V4b** — `1d`
Depends: T-1.7, T-1.1 · Covers: `FR-ONB-006`, `FR-VER-002`, `FR-VER-003`, `EC-006`
Build: Transactional submission — create case (`new_submission`), snapshot `required_check_count`, create one check row per requirement, compute `sla_due_at` on the IST business calendar. Unique partial index preventing a second open case. V4b confirmation listing automated vs. manual checks. **v3.0:** V4b's "we'll email you as each clears" becomes "this page updates live — check back any time", matching V5's actual behaviour.
DoD: double-click yields exactly one case; failed transaction leaves no case, checks, or scheduled work; Friday-17:00 submission with an 8h SLA lands on the next business day.

**T-1.9 · V5 / MV2 — verification status** — `1.5d`
Depends: T-1.8, T-0.9 · Covers: `FR-VER-009`, `FR-VER-010`, `FR-SCOPE-015`, ARCHITECTURE §12.1
Build: "N of M checks complete" + progress bar; live-update banner; per-check rows with source detail and status chips; re-upload action with verbatim reason; footer CTA. **5s focus-gated polling, suspended when hidden.** Sidebar badge = count of `awaiting_reupload` + `failed`.
DoD: status change reflects within 5s without refresh; **no polling requests while the tab is hidden**; skipped checks excluded from the denominator.

**T-1.10 · V6 / MV3 / MV4 — trust profile & sharing** — `2d`
Depends: T-1.9 · Covers: `FR-VPROF-001`, `FR-VPROF-002`, `FR-VPROF-003`, `FR-VPROF-009`, `NFR-PRIV-005`, `FR-TRUST-001` (display), ERD §5.5
Build: Header card with verification badge, Preview-as-buyer, Share profile. About, capabilities (with per-category MOQ/capacity units), portfolio grid, work history. Sidebar: trust score breakdown, verified-documents checklist, **sharing toggles — Contact info, Financial summary, and Bank details as a fixed "Never shared" row with no control**. Non-dismissible pre-verification banner. Mobile MV3/MV4 layouts.
DoD: **no API procedure exists that could set a bank-visibility flag** (router inspection); financial summary off ⇒ field absent from payload, not null; merchandiser can edit content but not visibility.

**T-1.11 · V7 — portfolio & catalogue** — `1.5d`
Depends: T-1.6, T-1.10 · Covers: `FR-VPROF-004`, `FR-VPROF-005`, `FR-VPROF-006`, `FR-VPROF-007`, `FR-VPROF-008`, ERD §5.5
Build: Photo grid with drag-drop, reorder, keyboard-accessible fallback. Catalogue PDFs ≤25MB with Replace. Work-history table with inline add/remove. External links (https only, `rel="noopener noreferrer nofollow"`). Publication gated on approval.
DoD: `javascript:` and `http://` URLs rejected; reorder persists to the buyer view; unapproved vendor's portfolio exposed on no buyer surface.

**T-1.12 · V8 — documents list & versioning** — `1d`
Depends: T-1.6 · Covers: `FR-DOC-005`, `FR-DOC-006`, `FR-DOC-007`, `FR-DOC-008`, `NFR-DATA-001`, `EC-031`
Build: Full effective document set with status chips, View (120s signed URL, sandboxed viewer, audit-logged), Replace. **Replace creates a new row with `superseded_by` — never overwrite or delete.** Replacing a verified doc returns the check to `in_review` while `published_at` stays set.
DoD: three replacements yield four rows in an unbroken chain; **no hard-delete procedure exists**; approved vendor replacing GST stays published.

**T-1.13 · V10 — settings & deactivation** — `1.5d`
Depends: T-1.5 · Covers: `FR-SET-001`, `FR-SET-002`, `FR-NOTIF-008`, `FR-AUTH-007` (demo: collect, do not verify), `NFR-DATA-004`, `EC-038`
Build: Account, Login & security (SSO disconnect blocked without a password), Team access, Notifications, Danger zone (owner-only deactivate, dispute-gated).
> *v3.0 notifications section:* the four toggles render, persist to `notification_preferences` and read back, but **enforce nothing** (`FR-NOTIF-008`). The **SMS toggle is disabled with "Coming soon"**, and the section carries "Notifications are turned off in this demo — every update appears in the app." A control that silently does nothing is worse than an absent one; say what it does.
DoD: SSO-only user cannot disconnect; deactivation delists within 60s and preserves relationships; non-owner sees no deactivate control and gets `FORBIDDEN`; toggle state survives reload; **the demo explanation and the disabled SMS state are both present**.

**T-1.14 · MV1 / MV1b + mobile pass** — `1d`
Depends: T-1.1, T-1.4 · Covers: `NFR-RESP-009`, `NFR-RESP-002`
Build: Mobile sign-in and business-domain layouts; camera capture for uploads; 16px input font; `dvh`/`visualViewport` composer handling.
DoD: verified on iPhone-14 and common-Android viewports; no iOS auto-zoom.

**T-1.15 · Share links** — `1d`
Depends: T-1.10 · Covers: `FR-VPROF-012`, `EC-025`
Build: Per-recipient revocable expiring tokens; unauthenticated `/p/<token>` view honouring visibility rules and the privacy boundary; access log driving "Shared with N buyers this month".
DoD: revoked token returns `NOT_FOUND` immediately; share view payload obeys `NFR-PRIV-001` exactly as a buyer view.

---

## 6. Phase 2 — Verification engine & Demo Control

**Goal:** end-to-end verification that publishes a vendor, fully audited.
**Estimate:** 4.75 ideal-days *(v2.0: 14.5 → v3.0: 7.5 → **demo-minimum: 4.75**)* · **Exit:** a vendor is approved from Demo Control and becomes discoverable; every action audited and attributed; **no path reaches `approved` without an operator**.
**Screens:** Demo Control.

> **This phase carries the demo's most persuasive moment** and it is not the approval — it is the **rejection**. A document rejected with a reason the vendor then reads verbatim and answers with a re-upload is what separates a verification platform from a directory. That loop (T-2.5 → T-1.9/T-1.12 → T-2.13) is why Demo Control has a reason field at all, and it is why this phase was cut from six screens to one rather than to zero.

### 2.0 Demo-minimum scope — what was cut, and the three things that were not

This phase is infrastructure for a mocked provider that never really fails, driven by one operator on seeded data. Production-grade resilience here buys the demo nothing, so it is cut to the bone:

| Cut | Was | Now | Why it's safe |
|---|---:|---:|---|
| **Mock provider pattern table** (T-2.3) | 9 patterns | **4** | The demo script uses verified, one failure, one async settle. The other five exist to rehearse failure modes nobody will demo. The pattern table is data — U-2 restores the rest by editing a map |
| **Failure taxonomy** (T-2.4) | Full typed taxonomy + Levenshtein ≤2 + token-set ratio + circuit breaker + 5× backoff | **Exact-match + "Pvt Ltd"≡"Private Limited" normalisation; 2× retry; no circuit breaker** | Fuzzy name matching exists for real registry data. Seeded names match by construction. A circuit breaker protects against a provider that cannot go down |
| **State-machine coverage** (T-2.1) | ≥90% unit coverage | **Critical paths + the negative test** | Coverage on unreachable transitions is coverage of code the demo never runs |
| **Nightly cron** (T-2.12) | Scheduled `vercel.json` cron | **Manual trigger from Demo Control**, same idempotent handler | Nobody watches a demo at 03:00 IST. The handler is unchanged; only the trigger differs, so U-6 re-attaches the schedule in one line |
| **Demo Control** (T-2.5) | Forced-failure switch + reset + auto-advance | **Auto-advance + reset only** | Forced-failure demos a path the trimmed pattern table no longer covers |

**Three things are not cut, and they total roughly half a day.** They are the entire product claim — cutting them leaves a directory that says "verified" next to unverified vendors:

1. **The absent `→ approved` edge and its negative test** (T-2.1). This *is* ARCHITECTURE P3. A demo that can auto-approve is demoing a different product.
2. **Reason required, stored, and rendered verbatim** (T-2.5 → T-1.9/T-1.12). Step 3 of the demo script.
3. **`actor_type='demo_control'`, never `system`** (T-2.5). One enum value and one assertion; without it the audit trail cannot distinguish an operator's decision from an automatic one, which is the thing the audit trail is for.

If these need to go too, that is a scope call about what the demo claims — raise it rather than trimming it inside a task.

**T-2.1 · Verification schema & state machine** — `1.0d` *(was 1.5)*
Depends: T-0.11, T-1.8 · Covers: `FR-VER-008`, ERD §6.1, `P3`
Build: `verification_cases`, `verification_checks` with `version` columns. State machine in `src/core/state/verification.ts` as an explicit transition table. **No `new_submission → approved` edge.** Every transition records an actor and emits an audit entry.
> *Demo-minimum:* coverage target drops from ≥90% to **the transitions the demo actually walks, plus the negative test**. The transition *table* stays complete — it is declarative data, and a partial table is a correctness bug, not a saving.
DoD: `InvalidTransitionError` on a direct auto-approve attempt (**negative test — not cuttable**); `approved` cases always have a real `decided_by`; every transition on the demo path unit-tested.

**T-2.2 · Required-check resolver** — `0.5d`
Depends: T-0.14 · Covers: `FR-VER-001`, `002`, `FR-ONB-008`, `EC-002`, `EC-019`
Build: Pure `requiredChecks(company)` — baseline ∪ category rules ∖ declared-inapplicable. Snapshot at submission.
DoD: unit-tested across all 16 single-category cases plus multi-category combinations; rule change does not alter in-flight cases.

**T-2.3 · Mock verification provider** — `0.75d` *(was 1.5)*
Depends: T-2.1 · Covers: `FR-SCOPE-009`, `FR-VER-004`, ARCHITECTURE §9.3
Build: `MockVerificationProvider` implementing `VerificationProvider`. **Four patterns, not nine** — GSTIN `27`→verified, `29`→name mismatch, `99`→not found; account `…5555`→async, settles after 30s. Configurable latency. **Penny-drop records `₹1 credited` with no payment integration.**
> *Demo-minimum:* GSTIN `19` (cancelled), `07` (provider unavailable), and account `…0000`/`…9999` are dropped along with the forced-failure switch — they rehearse failure paths the demo script never walks. **The pattern table is a map in one file**; U-2 restores the full set from ARCHITECTURE §9.3 by adding rows, with no interface change.
DoD: each of the four patterns produces its documented outcome; the async pattern settles without a page reload; raw provider responses appear in **no** marketplace payload.

**T-2.4 · Automated check execution & failure handling** — `0.75d` *(was 1.5)*
Depends: T-2.3 · Covers: `FR-VER-004`, `FR-VER-005` (subset), `FR-VER-007`, `EC-012`, `P8`
Build: Execution in `after()`, idempotent per `{case,check}`. Name normalisation limited to **case-folding, whitespace collapse, and the "Pvt Ltd" ≡ "Private Limited" suffix map**. Retry 2× with backoff. **`indeterminate` → manual review, never a vendor-facing error.** Async penny-drop polling.
> *Demo-minimum:* dropped — Levenshtein ≤2, token-set ratio, the circuit breaker, and the full typed taxonomy of `FR-VER-005`. Fuzzy matching exists to absorb messy real registry data; seeded vendor names match their seeded GSTIN records by construction, so it has nothing to absorb. **`FR-VER-006` (provider degradation) defers with the circuit breaker and the `07` pattern** — record it in ERD §1.7 as U-2, not as built.
DoD: seeded names classify as exact-match; redelivery causes no duplicate call or second ₹1; an `indeterminate` result routes to manual review rather than surfacing an error to the vendor.

**T-2.5 · Demo Control — the admin simulation** — `1.0d` *(replaces T-2.5–2.11, ~6.5d of admin screens)*
Depends: T-2.1, T-2.4, T-0.12, T-0.7 · Covers: `FR-DEMO-001`–`005`, `FR-VER-013`, `FR-VER-014`, `FR-VER-015`, `FR-DOC-008`, `FR-XC-003`, `EC-008`, `EC-014`, ERD §5.7b, §6.4a
Build: One page at `/demo-control`, Industry theme, desktop-only, **no six-state treatment and no mobile layout — it is a stage control, not product**.
- **Gate:** `DEMO_CONTROL_SECRET`; route and router mounted only under `NEXT_PUBLIC_DEMO_CONTROL`; **boot fails if the flag is on and the secret is unset**.
- **Overview:** flat vendor list (name, case status, `N/M` checks) and open-dispute list. No tabs, search, or pagination.
- **Vendor detail:** document/check checklist with View file (120s signed URL, sandboxed, audit-logged), Verify, and Reject / Request re-submission with a **required 10–1000 char reason surfaced verbatim to the vendor**.
- **Case decisions:** Approve (disabled until every required check is `verified`/`skipped`, tooltip naming what is outstanding, **and the procedure refuses the call independently**), Reject with reason.
- **Dispute decision:** both parties' text side by side, outcome radio, required reasoning — wired in T-5.5.
- **Auto-advance** (default on, 30s, 5–300s range) settling `epfo_esic` and `address_proof` only; **reset demo data**; **manual "run nightly sweep" button** (T-2.12).
- Every mutation writes an audit entry with `actor_type='demo_control'`, optimistic-locked on `version`.
> *Demo-minimum:* the **forced-failure switch is dropped** (it drove the `07` pattern T-2.3 no longer ships). Rendering is unstyled — raw tables, native form controls, no theme tokens beyond the Industry stylesheet the route group already sets. **Nothing in the gate, the reason field, the approve-gating, or the attribution is trimmed** — those are §2.0's three held items.
Files: `src/app/(demo)/demo-control/*`, `src/server/routers/demo.ts`
DoD: **Approve is refused at 6/7 both in the UI and when the procedure is called directly**; approval sets `published_at`, recomputes trust, writes an attributed audit entry, and surfaces the vendor in discovery within 60s; a rejection reason appears verbatim on V5 and V8 within one poll; **auto-advance never changes a case or dispute status**; a production build serves 404 and mounts no `demo.*` procedure; **no entry from this page carries `actor_type='system'`**.

> **T-2.6–T-2.11 — REMOVED in v3.0** (`FR-SCOPE-017`, return at **U-16**, ~6.5d of the ~20d total)
> Admin shell + desktop guard (0.5d), A2 verification queue (1d), A3 review detail (2d), A1 dashboard & attention feed (1d), A6 team & roles (1d), A7 audit log UI & export (1d). **T-2.5's old identity — A0/A0b admin sign-in & 2FA (1d) — is also removed**, and the ID is reused for Demo Control because nothing referenced it yet.
> **What survives the removal:** the *behaviour* of A3 (`FR-VER-013`/`014`/`015`) is built on Demo Control; audit entries are still written (T-0.11), they simply have no UI to read them.

**T-2.12 · Nightly sweep handler** — `0.5d` *(was 0.75)*
Depends: T-2.1, T-0.11 · Covers: `FR-DOC-009`, `FR-VER-017`, `FR-TRUST-005`, `NFR-AVAIL-004`, ARCHITECTURE §14
Build: `POST /api/cron/nightly` guarded by `CRON_SECRET`. Sequential tasks: cert expiry sweep (drives the "expires soon" treatment), re-upload grace sweep, trust reconciliation, discovery rank refresh. `job_runs` table. Idempotent — safe to hit repeatedly.
> *v3.0:* dropped from the sweep — audit chain verification (`FR-AUDIT-003`, U-4), quarterly identifier re-validation (`FR-VER-016`, U-16), and every notification dispatch (U-17).
> *Demo-minimum:* **no `vercel.json` cron declaration and no run lock** — the handler is invoked from Demo Control's "run nightly sweep" button instead. Nobody watches a 03:00 IST job during a demo, and one operator cannot race themselves. **The handler itself is unchanged and stays idempotent**, so U-6 attaches the schedule by adding a `vercel.json` entry — no code change.
DoD: two runs in a row are idempotent; failures land in `job_runs`; **an expired certification does not delist the vendor**; the expiry window is read from `platform_settings`, not a literal.

**T-2.13 · Re-upload loop & grace period** — `0.25d`
Depends: T-2.5, T-2.12 · Covers: `FR-DOC-011`, `EC-032`
Build: `awaiting_reupload` starts a `reupload_grace_days` timer on the business calendar; lapse flags the case. **Never auto-rejects.**
> *v3.0:* the 7/3/1-day reminders are deferred to U-17. The vendor still sees the outstanding re-upload every time they open V5 or V8, which is where a demo vendor actually looks.
DoD: lapse produces no rejection or delisting; grace expiry computed on business days.

---

## 7. Phase 3 — Buyer flow

**Goal:** a buyer discovers, evaluates and manages vendors — with the privacy boundary proven.
**Estimate:** 12.5 ideal-days *(12 + 0.5 absorbed from the old sweeps, per §3.1)* — the buyer flow takes **no scope reduction**; T-3.5 in particular is untouched.
**Exit:** buyer finds and manages a vendor; **privacy assertion test passes**.
**Screens:** B1, B2, B3, B3b, B4, B5 (list), M1, M2, M3 + buyer settings.

**T-3.1 · B1 — buyer signup** — `1d`
Depends: T-0.5 · Covers: `FR-AUTH-003`, `FR-AUTH-041`, `FR-SCOPE-003`, ERD §5.2
Build: Editorial-theme split layout. Company name, work email, password, "What are you sourcing?" chip multi-select. Google SSO. Creates `account_type='buyer'` + category rows.
DoD: zero chips blocks with the exact copy; buyer roles (owner/admin/viewer) enforced by `FR-AUTH-041`.

**T-3.2 · Discovery index, search & ranking** — `1.5d`
Depends: T-2.5 · Covers: `FR-DISC-003`, `FR-DISC-004`, `NFR-PERF-006`, ARCHITECTURE §10
Build: FTS `search_vector` + `pg_trgm` indexes; partial index on `published_at`. `discovery_rank` materialised column with the ARCHITECTURE §10.2 weighted formula. **Hard floor: a `Verifying` vendor never outranks a `Verified` one at equal relevance.** Keyset pagination; 60s facet cache.
DoD: floor test passes; typo "Meridien" finds "Meridian"; no duplicate across pages when a vendor publishes mid-pagination.

**T-3.3 · B2 / M1 — discover** — `1.5d`
Depends: T-3.2, T-0.9 · Covers: `FR-DISC-001`, `FR-DISC-002`, `FR-DISC-005`, `FR-DISC-006`, `FR-REL-002`
Build: Hero stats, popular-category tiles, filter chips + "Verified only" (default on), result count and sort control. 4-up card grid (4→3→2→1 responsive) with photo, status badge, **card-level bookmark toggle with no navigation**, MOQ with per-category unit, lead time, and **CTA weight conditional on verification status**. URL-driven filter state. Mobile: scroll-snap chip strip.
DoD: filters round-trip through the URL; `Verifying` card renders the muted CTA; zero-match empty state with a clear-filters action.

**T-3.4 · B3 / B3b / M2 — buyer vendor profile** — `2d`
Depends: T-3.3, T-1.10 · Covers: `FR-VPROF-010`, `FR-REL-003`, `FR-VER-017`
Build: Editorial hero (logo, name, badge, chips, meta, action cluster). About, capabilities, portfolio, key contacts (visibility-gated). Sidebar: trust score, **verification audit showing check + date only, with the privacy copy verbatim**, certifications & expiry with "soon" emphasis, past companies, catalogue & links. Add-to-managed idempotent with confirmed state + B3b banner.
DoD: **payload contains no storage key, file name, or provider response**; expiring cert renders the emphasis; unapproved vendor's URL returns `NOT_FOUND` to buyers.

**T-3.5 · Privacy boundary — release-blocking test suite** — `1d`
Depends: T-3.4, T-0.12 · Covers: `NFR-PRIV-001`, `NFR-PRIV-002`, `NFR-PRIV-003`, `NFR-PRIV-004`, `NFR-PRIV-005`, E2E journey 7
Build: A dedicated suite attempting document access from a buyer session through **every** path: tRPC procedure, signed-URL service, storage client, share link, dispute evidence, notification payloads. Asserts denial at each layer independently. Type-level test that `PublicVendorProfile` has no document field. `vendor_public_view` column-list assertion.
DoD: **all four layers independently proven; this suite blocks release if red.**

**T-3.6 · Relationship model + B4 — bookmarked** — `1d`
Depends: T-3.4 · Covers: `FR-REL-001`, `FR-REL-002`, `FR-REL-007`, `EC-021`, `EC-026`
Build: `relationships` with three nullable timestamps; tab counts from non-null counts. B4 list with View profile + Add to managed. Deactivated vendors render "No longer available" while the row persists.
DoD: bookmark removal leaves `managed_since` intact; double-click toggle is deterministic with one row.

**T-3.7 · B5 / M3 — manage vendors** — `1d`
Depends: T-3.6 · Covers: `FR-REL-004`, `FR-REL-005`
Build: Route `/working-with` (matching the mockup). Table: Vendor, Since, Status (`Active` / "N disputes open"), conditional action (Raise dispute / View dispute). Un-manage blocked during an open dispute **with the reason stated**, not a bare disabled control.
DoD: two open disputes render "2 disputes open"; un-manage returns `RELATIONSHIP_HAS_OPEN_DISPUTE` and succeeds after resolution.

**T-3.8 · Recommend flow** — `1d`
Depends: T-3.6 · Covers: `FR-REL-006`, OI-4 · *Screen not in mockups — design needed*
Build: Binary endorsement with optional note, **requires `managed_since`**, revocable, recomputes trust score. *(v3.0: the vendor learns of it from their trust-score breakdown on V6, not a notification — U-17.)*
DoD: bookmarked-only vendor returns `MANAGED_RELATIONSHIP_REQUIRED`; duplicate recommendation counts once; withdrawal recomputes downward.

**T-3.9 · Trust score engine** — `1.5d`
Depends: T-3.8, T-2.12 · Covers: `FR-TRUST-001`, `FR-TRUST-002`, `FR-TRUST-003`, `FR-TRUST-004`, `FR-TRUST-005`, `FR-TRUST-006`, `EC-037`, `EC-040`, OI-1
Build: Pure computation in `src/core/trust` — the canonical five components summing to 100. Recommendation 90-day weighting. Cert-lapse penalty. **On-time delivery from buyer-confirmed work history** with the ≥3-confirmation threshold and 60% neutral baseline, plus the buyer confirmation prompt and "based on N confirmed engagements" label. Event-driven recompute + nightly reconciliation with >1pt drift alert. `trust_score_snapshots` with `inputs`.
DoD: components sum to the displayed total in all three densities; the ERD's worked example (40+0+12+0+5 = 57) reproduces exactly; "didn't work with them" excluded and flagged to staff.

**T-3.10 · Buyer settings** — `0.5d`
Depends: T-1.13 · Covers: `FR-SET-001`, `FR-SET-002`, `FR-AUTH-041` · *Screen not in mockups — design needed*
Build: V10 minus vendor-specific sections, editorial theme.
DoD: buyer `viewer` cannot mutate; deactivation is owner-only and dispute-gated.

---

## 8. Phase 4 — Messaging

**Goal:** both sides converse with attachments; unread state is exactly right.
**Estimate:** 5.5 ideal-days *(was 7)* · **Screens:** V9, B6, M4.

> **The unread badge carries more weight in v3.0.** With no notifications, the badge is the *only* signal that something happened while a user was elsewhere. It moves from a nicety to the thing that makes messaging feel live — which is why T-4.1 gains half a day rather than losing time with the rest of the phase.

**T-4.1 · Threads, messages & unread state** — `2d`
Depends: T-3.6 · Covers: `FR-MSG-001`, `FR-MSG-003`, `FR-MSG-004`, `FR-MSG-007`, `EC-007`
Build: `threads` (unique per pair, `ON CONFLICT DO NOTHING`), `messages` with `client_nonce` idempotency. **Buyers initiate; vendors may only reply.** Unread counts denormalised in the same transaction as the insert, surfaced on the nav badge in both themes, and cleared on thread read in one transaction.
DoD: concurrent first-messages create one thread holding both; duplicate nonce returns the existing message; a failed insert leaves no unread increment; **the badge count always equals the unread-message query — asserted after send, read, and a concurrent send-while-reading**.

**T-4.2 · V9 / B6 / M4 — thread UI** — `2d`
Depends: T-4.1, T-0.9 · Covers: `FR-MSG-002`, `FR-MSG-006`, `FR-MSG-009`, `FR-SCOPE-015`, `NFR-RESP-005`
Build: Two-pane inbox in each theme; master-detail on mobile; bubbles; composer. **5s focus-gated polling**, paused when hidden, backoff + reconnecting state on failure. Deactivated counterparty ⇒ read-only.
DoD: message arrives within 5s; **no requests while hidden**; 60s hidden then focus shows all missed messages once, in order.

**T-4.3 · Attachments** — `1d`
Depends: T-4.2, T-1.6 · Covers: `FR-MSG-005`
Build: Attachment bubbles via the upload pipeline. `pending` scan renders "Scanning…" with no download. **Unverified vendors cannot send attachments** (may receive).
DoD: unapproved vendor gets `VERIFICATION_REQUIRED`; infected attachment never downloadable.

**T-4.4 · Rate limits, reporting & blocking** — `0.5d`
Depends: T-4.1, T-0.13 · Covers: `FR-MSG-008`, `EC-020`
Build: 30 msg/min/user; 10 new threads/h/buyer. Vendor report; 3 reports set an abuse flag on the buyer company. Blocked pair ⇒ read-only both ways.
> *v3.0:* the flag is written and queryable, but the admin attention feed that surfaced it is deferred to U-16.
DoD: 31st message returns 429 with specific copy; 3 reports set the flag.

> **T-4.5 · Notification system — REMOVED in v3.0** (`FR-SCOPE-018`, returns at **U-17**, ~2d)
> No `notifications` rows are produced, no centre, no email, no SMS. **The tables and enums are still created** (T-0.4) so U-17 needs no migration, and T-6.1 asserts the table stays empty after a full seeded journey — a half-restored pipeline cannot slip through unnoticed.
> **Nothing user-visible is lost in a demo:** every event in the `FR-NOTIF-001` matrix has an in-app counterpart on a polled screen — V5 for verification, the thread for messages, the dispute detail for disputes — and a demo never leaves the platform.

---

## 9. Phase 5 — Disputes

**Goal:** the full dispute lifecycle, both sides, with asymmetric visibility proven.
**Estimate:** 7.75 ideal-days *(9.5 → 7.5 in v3.0, + 0.25 absorbed from the old sweeps, per §3.1)* · **Screens:** B5 modal, B7, B8, M5 + vendor dispute screens; decision issued from Demo Control.

> **OI-6 is the one open design item that still blocks this phase.** The vendor-side dispute screens have no mockup and the lifecycle cannot complete without them. v3.0 raises the stakes: with mediation collapsed into Demo Control, the demo's dispute story rests entirely on the two marketplace sides. **Get OI-6 designed before Phase 5 starts.**

**T-5.1 · Dispute schema, state machine & label mapping** — `1.5d`
Depends: T-3.6, T-0.11 · Covers: ERD §6.3, §2.4, `FR-DSP-006`
Build: `disputes`, `dispute_events` (with `visible_to_buyer`/`visible_to_vendor`), `evidence`. State machine in `src/core/state/dispute.ts`. **Per-audience label mapping as a pure function** (ERD §2.4). `DSP-{n}` sequence. SLA on the IST business calendar.
DoD: label mapping unit-tested for every status × outcome pair; unit coverage ≥90%.

**T-5.2 · B5 modal — raise a dispute** — `1d`
Depends: T-5.1, T-3.7 · Covers: `FR-DSP-001`, `EC-023`, ERD §5.6
Build: Modal (full-screen sheet below `sm`). Category + sub-reason, order reference, description (20–5000), evidence. **Server-side preconditions: buyer account, managed relationship, no open dispute for the same order reference.**
DoD: bookmarked-only → `MANAGED_RELATIONSHIP_REQUIRED`; same PO twice → `DUPLICATE_OPEN_DISPUTE`; different PO succeeds.

**T-5.3 · B7 / B8 / M5 — buyer dispute views** — `1.5d`
Depends: T-5.2 · Covers: `FR-DSP-002`, `FR-DSP-003`, `FR-DSP-011`, `FR-DSP-012`
Build: List with buyer-facing labels; detail with own description, 4-stage timeline (future stages de-emphasised), case summary sidebar, "Add to the record". Withdrawal while `awaiting_vendor_response`. Post-resolution immutability.
DoD: timeline shows the vendor responded **without the response text**; withdrawal applies no trust-score penalty; post-resolution evidence returns `DISPUTE_CLOSED`.

**T-5.4 · Vendor dispute list & detail** — `1.5d`
Depends: T-5.1 · Covers: `FR-DSP-004`, `FR-DSP-005` · *No mockup — design needed; required by the state machine*
Build: Industry-theme list + detail showing the buyer's claim and evidence, response composer, evidence upload, timeline. Sidebar "Disputes" item with a response-needed badge.
DoD: raised dispute appears with "Response needed" and increments the badge; `finance`/`viewer` see no composer; second response refused (use add-to-record).

> **T-5.5 · A4 — admin dispute queue — REMOVED in v3.0** (`FR-SCOPE-017`, returns at **U-16**, ~0.5d)
> Demo Control lists open disputes flatly (T-2.5). With one operator and a seeded dataset, tabs and mediator scoping solve a problem the demo does not have.

**T-5.6 · Dispute decision on Demo Control** — `0.75d` *(replaces the A5 mediation screen, 2d — ID retained)*
Depends: T-5.4, T-2.5 · Covers: `FR-DSP-008` (partial), `FR-DSP-009`, `FR-DSP-010`, ERD §5.7b
Build: In the Demo Control dispute detail: **both parties' text side by side** — retained deliberately, because it is what makes the asymmetric-visibility rule demonstrable — evidence as a labelled link list, outcome radio, and **reasoning required by schema, not by the UI**. One transaction: status, `decided` event, audit entry attributed to `demo_control`, trust recompute, relationship refresh. Optimistic locking on `version`.
> *v3.0:* deferred to U-16 — the case-summary sidebar (live trust score, prior-dispute count, SLA target), "Message both parties", and mediator release/reassignment (`FR-DSP-014`). "Both parties notified" becomes "both parties' dispute detail updates within one 5s poll".
DoD: empty reasoning refused **by the procedure, not only the form**; the decision is all-or-nothing; `buyer_favour` applies the trust penalty; the published reasoning appears in full to both sides; a marketplace session invoking the procedure gets `FORBIDDEN`.

**T-5.7 · Asymmetric visibility test suite** — `0.5d`
Depends: T-5.6 · Covers: `FR-DSP-009`, `NFR-PRIV-006`
Build: Integration test asserting **no substring of `vendor_response` appears in any buyer payload** pre-resolution — API and timeline. Plus a reversibility test proving the flags flip visibility without query changes.
> *v3.0:* the notification-payload assertion drops with the channel; every other path is asserted unchanged.
DoD: both assertions pass.

**T-5.8 · Dispute edge cases** — `0.75d`
Depends: T-5.6, T-2.12 · Covers: `FR-DSP-006`, `FR-DSP-013`, `EC-018`, `EC-033`, `EC-034`, `EC-035`
Build: Response-window lapse auto-advance with a timeline event; buyer deactivation ⇒ dispute continues; vendor deactivation ⇒ reactivation blocked until resolution; cert expiry independent of dispute.
DoD: each edge case has a passing integration test.

---

## 10. Phase 6 — Polish & release

**Goal:** all 39 v3.0 screens complete; budgets and gates met; **every deferral visible in the code, not just in a document**.
**Estimate:** 5.75 ideal-days *(10.5 → 7.5 in v3.0 → **5.75** after the per-screen sweeps moved into §3.1)* · **Screens:** none new — consistency, gates, and release.

> **Phase 6 shrank because work moved earlier, not because it was dropped.** 2.5 days of T-6.3/T-6.4 sweeping became 1.75 days distributed into Phases 1/3/5 (where the files are already open) plus a 0.75-day consistency pass that reads across screens. Net schedule change: zero. Net token change: large — a sweep re-reads the whole app at peak context, which is the most expensive moment in the build to be reading anything.

**T-6.1 · Deferral-integrity sweep** — `0.5d` *(new in v3.0)*
Depends: T-6.6 · Covers: ERD §11.2 (Demo Control isolation, Notification silence), `FR-ADM-001` AC-D1/D2, `FR-NOTIF-001` AC-D1, `FR-DEMO-002`
Build: A test suite and a checklist asserting the demo is honestly bounded:
- A production build contains **no** `/demo-control` route, no `demo.*` procedure, and no Demo Control component (build-output inspection, not just a runtime 404).
- The `notifications` table is **empty** after a full seeded journey, and no email/SMS adapter is reachable.
- Boot fails when `NEXT_PUBLIC_DEMO_CONTROL` is set and `DEMO_CONTROL_SECRET` is not.
- No audit entry from Demo Control carries `actor_type='system'`.
- Every requirement marked deferred in ERD §1.7 names its upgrade ID, and every `FR-SCOPE-*` is referenced by at least one requirement (doc lint).
- No user-facing string promises an email, an SMS, or a notification.
DoD: all six pass in CI. **This task exists because the failure mode of a scope reduction is silence** — a demo that looks complete because nothing announces what is missing.

> **T-6.1 (old) · A8 reports — REMOVED** (`FR-SCOPE-017`, returns at **U-16**, ~2d) — internal analytics; no vendor or buyer behaviour depends on one. The expiry-window computation it shared with the buyer-facing "expires soon" treatment lives on in T-2.12.
> **T-6.2 · A9 platform settings — REMOVED** (`FR-SCOPE-017`, returns at **U-16**, ~1d) — values are seeded by T-0.14 and read through the same accessor, so U-16 adds a form rather than refactoring consumers. `FR-SET-007` (data deletion) defers with it to U-9/U-16.

**T-6.3 · Cross-screen consistency pass** — `0.75d` *(replaces T-6.3 + T-6.4, 2.5d — the per-screen work moved into §3.1)*
Depends: all UI tasks · Covers: `FR-XC-002`, `FR-XC-005`, `FR-XC-006`, `NFR-RESP-003`, `NFR-A11Y-002`, `NFR-A11Y-006`, `EC-027`, `EC-028`, `EC-030`
Build: The checks that are properties of **the set of screens**, not of any one screen — the part a per-screen DoD structurally cannot catch:
- **Empty-state inventory** (ERD `FR-XC-002`) read end-to-end for one voice, minus the five admin rows and the notification-centre row. Seven authors produce seven registers; this is where that gets reconciled.
- **Status-chip tone** consistent across vendor, buyer, and Demo Control renderings of the same state (`statusTone()` is the single source — verify nothing bypassed it).
- **Focus-ring and tap-target treatment** uniform across both themes.
- **Nav-badge semantics** identical on both shells (unread messages, re-upload-needed).
- **Time rendering**: UTC storage / IST display everywhere; text caps show the 80% counter and **never silently truncate**.
- **Screen-reader pass** on the three journeys that matter end-to-end: onboarding, verification status, disputes.
> *Per-screen state, responsive, and axe checks are not repeated here* — they were done at merge (§3.1) and are enforced by CI on every PR. This pass reads across screens; it does not re-audit them.
> *v3.0:* the admin console's desktop-only interstitial is deferred; **onboarding step 3 is the sole desktop-only surface** and carries `NFR-RESP-008` alone. **Demo Control is exempt and is named as exempt in the test file**, not silently skipped.
DoD: empty-state copy reads as one voice; no screen bypasses `statusTone()`; zero critical axe violations across the suite; no horizontal page scroll at ≥320px; the onboarding step-3 interstitial verified at 390px with JS disabled.

**T-6.5 · Performance pass** — `1d`
Depends: T-6.3 · Covers: `NFR-PERF-001`, `NFR-PERF-002`, `NFR-PERF-003`, `NFR-PERF-004`, `NFR-PERF-005`, `NFR-PERF-006`, `NFR-PERF-007`, `NFR-PERF-008`, `NFR-PERF-009`, `NFR-PERF-010`
Build: Lighthouse CI budgets; bundle-size gate (<180KB gz on discovery); query plans for discovery and messaging; seeded timing tests (cold starts excluded and documented).
> *v3.0:* `NFR-PERF-010` (admin queue at 1,000 cases) defers with the console — nine budgets, not ten.
DoD: all nine budgets met or explicitly waived with reason.

**T-6.6 · Full seed dataset** — `1d`
Depends: all · Covers: `NFR-COMP-005`, `NFR-DATA-002`, `NFR-AVAIL-003`, §11
Build: The complete §11 dataset.
DoD: `pnpm seed` from empty produces every state in §11; every record traceable to the script.

**T-6.7 · E2E journeys 1–8** — `2d`
Depends: T-6.6 · Covers: ERD §10.3, `NFR-AVAIL-001`
Build: All eight release-blocking journeys at 390px and 1440px.
DoD: all green in CI against a preview deployment.

**T-6.8 · Release gate verification** — `0.5d`
Depends: T-6.7, T-6.1 · Covers: ERD §11.2, `NFR-SEC-011`, `NFR-COMP-002`, `FR-SCOPE-016`, `FR-SCOPE-017`, `FR-SCOPE-018`
Build: Run every gate; record results; produce the handover note listing ARCHITECTURE §24.2 gaps and §30 upgrades — **led by U-16 and U-17, the two largest v3.0 deferrals, and by U-1/U-2/U-11, which are prerequisites for accepting any real vendor document**.
DoD: all gates pass or are formally accepted in writing; **the handover states in its first paragraph that there is no admin console and no notification channel**, so no reader has to infer it.

---

## 11. Seed data specification

The seed is a **demo asset**, not test fixtures. It must let a demo open mid-story rather than on an empty database, and it must exercise every state a demo might need to show.

### 11.1 Companies

| Company | Type | State | Purpose |
|---|---|---|---|
| **Meridian Apparel Works Pvt Ltd** | vendor | Approved, published, trust 87 | The hero vendor from the mockups |
| **Sundaram Fabric Mills** | vendor | Approved, published | Second discovery result; Udyam expiring in 14 Oct |
| **Vantage CMT Works** | vendor | `manual_review`, 2/4 auto-checks pending | Demonstrates the `Verifying` badge and muted CTA |
| **Coastal Trims & Co.** | vendor | `rejected`, 1/4 failed | Demonstrates rejection without disclosure to buyers |
| **Aravali Design Studio** | vendor | Approved, bookmarked only | Design-studio rules (no factory licence) |
| **Northfield Retail Co.** | buyer | Active | The hero buyer |
| **Loomstate D2C** | buyer | Active | Second buyer for work-history confirmation |

### 11.2 Users

| Person | Company | Role |
|---|---|---|
| Rakesh Iyer | Meridian | `owner` |
| Divya Menon | Meridian | `merchandiser` |
| Suresh Pillai | Meridian | `finance` |
| Priya Raghavan | Meridian | `viewer` — exercises the read-only negative tests |
| (buyer contact) | Northfield | `owner` |
| (second buyer user) | Northfield | `viewer` — exercises `FR-AUTH-041` denials |

> **No staff users in v3.0.** `staff_users` exists in the schema but is seeded empty — the four staff personas from the mockups (Ananya Rao, Vikram Shah, Fatima Sheikh, Devika Nair) return at U-16. Platform-team actions in the seeded history are attributed to `demo_control`. **Seeding a staff row would imply a login that does not exist.**

### 11.3 States to seed explicitly

- **Verification:** one case in each of `new_submission`, `manual_review`, `approved`, `rejected`; one document `awaiting_reupload` with the verbatim reason "Utility bill image unclear — please re-upload"; one `skipped` (Udyam, not registered).
- **Certifications:** SEDEX expiring **2 Sep 2026** (inside the 60-day window → "soon" emphasis); ISO 9001 expiring 30 Jan 2027; Udyam expiring 14 Oct 2026.
- **Disputes:** `DSP-1042` ready for decision (both sides submitted, PO-4471, 12,000 pcs); `DSP-1039` awaiting vendor response; `DSP-1021` resolved `buyer_favour`.
- **Relationships:** Northfield → Meridian (managed + recommended), → Sundaram (managed), → Vantage/Coastal/Aravali (bookmarked).
- **Messages:** the exact Northfield ↔ Meridian thread from B6/V9 including the catalogue PDF attachment.
- **Portfolio:** 5 photos + 2 catalogue PDFs + 3 work-history entries on Meridian.
- **Audit:** ≥50 entries covering every event class that can occur in v3.0, with a mix of `user`, `system` and `demo_control` actors. *(No hash chain — `FR-AUDIT-003` is deferred to U-4.)*
- **Notifications:** **none.** The `notifications` table is seeded empty and asserted empty (T-6.1). Seeding a notification would fake a capability that does not exist.
- **Unread messages:** at least one thread with unread messages on each side, so the nav badge is non-zero on first load — in v3.0 the badge is the only "something happened" signal.

### 11.4 Seed rules

- Idempotent — re-running resets to the same state.
- All identifiers use **mock-provider patterns** (§T-2.3) so re-running verification reproduces the intended outcomes.
- Every record carries a `seed_ref` marker for the `NFR-COMP-005` provenance check.
- Images are generated placeholders or the mockup uploads — **never real company assets**.

---

## 12. Test implementation plan

| Layer | Scope | Where | Gate |
|---|---|---|---|
| **Unit** | `src/core` ≥90%: state machines (verification, dispute, document), trust score, required-check resolver, SLA/business calendar, label mapping, name normalisation | `src/core/**/*.test.ts` | Blocks merge |
| **Integration** | Repositories, both RBAC matrices (every cell), RLS, transactions, idempotency, storage policies, audit append-only | `tests/integration/**` against a Supabase test schema | Blocks merge |
| **Contract** | Every mock-provider pattern → its `FR-VER-005` reason | `tests/contract/**` | Blocks merge |
| **E2E** | The 8 journeys at 390px + 1440px | `tests/e2e/**` | Blocks release |
| **Privacy** | T-3.5 + T-5.7 suites | `tests/privacy/**` | **Blocks release, non-negotiable** |
| **Deferral integrity** | T-6.1: production build excludes Demo Control; `notifications` empty; boot fails without the secret; no `system`-attributed operator action | `tests/deferrals/**` | **Blocks release** |
| **A11y** | axe on all routes, both themes | In Playwright | Blocks release on critical |
| **Visual** | Key screens, both themes, 2 widths | Playwright snapshots | Advisory |

**Test data:** integration and E2E run against the §11 seed so tests and demos exercise identical states.

---

## 13. Deployment runbook

### 13.1 First deploy
1. Create the Supabase project (Mumbai) and capture keys.
2. `supabase db push` to apply migrations.
3. Set all §2.1 env vars in Vercel (production + preview).
4. Link the repo; confirm the first build.
5. Run `pnpm seed` against the demo database.
6. Verify the demo banner, then walk E2E journey 1 manually.

### 13.2 Routine deploy
```
PR → CI (typecheck, lint, unit, integration, build) → preview deploy → E2E + a11y → review → merge
main → supabase db push → Vercel deploy → smoke test
```

### 13.3 Rollback
Promote the previous Vercel deployment (seconds). Migrations are expand/contract, so no schema rollback is required.

### 13.4 Before a live demo
- Hit the app once to wake Supabase (free tier pauses after ~7 days idle).
- Confirm seed state is intact; re-run `pnpm seed` (or Demo Control → Reset) if a prior demo mutated it.
- Confirm the forced-failure switch is **off** unless the failure path is being demonstrated.
- **Open Demo Control in a second window before starting**, and keep it off the shared screen. The demo now depends on driving it mid-story.
- Set auto-advance to **on** if presenting solo, **off** if a second person is driving Demo Control.

### 13.5 Demo script (suggested order)

Two windows: the **product** (shared) and **Demo Control** (not shared, or shown deliberately when explaining the simulation).

1. Vendor signup → onboarding steps 1–3 → submit (V1b→V4b).
2. Watch automated checks land live on V5.
3. **Demo Control: reject a document with a reason.**
4. Vendor: see the re-upload prompt with the **verbatim** reason, re-upload (V5/V8).
5. **Demo Control: approve** → vendor publishes.
6. Buyer: discover → profile → **point out the verification audit shows outcomes, never documents** (B2→B3).
7. Bookmark → add to managed → message with attachment (B4→B5→B6).
8. Raise a dispute → vendor responds → **Demo Control: issue a decision with reasoning** → both sides see it (B5→vendor→B8).

> **Step 3 matters more than it looks:** showing a *rejection* is what demonstrates the product is a verification platform rather than a directory. It is the reason Demo Control exists at all rather than pure auto-advance, which can only ever show the happy path.

**Two things to say out loud, and one that has changed:**
- **Say:** "The platform team's console isn't built in this demo — this control panel stands in for it. The rules it enforces are the real ones: approval is disabled until every check settles, and every action here is recorded against a named actor."
- **Say:** "There are no emails or notifications in this demo. Everything a user needs to know appears in the app, which is where a demo lives anyway."
- **Changed from v2.0:** the old step 9 — *"admin audit log showing every step attributed"* — **cannot be shown**. Entries are still written for every step, but the A7 screen that displayed them is deferred to U-16. If auditability is central to the audience, show it as a query against `audit_entries` and say plainly that the UI is deferred. **Do not imply a screen exists.**

---

## 14. Coverage matrices

### 14.1 ERD requirement domain → tasks

**Read this with ERD §1.7.** A requirement marked deferred there has no task here — that is the point, not a gap. The **Deferred** column names what is not being built and where it returns.

| Domain | Requirements | Delivered by | Deferred |
|---|---|---|---|
| `FR-AUTH` 001–014 | Auth, signup, sessions, invites | T-0.5, T-1.1, T-1.5, T-3.1 | 006 (auto-verified, U-17) · 007 (U-7) · 009–011 (U-16) |
| `FR-AUTH` 040–044 | Permission matrices, tenancy | T-0.4, T-0.8 | 042, 043 (staff, U-16) |
| `FR-ONB` 001–008 | Onboarding wizard | T-1.3, T-1.4, T-1.5, T-1.7, T-1.8, T-2.2 | — |
| `FR-DOC` 001–011 | Upload, versioning, lifecycle | T-0.12, T-1.6, T-1.12, T-2.12, T-2.13 | — |
| `FR-VER` 001–017 | Verification engine & review | T-2.1–T-2.4, T-2.5, T-2.12 | 011, 012, 016 (U-16). **013, 014, 015 are built — on Demo Control** |
| `FR-VPROF` 001–012 | Profile, portfolio, sharing | T-1.10, T-1.11, T-1.15, T-3.4 | — |
| `FR-DISC` 001–006 | Discovery & search | T-3.2, T-3.3 | — |
| `FR-REL` 001–007 | Relationships | T-3.6, T-3.7, T-3.8 | — |
| `FR-MSG` 001–009 | Messaging | T-4.1–T-4.4 | — |
| `FR-DSP` 001–014 | Disputes, both sides | T-5.1–T-5.4, T-5.6, T-5.7, T-5.8 | 007, 014 (U-16) · 008 partial. **009, 010 built** |
| `FR-TRUST` 001–006 | Trust score | T-3.9 | — |
| `FR-DEMO` 001–005 | **Demo Control** *(v3.0 only)* | T-2.5, T-5.6 | *deleted at U-16* |
| `FR-NOTIF` 001–008 | Notifications | T-1.13 (008, surface only) | **001–007 (U-17)** |
| `FR-ADM` 001–007 | Admin console | — | **all (U-16)** |
| `FR-AUDIT` 001–007 | Audit log | T-0.11 | 003 (U-4) · 004 (U-4/U-16) · 005, 006 (U-16) |
| `FR-RPT` 001–006 | Reports | — | **all (U-16)** |
| `FR-SET` 001–007 | Settings & lifecycle | T-1.13, T-3.10, T-0.14 (003/004 seeded) | 005, 006 (U-16) · 007 (U-9/U-16) |
| `FR-XC` 001–007 | Cross-cutting states | T-0.9, T-0.13, T-6.3 | — |
| `FR-SCOPE` 009–018 | Demo exclusions | T-1.6, T-2.3, T-2.5, T-6.1 | — *(they are the exclusions)* |
| `NFR-PRIV` 001–006 | Privacy boundary | T-0.12, T-3.5, T-5.7 | **none — untouched by v3.0** |
| `NFR-SEC` 001–012 | Security | T-0.5, T-0.7, T-0.13, T-1.6, T-2.5 | 008 (staff auth, U-16) · 011 (U-10) |
| `NFR-PERF` 001–010 | Performance | T-3.2, T-6.5 | 010 (admin queue, U-16) |
| `NFR-RESP` 001–009 | Responsive | T-0.2, T-0.10, T-1.7, T-1.14, §3.1 per-screen, T-6.3 | — *(008 now proven on onboarding step 3 alone)* |
| `NFR-A11Y` 001–008 | Accessibility | T-0.9, §3.1 per-screen, T-6.3 | 007 (OTP input, U-16) |
| `NFR-AVAIL` 001–006 | Availability | T-0.16, T-2.12 | — |
| `NFR-OBS` 001–004 | Observability | T-0.16, T-2.12 | 001 (U-8); 003/004 read by query, not screen |
| `NFR-COMP` 001–005 | Compliance & demo integrity | T-0.11, T-0.16, T-6.1, T-6.6 | 002 partial (erasure workflow, U-9) |
| `NFR-DATA` 001–005, 008 | Data lifecycle | T-0.3, T-0.12, T-1.12, T-1.13 | — |
| `EC-001`–`EC-040` | Edge cases | See §14.3 | EC-011, 015, 022 (U-16/U-7) |

### 14.2 Screen → task

| Screens | Task |
|---|---|
| V1, V1b, MV1 | T-1.1, T-1.14 |
| V2, MV1b | T-1.4, T-1.14 |
| V3 | T-1.5 |
| V4 (+ mobile interstitial) | T-1.7 |
| V4b | T-1.8 |
| V5, MV2 | T-1.9 |
| V6, MV3, MV4 | T-1.10 |
| V7 | T-1.11 |
| V8 | T-1.12 |
| V9 | T-4.2 |
| V10 | T-1.13 |
| B1 | T-3.1 |
| B2, M1 | T-3.3 |
| B3, B3b, M2 | T-3.4 |
| B4 | T-3.6 |
| B5 (list), M3 | T-3.7 |
| B5 (modal) | T-5.2 |
| B6, M4 | T-4.2 |
| B7, B8, M5 | T-5.3 |
| **Demo Control** *(v3.0 only)* | **T-2.5, T-5.6** |
| A0, A0b | ⛔ U-16 |
| A1 | ⛔ U-16 |
| A2 | ⛔ U-16 |
| A3 | ⛔ U-16 — **behaviour built on T-2.5** |
| A4 | ⛔ U-16 |
| A5 | ⛔ U-16 — **decision built on T-5.6** |
| A6 | ⛔ U-16 |
| A7 | ⛔ U-16 — **entries still written by T-0.11** |
| A8 | ⛔ U-16 |
| A9 | ⛔ U-16 — **values seeded by T-0.14** |
| **Vendor disputes** *(unmocked)* | T-5.4 — **OI-6, design still needed** |
| **Buyer settings** *(unmocked)* | T-3.10 |
| **Recommend** *(unmocked)* | T-3.8 |
| **Email verification** *(unmocked)* | ⛔ U-17 |

**Built in v3.0: 39 screens** — 35 mocked + vendor disputes (2) + buyer settings + Demo Control. Deferred: 11 admin screens, `/verify-email`, and the sent-emails viewer.

### 14.3 Edge case → task

| Edge cases | Task |
|---|---|
| EC-001, EC-002 | T-1.3, T-2.2 |
| EC-003, EC-004, EC-005, EC-039 | T-1.6 |
| EC-006 | T-1.8 |
| EC-007 | T-4.1 |
| EC-008, EC-014 | T-2.5 |
| EC-009, EC-010 | T-1.5 |
| EC-011 | ⛔ U-7 (no messaging channel) |
| EC-012, EC-016 | T-2.4 |
| EC-013, EC-027 | T-0.4 (calendar), T-1.8, T-5.1 |
| EC-015, EC-036 | ⛔ U-16 (staff-only; the marketplace analogue EC-009 is built) |
| EC-017 | T-2.12 (invariant asserted structurally; re-validation ⛔ U-16) |
| EC-018, EC-033, EC-034, EC-035 | T-5.8 |
| EC-019 | T-2.2, T-0.14 |
| EC-020 | T-4.4 |
| EC-021 | T-3.6, T-4.2 |
| EC-022 | ⛔ U-16 (reports) |
| EC-023 | T-5.2 |
| EC-024 | T-1.1 |
| EC-025 | T-1.15 |
| EC-026 | T-3.6 |
| EC-028, EC-029, EC-030 | T-6.3, T-1.10 |
| EC-031, EC-032 | T-1.12, T-2.13 |
| EC-037 | T-3.9 |
| EC-038 | T-1.13 |
| EC-040 | T-3.9 |

### 14.4 Removed tasks → upgrade ID

Every task cut in v3.0, with what restores it. **IDs are retired, not reused** — except `T-2.5` and `T-6.1`, which were reassigned before any work referenced them, and `T-5.6`, which keeps its ID because the replacement delivers the same requirements from a different surface.

| Removed task | Was | Ideal-days | Returns at |
|---|---|---:|---|
| T-0.6 | Auth.js admin realm + TOTP | 1.5 | **U-16** |
| T-0.15 | Email sink + `sent_emails` + viewer | 1.0 | **U-17** |
| T-1.2 | Email verification flow | 1.0 | **U-17** *(closes OI-8)* |
| T-2.5 *(old)* | A0/A0b admin sign-in & 2FA | 1.0 | **U-16** |
| T-2.6 | Admin shell & desktop-only guard | 0.5 | **U-16** |
| T-2.7 | A2 verification queue | 1.0 | **U-16** |
| T-2.8 | A3 vendor review detail | 2.0 | **U-16** *(behaviour lives on in T-2.5)* |
| T-2.9 | A1 dashboard & attention feed | 1.0 | **U-16** |
| T-2.10 | A6 team & roles | 1.0 | **U-16** |
| T-2.11 | A7 audit log UI & export | 1.0 | **U-16** *(+ U-4 for the chain)* |
| T-4.5 | Notification system | 2.0 | **U-17** |
| T-5.5 | A4 admin dispute queue | 0.5 | **U-16** |
| T-6.1 *(old)* | A8 reports | 2.0 | **U-16** |
| T-6.2 | A9 platform settings | 1.0 | **U-16** *(values seeded by T-0.14)* |
| | **Total removed** | **16.5** | |
| | Re-added: T-2.5 Demo Control, T-6.1 deferral sweep | −2.0 | |
| | Net reduction incl. re-scoped tasks | **17.75** | |

U-16 restores ~11.5 days of these plus the ~8.5 days of console work never itemised here — matching ARCHITECTURE §30's **~20 ideal-days** for U-16. U-17 restores ~4 days against §30's ~3, the difference being the email-verification screen.

---

## 15. Sequencing risks & contingencies

| Risk | Signal | Contingency |
|---|---|---|
| **Phase 0 overruns** — foundation is dense | Day 7 with auth incomplete | Trim T-0.9's primitive set to what Phase 1 needs; **never** defer T-0.11 (audit) or T-0.12 (storage policies) — both are retrofit-expensive. *v3.0 note: the two easy Phase 0 cuts (T-0.6, T-0.15) are already gone, so there is less slack here than there was.* |
| **Upload pipeline (T-1.6) underestimated** — HEIC, EXIF, magic bytes, derivatives | Day 3 of a 2d task | Ship photo handling first; PDF preview generation is deferrable |
| **Trust score (T-3.9) blocked on OI-1 sign-off** | No decision by Phase 3 start | Build with the specified 60% neutral baseline; the component is one pure function to revise |
| **OI-6: vendor dispute screens have no design** (T-5.4) | Phase 5 start with no design | **The only remaining design blocker.** T-5.4 blocks the dispute lifecycle, and v3.0 raised its weight — design it during Phase 4 at the latest |
| **Phase 2 is now a serial bottleneck** | Two engineers idle waiting on T-2.5 | Demo Control is one 1.5d task with no parallel stream beside it. Run Phase 3's T-3.1/T-3.2 groundwork against seeded approved vendors ahead of it |
| **Demo Control becomes a product surface** | Requests for tabs, search, polish, mobile | Refuse them. It is a stage control (ERD §4.12b); every hour spent there is an hour not spent on the flows being demoed, and it is deleted at U-16 |
| **Free-tier storage limit** | Approaching 1GB | Compress seeded imagery; Cloudflare R2 fallback is documented |
| **Demo date fixed and earlier than Phase 6** | — | Apply the §28.1 cut-list in ARCHITECTURE.md, in order — **noting reports, audit UI, team and settings are already cut**, so the remaining list is shorter and bites sooner. Never cut verification lifecycle, privacy boundary, or dispute lifecycle |

### 15.1 Critical path

```
T-0.1 → T-0.4 → T-0.5 → T-0.7 → T-0.8 → T-1.5 → T-1.7 → T-1.8
      → T-2.1 → T-2.4 → T-2.5 → T-3.2 → T-3.4 → T-3.5
      → T-5.1 → T-5.6 → T-6.7 → T-6.8
```

Unchanged in shape from v2.0 — **T-2.5 (Demo Control) simply occupies the position T-2.8 (A3) held**, which is the clearest evidence the reduction cut surface area rather than capability.

Everything else can be parallelised or resequenced. **T-3.5 (privacy) and T-2.5 (human approval) are the two points where the product's core claims become real** — neither may be deferred. T-6.1 joins them as the point where the demo's *honesty* becomes verifiable.

---

## 16. End-to-end review of this plan

A review pass was run against PRD.md, ARCHITECTURE.md and ERD.md after drafting v1.0. It found **three substantive defects**, all corrected. Findings are recorded rather than silently fixed, because two of them change what you should expect from the build. **§16.7 records the v3.0 re-check.**

### 16.1 Automated checks — final results

| # | Check | v1.0 result | v3.0 re-check |
|---|---|---|---|
| 1 | All 46 mockup screens mapped to a task **or a deferral with an upgrade ID** | ✅ 0 missing | ✅ 35 built, 11 → U-16 |
| 2 | Task IDs: defined vs. referenced | ✅ 75/75, 0 dangling | ✅ 59 defined, 0 dangling, 14 retired in §14.4 |
| 3 | **All ERD requirements named on a task or an explicit deferral** | ✅ 197/197 (was 87/197 — see F-1) | ✅ 202/202 (197 + `FR-DEMO-001`–`005`) |
| 4 | Edge cases EC-001–EC-040 mapped | ✅ 40/40 | ✅ 37 built, 3 deferred with IDs |
| 5 | Dependency ordering — no task depends on a later task | ✅ 0 forward dependencies | ✅ 0 (T-6.8 → T-6.1 is intra-phase and ordered) |
| 6 | Requirement domains present in the coverage matrix | ✅ all 17 FR + 9 NFR classes | ✅ 18 FR (+`DEMO`) + 9 NFR |
| 7 | Phase estimates reconcile with summed task estimates | ✅ after correction (see F-2) | ✅ all seven phases reconcile |
| 8 | **Every deferral names an upgrade ID** *(new in v3.0)* | — | ✅ enforced by T-6.1 |

### 16.2 Defects found and corrected

**F-1 · 110 of 197 requirements were not mechanically traceable.** *(Severity: high — this is the exact failure mode the plan exists to prevent.)*

Task `Covers:` lines used range shorthand — `FR-DOC-001`–`004` — which reads fine but means `FR-DOC-002` and `FR-DOC-003` appear nowhere in the document. An engineer working task-by-task would never encounter them, and no search could prove they were covered. §14.1's domain-level table gave false confidence: it mapped *domains* to tasks, not requirements.

**Correction:** every range expanded to explicit requirement IDs across all 75 tasks. Coverage went from 87/197 to **197/197**, verifiable by search.

**F-2 · Phase estimates contradicted their own task estimates.** *(Severity: high — a schedule nobody can hit.)*

| Phase | Stated | Summed from tasks | Error |
|---|---|---|---|
| 0 — Foundation | 5–7 days | **17.5 ideal-days** | **~3×** |
| 1 — Vendor core | 12–16 days | 20.5 | ~1.4× |
| 2 — Verification & admin | 12–16 days | 14.5 | ✓ |
| 3 — Buyer flow | 12–16 days | 12 | ✓ |
| 4 — Messaging | 6–9 days | 7 | ✓ |
| 5 — Disputes | 8–10 days | 9.5 | ✓ |
| 6 — Polish | 8–10 days | 10.5 | ✓ |

Phase 0 was badly wrong: it carries the audit log, storage policies, RBAC, both auth realms, the theme system and the UI primitive set — 17.5 days of work described as a week. **Correction:** all phase estimates now equal their summed task estimates.

**F-3 · The headline timeline was optimistic for a solo build.** *(Severity: medium — it would have set the wrong expectation.)*

The v1.0 total was **91.5 ideal-days** — at ~65% efficiency, **24–28 weeks for one engineer**, 13–16 for two, 9–11 for three. ARCHITECTURE.md §28 states "12–16 weeks for 1–2 engineers" — which holds for **two** but is roughly half the real figure for **one**. *(The current 71.0 days shortens every column; the ratio, and the defect, are unchanged — see §1.3.)*

**Correction:** §1.3 now carries the honest calendar translation and flags the discrepancy. **ARCHITECTURE.md §28 should be amended to read "2 engineers"** — that file has not been edited for this, so it still disagrees with this plan.

### 16.3 Genuine build gap found

**`FR-SET-007` (data-deletion / DPDP requests) had no implementing task.** It was covered by the `FR-SET` range in the domain matrix but no task built it. It is a `Must` in the ERD. Assigned to T-6.2 in v1.0.

**v3.0 status:** T-6.2 is removed with the admin console, so `FR-SET-007` is now explicitly **deferred to U-9/U-16** rather than silently unassigned. The reasoning holds — it is a staff-executed workflow, there is no staff, and with synthetic data there is nothing meaningful to erase. It becomes load-bearing the moment real personal data enters, which is exactly what U-9 gates.

### 16.4 Observations that are correct as designed (not defects)

- **Phase 0 is disproportionately large** (14.25d, ~19% of total — the same share as v2.0). This is deliberate: the audit log, storage policies and RBAC are the three things most expensive to retrofit. §15 forbids deferring T-0.11 and T-0.12 under schedule pressure.
- **T-1.6 (upload pipeline) at 2 days is the most likely underestimate.** HEIC conversion, EXIF stripping, magic-byte sniffing and derivative generation are each small and collectively fiddly. §15 carries the contingency.
- **Three unmocked screens remain tasked** (vendor disputes, buyer settings, Recommend). **T-5.4 is on the critical path for the dispute lifecycle** and needs design by Phase 4 at the latest — flagged in §15. The fourth, email verification, is deferred with the channel.
- **v3.0: Demo Control is exempt from the universal DoD** (six states, a11y beyond keyboard, responsive). This is stated in ERD §4.12b and named in the test files rather than achieved by omission — an exemption you cannot find in the code is indistinguishable from a bug.

### 16.5 What this plan still depends on

| Dependency | Needed by | Consequence if late |
|---|---|---|
| **OI-1 sign-off** — on-time-delivery data source | Phase 3 (T-3.9) | Build proceeds on the specified 60% baseline; revision is one pure function |
| **OI-6 design — vendor dispute screens** | T-5.4, Phase 4 at the latest | **Blocks the dispute lifecycle outright.** The only hard design dependency left |
| **Prerequisites P-1…P-6** | Before T-0.1 | Phase 0 cannot start |
| **A demo date, if one is fixed** | Now | Determines whether ARCHITECTURE §28.1's cut-list is needed — and that list is shorter now |

### 16.6 Review verdict

The plan is **complete and internally consistent** after the three corrections: all 46 screens, all 197 requirements, all 40 edge cases mapped with no dangling or forward dependencies. Two things to carry forward — the **solo-build calendar figure** (F-3), and **T-5.4's design dependency**, the only item that can block a phase outright.

### 16.7 v3.0 re-check

The v3.0 reduction was applied and re-verified against the eight checks in §16.1. No new defects; two things worth stating plainly.

**A · ~~The estimate roll-up disagrees with ARCHITECTURE §28 by 2.25 days.~~ Closed by the token-optimisation pass.** The v3.0 draft summed to **73.75** against §28's top-down **71.5**. Two subsequent changes closed it: the Phase 2 demo-minimum cut (−2.75d, §2.0) and the sweep fold (net zero days, but it removed the Phase 6 over-count that drove most of the gap). Task-level now reads **71.0** — half a day under §28. **No amendment needed on this point.** F-3's "1–2 engineers" wording remains the one open inconsistency with that file.

**B · What the reduction genuinely costs the demo — three things, stated so nobody is surprised mid-presentation:**

| Lost | Why it matters | Mitigation |
|---|---|---|
| **The audit log has no UI** | The v2.0 demo script ended on A7 showing every step attributed. That beat is gone; entries are still written but must be shown as a query | §13.5 says this explicitly rather than leaving the presenter to discover it |
| **Tamper-evidence is not provable** | Without the hash chain (`FR-AUDIT-003`, U-4), the log can be trusted not to have been edited *through the application*, but that cannot be demonstrated to a third party | Append-only via grants + trigger still ships and is still gated |
| **Nothing reaches a user off-platform** | No email, no SMS. Real vendors would not learn of a rejection until they logged in | Acceptable only because the demo audience is in the room. **Named in the handover (T-6.8)** |

**What the reduction does *not* cost:** the privacy boundary, the human-approval rule, RBAC, tenant isolation, accessibility, the dual theme system, the domain model, or the seams that make U-16 and U-17 additive rather than a rewrite. Those were the expensive things to get right, and they were the things kept.
