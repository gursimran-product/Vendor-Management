# CLAUDE.md — TrustBridge project brief

**Read this first.** It is the operating context for working on this project: what it is, what has been decided, what must never be broken, and where the detail lives.

**Last updated:** 2026-08-10 · **Scope:** v3.0 — **demo build, vendor + buyer only** · **Project status:** design complete, **no code written yet**. Next action is Phase 0, task T-0.1.

> ### v3.0 scope in one box
>
> **Build the vendor and buyer flows. Do not build the admin console or the notification system.**
>
> The platform-team decisions those flows depend on — reject a document with a reason, approve a vendor, decide a dispute — happen on one hidden **Demo Control** page (`/demo-control`, ARCHITECTURE §17.0, ERD §4.12b). Restored by **U-16** (admin console, ~20 ideal-days) and **U-17** (notifications, ~3).
>
> | | Built | Not built |
> |---|---|---|
> | Vendor flow (V1–V10, MV1–MV4) | **all** | — |
> | Buyer flow (B1–B8, M1–M5) | **all** | — |
> | Platform team (A0–A9) | Demo Control only | 11 admin screens → U-16 |
> | Messaging, both directions | **all**, incl. attachments + unread badges | — |
> | Disputes | buyer raises, vendor responds, decision from Demo Control | admin queue/mediation screens → U-16 |
> | Notifications | **none** — no email, no SMS, no centre | → U-17 |
>
> **39 screens · 59 tasks · 71.0 ideal-days.**

---

## 1. What this project is

**TrustBridge** is a B2B marketplace connecting **Indian apparel vendors** (manufacturers, mills, CMT units, trims suppliers, design studios, exporters) with **buyers** (retail brands, D2C companies, trading houses) sourcing production capacity.

**The core differentiator:** every vendor is document-verified once — GST, PAN, incorporation, bank, EPFO, category certifications — by a platform verification team. Buyers never chase compliance paperwork; vendors never re-submit the same documents to every buyer.

Three constituencies in one platform:

| Who | Gets | Access |
|---|---|---|
| **Vendors** | Registration, onboarding, verification tracking, trust profile, portfolio, documents, messaging, settings | Self-serve, responsive web |
| **Buyers** | Discovery, vendor profiles, bookmarks/managed relationships, messaging, disputes | Self-serve, responsive web |
| **Platform staff** | Verification queue, dispute mediation, reports, team admin, audit log | *Production design. **Not built in v3.0** — simulated by Demo Control* |

**Scale:** this is a **demo for a handful of users at ₹0 recurring cost**. That constraint shapes nearly every technical decision — see §4.

---

## 2. Document map — where to look

Four documents, each answering a different question. Do not duplicate content between them; update the one that owns the answer.

| Document | Answers | Read it when |
|---|---|---|
| **`PRD.md`** | *What* the product does and *why* | You need product intent, screen purpose, or business rules. **v3.0 scope note sits after §1** |
| **`ARCHITECTURE.md`** | *How* the system is designed | You need stack, schema, state machines, integrations, edge-case handling, **Demo Control (§17.0)**, or the production upgrade path (§30) |
| **`ERD.md` + `ERD-*.md`** | *What must be true* for work to be accepted | You need a requirement ID, field validation, API contract, acceptance criteria, or a status enum. **Split into 8 files — see §2.1** |
| **`IMPLEMENTATION_PLAN.md`** | *In what order* to build, and what "done" means | You are picking up work — 59 tasks, T-0.1 → T-6.8. **§14.4 lists every removed task and where it returns** |
| **`Apparel Vendor Platform UI Mockups/`** | Visual truth — 46 screens | You are building any screen. Copy is verbatim where specified |

### 2.1 Load only what the task needs

The full doc set is ~144k tokens — 14% of the context window before a line of code exists. **Loading it all is the single most expensive habit available on this project**, because everything you load is re-sent on every turn for the rest of the session.

`ERD.md` is deliberately split. Load the core plus **one** domain file:

| Task area | Load |
|---|---|
| Auth, sessions, invites, roles, tenancy | `ERD.md` + `ERD-AUTH.md` (~13k) |
| Onboarding, uploads, documents, trust profile | `ERD.md` + `ERD-VENDOR.md` (~15k) |
| Verification engine, Demo Control (Phase 2) | `ERD.md` + `ERD-VERIFICATION.md` (~14k) |
| Discovery, buyer profile, relationships, trust score | `ERD.md` + `ERD-BUYER.md` (~11k) |
| Messaging or disputes | `ERD.md` + `ERD-MSG-DISPUTES.md` (~12k) |
| A procedure, error code, NFR, edge case, or coverage check | `ERD.md` + `ERD-CROSSCUTTING.md` (~21k) |
| Restoring U-16 / U-17 | `ERD.md` + `ERD-DEFERRED.md` — **rarely needed in v3.0** |

**~13k instead of 63k for a typical task.** Requirement IDs stay globally unique, so `grep -rn "FR-VER-014" Docs/ERD*.md` resolves anything you don't have open.

Same discipline elsewhere: `ARCHITECTURE.md` is 36k — read the section, not the file. `PRD.md` is background; you rarely need it once a task is specified, because the ERD carries the acceptance bar.

**Clear context between tasks.** Context only grows within a session, and a task carries no state the next one needs — the plan's task boundaries are natural `/clear` points. One session per task beats one session per phase.

**Traceability chain:** PRD section → ERD requirement (`FR-*` / `NFR-*` / `EC-*`) → implementation task (`T-*`). Every one of the **202 requirements** (197 + 5 `FR-DEMO-*`) maps to a task **or to an explicit deferral naming its upgrade ID**; every one of the 46 screens maps to a task or a deferral. If you add scope, extend that chain — don't bypass it.

### 2.2 Model selection per task

Cost on this build is ~5:1 input-to-output, and roughly half of it sits in screen-building against a settled spec. Match the model to the task:

| Use | Tasks | Why |
|---|---|---|
| **Sonnet 5** | Most of Phases 1, 3, 4 — screens, forms, lists, thread UI, the mobile pass, the seed script | Spec is settled and the ERD carries exact validation and copy. This is execution, not judgement — ~40% cheaper for the same result |
| **Opus 5** | T-2.1 (state machine), T-2.5 (Demo Control), T-3.5 (privacy suite), T-5.1 (dispute state machine), T-1.6 (upload pipeline), T-6.1 (deferral integrity), T-0.11/T-0.12 (audit + storage policies) | Each carries a release gate or an invariant. A wrong answer here is expensive and quiet |

**The split is about blast radius, not difficulty.** T-1.6 is on the Opus list because §8 flags it as the most likely underestimate; T-3.5 and T-2.5 because they are where the product's two core claims become real. Everything else on that list is retrofit-expensive (§10).

Effort: `xhigh` on the state machines and the privacy boundary, `medium` for screen-building. Effort drives thinking tokens, which are output tokens.

**Reading a deferred requirement:** `DEFERRED IN DEMO` means not built in v3.0 and not a release gate; it keeps its ID and ACs so restoration is a build, not a re-specification. Where demo-specific behaviour exists it is stated under **Demo behaviour** with `AC-D*` criteria — **those are gates**, while `*(on restoration)*` ACs are not.

---

## 3. Non-negotiable invariants

These are the things that make this product what it is. **Do not weaken any of them for convenience, schedule, or cost.** If a change appears to require it, stop and raise it.

### 3.1 The buyer-privacy boundary is absolute
Buyers see verification **outcomes and dates** — never document contents, never bank details. Enforced at **four independent layers** (ARCHITECTURE §8.2):

1. **Type layer** — buyer router returns `PublicVendorProfile`, which has no document field
2. **Query layer** — buyer repositories read `vendor_public_view`, which joins no document table
3. **Signing layer** — the signed-URL service refuses to sign a `documents` key for `account_type='buyer'`
4. **Storage layer** — RLS on `storage.objects` denies buyer-scoped access independently of app code

A release-blocking test suite (`T-3.5`) attempts access through every path and asserts denial at each. **Bank details have no visibility toggle** — they render as a fixed "Never shared" row. **Untouched by the v3.0 reduction.**

### 3.2 Verification is never fully automatic
The state machine has **no `new_submission → approved` edge**. Passing all automated checks routes to `manual_review`. A human decision is always recorded with a named actor. This is enforced structurally (a negative test asserts the transition throws), not by convention.

**v3.0:** that decision is made on Demo Control, attributed to `demo_control` — **never `system`**, so an operator's approval can never read back as an automatic one. Auto-advance may settle *checks*; it may never approve a *case* (`FR-DEMO-004` AC-4). Approve stays disabled, and the procedure independently refuses, until every required check is `verified` or `skipped`. This is a release gate in its own right (ERD §11.2, "Human approval").

### 3.3 Account type is mutually exclusive and immutable
A company is a vendor **or** a buyer, never both. Enforced by a `BEFORE UPDATE` trigger at the database level, not just application code. There are no dual-role code paths. A business operating on both sides registers two separate accounts.

### 3.4 Synthetic data only
`NFR-COMP-005`. No real GST certificates, PAN cards, bank details, or personal data. A persistent "Demo environment — synthetic data only" banner is always visible. **This single constraint licenses every deferral in the demo build** — no pen test, no DPDP workstream, no WORM retention, no real antivirus. If real data enters, all of those become live defects.

### 3.5 Documents are versioned, never destroyed
"Replace" creates a new row and sets `superseded_by` on the old one. No hard-delete path exists. The audit trail must always resolve the exact file a reviewer approved.

### 3.6 The audit log is append-only
`INSERT` + `SELECT` grants only; a `BEFORE UPDATE OR DELETE` trigger raises unconditionally. Every state transition, auth event, document view, and Demo Control action writes an entry with an attributed actor.

**v3.0 delta — the one audit mechanism that is dropped:** hash chaining and the nightly verifier (`FR-AUDIT-003`) are deferred to **U-4**; the columns exist nullable so U-4 backfills rather than migrates. The A7 UI and export are deferred to **U-16**. So: a v3.0 audit log can be trusted not to have been edited *through the application*, but **cannot prove it to a third party** — and it has no screen, so showing it means running a query. Say this plainly rather than implying otherwise.

### 3.7 Two visual systems, one product
**Industry** (vendor + Demo Control): square corners, hairline borders, steel-blue `#5980a6`, Barlow / Barlow Condensed.
**Editorial** (buyer): warm cream `#F7F3EC`, pill buttons, vermilion `#E63A2E`, Playfair Display / Work Sans.

This is a deliberate brand split. Theme is a `data-theme` attribute set **once per route-group layout**, driving CSS custom properties. **No component ever branches on theme.**

### 3.8 Zero recurring cost
Every dependency is free-tier or self-hosted. Anything metered per call is mocked. **Introducing a paid dependency is a scope decision, not an implementation detail** — raise it, don't just add it.

### 3.9 A deferral must be visible in the code *(new in v3.0)*
The failure mode of a scope reduction is **silence** — a demo that looks complete because nothing announces what is missing. So: Demo Control is stripped from production builds by a build-time flag, the `notifications` table is asserted empty after a full seeded journey, boot fails if the demo flag is set without its secret, and every deferred requirement names its upgrade ID. `T-6.1` is the task that checks all of this, and it is a release gate.

**Corollary for copy:** no user-facing string may promise an email, an SMS, or a notification. The V10 SMS toggle renders disabled with "Coming soon"; the notifications section says "Notifications are turned off in this demo — every update appears in the app"; team invites reveal a copyable link with "No email is sent in the demo". A control that silently does nothing is worse than an absent one.

---

## 4. Demo-build constraints (and why)

The design is production-shaped; the *infrastructure* is not. Every shortcut has an upgrade ID in `ARCHITECTURE.md §30`.

| Area | Demo behaviour | Why | Restored by |
|---|---|---|---|
| **Verification providers** | Deterministic mock keyed on identifier patterns | Real KYC is ₹5–20/call; penny-drop moves real money. The mock reproduces *every* failure path on demand — better for demos | U-2 |
| **Penny-drop** | Simulated, no money moves | Same | U-2 |
| **Admin console** | **Not built.** One hidden Demo Control page issues the decisions the vendor and buyer flows react to | The console's *decisions* are what those flows depend on, not its dashboards. Saves ~20 ideal-days while keeping every invariant | **U-16** |
| **Notifications** | **None at all** — no email, no SMS, no centre. Unread message badges remain (they are messaging, not notification) | Every event has an in-app counterpart on a polled screen, and a demo never leaves the platform | **U-17** |
| **SMS** | **None at all** | Indian DLT registration is ~₹5,900 + weeks before the first message | U-7 |
| **Email** | **None at all** — not even a sink. Sign-up auto-verifies; team invites reveal a copyable link | No domain, no deliverability risk, nothing to maintain | U-7 / U-17 |
| **Antivirus** | Stub marks files clean; full gate + state machine real | Needs a long-running process. **Genuine security gap** | U-11 |
| **Realtime** | Polling, 5s, focus-gated | Serverless duration caps make SSE fragile; at two users polling is indistinguishable | U-3 |
| **Background jobs** | `after()` + one nightly cron endpoint | Mocked providers finish in milliseconds; a queue buys nothing | U-6 |
| **Audit chain + WORM** | Append-only trigger and grants ship; hash chain, UI and export deferred | See §3.6 — tamper-*resistance* ships, tamper-*evidence* does not | U-4, U-16 |
| **Platform settings** | Seeded configuration; no editing screen | Every consumer reads through the accessor, so U-16 adds a form rather than refactoring | U-16 |

**Mock provider patterns** (ARCHITECTURE §9.3) — memorise these, they drive every demo:
`GSTIN 27…` → verified · `29…` → name mismatch · `19…` → cancelled GST · `99…` → not found · `07…` → provider unavailable
`account …0000` → invalid · `…9999` → beneficiary mismatch · `…5555` → async, verifies after 30s

---

## 5. Tech stack

| Layer | Choice |
|---|---|
| Language / runtime | TypeScript (strict, `noUncheckedIndexedAccess`) · Node 22 LTS |
| Framework | Next.js 15 App Router · React 19 |
| Styling | Tailwind v4 (CSS-first `@theme`) · Radix UI primitives |
| API | tRPC v11 · Zod validation |
| Database | Supabase Postgres 16 (free tier, Mumbai) · Drizzle ORM |
| Storage | Supabase Storage (private buckets, signed URLs) |
| Auth | Auth.js v5 — Google OAuth + credentials *(TOTP defers with the admin realm — U-16)* |
| Realtime | TanStack Query polling (no push) |
| Jobs | `after()` + `POST /api/cron/nightly` via Vercel Cron |
| Hosting | **Vercel Hobby** — decision on record, non-commercial basis (ARCHITECTURE §26.3) |
| Testing | Vitest · Playwright · axe-core |

**Runtime services: Vercel + Supabase.** That's it.

### 5.1 Repo structure (planned)

```
src/
├── app/
│   ├── (auth)/          # /login, /signup — role fork lives here
│   ├── (vendor)/        # Industry theme
│   ├── (buyer)/         # editorial theme
│   ├── (demo)/          # /demo-control — v3.0 only, build-flag gated, deleted at U-16
│   ├── (public)/        # share links /p/<token>
│   └── api/{trpc,cron}/
├── core/                # domain logic — ZERO framework imports, ≥90% unit coverage
├── db/                  # Drizzle schema, migrations, seed, repositories
├── auth/                # Auth.js config, policy engine, permission matrices
├── integrations/        # verification (mock) · antivirus (stub)
├── server/              # tRPC routers, middleware
└── ui/                  # primitives + BOTH theme token sets
```

*(Deferred: `(admin)/admin/` → U-16 · `integrations/email` → U-17 · `/verify-email` → U-17.)*

**Boundary rules (ESLint-enforced):** `src/core` imports nothing but types · `src/app` never imports `src/db` directly (goes through `src/server`) · `src/integrations` reached only through interfaces.

**Why boundaries matter here:** §30's upgrades — and in v3.0 especially **U-16 and U-17** — are cheap *only* if the seams exist. Cutting the admin console and notifications was a scope decision; cutting the seams they plug into would be a mistake. Concretely: `platform_settings` is read through an accessor even though nothing edits it, the `notifications` tables are created even though nothing writes to them, `staff_users` exists even though it is seeded empty, and `FR-VER-013/014/015` live in `src/core` rather than in Demo Control's page component. **U-16 should be a new surface over unchanged domain logic.**

---

## 6. Domain vocabulary

`ERD.md §2` is the **single source of truth** for every enumeration. A value in code but not in §2 is a defect. Key ones:

- **16 vendor categories** — `full_package`, `cmt_jobwork`, `fabric_mill`, `printing_dyeing`, `trims_packaging`, `design_odm`, `exporter`, `ladies_apparel`, `menswear`, `kidswear`, `ethnicwear`, `sportswear`, `winterwear`, `leather_goods`, `home_textiles`, `industrial_safety`
- **13 document types** · **11 verification check types**
- **Vendor roles (5):** `owner` · `admin` · `merchandiser` · `finance` · `viewer`
- **Buyer roles (3):** `owner` · `admin` · `viewer`
- **Staff roles (4):** `super_admin` · `verification_reviewer` · `dispute_mediator` · `read_only` — *in the schema, unused in v3.0; no staff row is seeded*
- **Audit actors:** `user` · `system` · `demo_control` *(v3.0 only)* · `staff` *(U-16)*
- **Verification case:** `new_submission` → `manual_review` → `approved` | `rejected`
- **Dispute:** `awaiting_vendor_response` → `ready_for_decision` → `resolved` (outcomes: `buyer_favour`, `vendor_favour`, `partial`, `no_action`)

### 6.1 Status labels differ by audience
The same internal state renders differently to vendor, buyer and admin. **Always use the pure mapping function** (`ERD.md §2.4`) — never hardcode a label. Example: `ready_for_decision` shows as "Admin reviewing" to a buyer but "Ready for decision" to staff.

### 6.2 The 7-check verification framework
GSTIN · PAN · Incorporation (MCA) · Bank (penny-drop) · Udyam/MSME · EPFO/ESIC · Address proof — plus category-conditional documents (factory licence, IEC) and expiring certifications (SEDEX, ISO 9001).

The **denominator is per-vendor**, resolved from admin-configured category rules and **snapshotted at submission** so later rule changes don't retroactively alter in-flight cases.

### 6.3 Trust score — one canonical model, summing to 100
Document verification /40 · Buyer recommendations /25 · On-time delivery /20 · Platform tenure /10 · Dispute-free /5.
Rendered at three densities (5 rows on V6, sidebar on B3, compressed "/15" on mobile) — **same numbers, different presentation**.

---

## 7. Conventions

| Area | Rule |
|---|---|
| **Branches** | `t/<task-id>-<slug>` e.g. `t/1.4-onboarding-documents` |
| **Commits** | Conventional Commits; body references task + requirement IDs |
| **Domain logic** | Rules live in `src/core` with unit tests. **No business logic in components or route handlers** |
| **Authorization** | Every tRPC procedure declares `.meta({ policy })`. CI lint fails a procedure without one. Server-side always — hiding a control in UI is presentation, never enforcement |
| **Validation** | `ERD-*.md` §5 tables are authoritative — field rules, constraints, and **exact error copy**. One Zod schema shared client/server |
| **Migrations** | Expand/contract only. Never a destructive change alongside the code that needs it |
| **Copy** | Verbatim from mockups where specified. Message catalogue from day one — **no hardcoded user-facing strings** |
| **Status values** | Only from `ERD.md §2`. Adding one means updating §2 first |
| **Errors** | Typed domain codes from `ERD-CROSSCUTTING.md §6.1` — never raw exception text to a client |

### 7.1 Definition of Done (every UI task)
1. Six screen states: loading, empty, error, offline, partial-permission, stale-data
2. Server-side authz with a negative test per denied role
3. Validation matches the relevant `ERD-*.md` §5 table exactly, including error copy
4. Renders at **390px, 768px, 1440px**
5. Zero critical axe violations; keyboard path verified
6. Copy matches mockup verbatim
7. State transitions write audit entries
8. Unit tests for `src/core`; integration test for new procedures
9. No hardcoded user-facing strings

---

## 8. Traps specific to this project

Things that look reasonable but are wrong here:

| Trap | Reality |
|---|---|
| **Building an admin screen because a requirement mentions A2/A3/A5** | v3.0 — those screens are deferred to U-16. Their *behaviour* (`FR-VER-013/014/015`, `FR-DSP-010`) is built on Demo Control. Check ERD §1.7 before building anything admin-shaped |
| **Adding a notification, email, or "we've emailed you" copy** | v3.0 — there is no channel. `FR-NOTIF-001`–`007` are deferred and `T-6.1` asserts the `notifications` table stays empty |
| **Polishing Demo Control** — empty states, mobile, tabs, search | It is a stage control, not product (ERD §4.12b). It is exempt from the six-state DoD *by name*, and it is deleted at U-16 |
| **Attributing a Demo Control action to `system`** | §3.2 — `demo_control` exists precisely so an operator decision never reads back as automatic |
| Adding a paid service because it's "only $X/month" | §3.8 — raise it first. ₹0 is a design constraint |
| Uploading a real GST certificate to test | §3.4 — invalidates every demo deferral. Use seed fixtures |
| "Auto-approve when all checks pass" as an optimisation | §3.2 — the edge does not exist. It is the product's core claim. Auto-advance settles *checks*, never *cases* |
| Hardcoding an SLA, expiry window, or required-document list because "there's no settings screen" | The screen is deferred; the data is not. Read `platform_settings` / `category_document_rules` through the accessor |
| Branching a component on theme | §3.7 — consume tokens; the theme is set once per route group |
| Hardcoding a status label | §6.1 — labels differ per audience; use the mapping function |
| Hard-deleting a document on "Replace" | §3.5 — version it |
| `/manage-vendors` for the buyer relationship screen | It is **`/working-with`** — matches the mockup, deliberately preserved |
| Assuming MOQ is always "pcs" | Units vary by category: `pcs` / `yds` / `units` / `kg` / `sets` |
| Treating the trust score as 4 components | It is **5**, summing to 100. Mobile *displays* tenure+disputes combined as /15 |
| Building only the mocked side of a two-sided flow | Disputes and messaging need both. **Vendor dispute screens have no mockup but are required** |
| Assuming an SMS channel works | There is none. The V10 SMS toggle renders disabled with "Coming soon" |
| Letting a marketplace session reach `/demo-control` | Secret-gated, build-flag stripped, mounted on a router no marketplace session can reach |
| Making onboarding step 3 "work somehow" on mobile | Desktop-only **by design**, with a purpose-built interstitial — a feature, not a gap. In v3.0 it is the *only* desktop-only surface a real user meets |

---

## 9. Open items needing human sign-off

Do **not** silently resolve these. They are specified to a definite bar so work can proceed, but changing them is the user's call.

| ID | Item | Current decision | Impact if changed |
|---|---|---|---|
| **OI-1** | On-time delivery data source (20% of trust score, no order system exists) | Buyer-confirmed work history; 60% neutral baseline below 3 confirmations | Medium — one pure function + one confirmation flow |
| **OI-2** | Buyer auth options | Same as vendors incl. email+password (deviates from B1 mockup, which shows SSO only) | Low — a form change |
| **OI-3** | Dispute visibility asymmetry (buyer can't see vendor's response) | Implemented as mocked, via per-event flags | Low — flags flip, no rewrite |
| **OI-4** | Recommend UX (no screen exists) | Binary endorsement, requires managed relationship, revocable | Medium — a rating would change the data model |
| **OI-5** | Discovery ranking weights | Published formula, verified-vendor floor, no paid placement | Low — weights are config |
| **OI-6** | **Vendor dispute screens** (no mockup) | Mirrors B7/B8 in Industry theme | **The only remaining design blocker — needed by Phase 4.** v3.0 raises its weight: with mediation collapsed into Demo Control, the dispute story rests entirely on the two marketplace sides |
| **OI-7** | Buyer settings screen (no mockup) | Mirrors V10 minus vendor sections | Low |
| ~~**OI-8**~~ | ~~Email verification screen~~ | **Closed for v3.0** — deferred with the email channel; sign-up auto-verifies and the gate stays live in code. Reopens at U-17 | None now |

### 9.1 Known documentation inconsistencies
Both are in `ARCHITECTURE.md §28`, both flagged and **not yet edited** — that file currently disagrees with `IMPLEMENTATION_PLAN.md`:

1. §28 states "12–16 weeks for 1–2 engineers". Task-level estimation shows that holds for **two** engineers; a solo build is roughly double.
2. ~~§28's 71.5-day roll-up vs a task-level 73.75.~~ **Closed** — after the Phase 2 demo-minimum cut and the sweep fold, task-level reads **71.0**, half a day under §28. Only item 1 remains open.

---

## 10. Current status & next steps

**Nothing is built.** The repository contains `Docs/` only.

**Next:** complete prerequisites P-1…P-6 in `IMPLEMENTATION_PLAN.md §2` (GitHub repo, Supabase project in Mumbai, Vercel project, Google OAuth client, local tooling, generated secrets), then start **T-0.1**.

**Phase 0 is 14.25 ideal-days** and deliberately front-loaded — audit log, storage policies, RBAC, marketplace auth, theme system, UI primitives. These are the things most expensive to retrofit; §15 forbids deferring T-0.11 (audit) and T-0.12 (storage policies) under schedule pressure. **Note that v3.0 already spent Phase 0's easy slack** — T-0.6 and T-0.15 were the two obvious cuts and both are gone.

**Critical path:** `T-0.1 → T-0.4 → T-0.5 → T-0.7 → T-0.8 → T-1.5 → T-1.7 → T-1.8 → T-2.1 → T-2.4 → T-2.5 → T-3.2 → T-3.4 → T-3.5 → T-5.1 → T-5.6 → T-6.7 → T-6.8`

Unchanged in shape from v2.0 — **T-2.5 (Demo Control) occupies the slot T-2.8 (A3) held**, which is the clearest evidence the reduction cut surface area rather than capability.

**T-3.5 (privacy boundary) and T-2.5 (human approval) are where the product's core claims become real.** Neither may be deferred. **T-6.1 (deferral integrity)** joins them as where the demo's honesty becomes verifiable.

---

## 11. How to verify work here

```bash
pnpm typecheck && pnpm lint && pnpm test        # unit + integration
pnpm test:e2e                                    # Playwright, 390px + 1440px
pnpm test:privacy                                # RELEASE-BLOCKING
pnpm test:deferrals                              # RELEASE-BLOCKING (v3.0)
pnpm seed                                        # full demo dataset from empty
```

**Release gates** (`ERD.md §11.2`), all blocking:
- **Privacy** — buyer denied document access at all four layers (non-negotiable)
- **Human approval** — no path reaches `approved` without an attributed operator action
- **Audit integrity** — append-only holds via grants *and* trigger; every transition has an attributed entry *(hash chain deferred — U-4)*
- **Demo Control isolation** — absent from production builds, unreachable from any marketplace session
- **Notification silence** — the `notifications` table is empty after a full seeded journey
- **Accessibility** — zero critical axe violations, both themes *(Demo Control exempt, by name)*
- **Performance** — all `NFR-PERF-*` budgets met *(nine, not ten — the admin-queue budget defers)*
- **Coverage** — `src/core` ≥90%; all 8 E2E journeys green
- **Traceability** — zero unmapped screens or requirements; every deferral names its upgrade ID
- **Demo integrity** — `NFR-COMP-005` holds: banner present, no real records

### 11.1 Demo script (order matters)
Two windows: the **product** (shared) and **Demo Control** (not shared, unless explaining the simulation).

1. Vendor signup → onboarding → submit (V1b→V4b)
2. Watch automated checks land live on V5
3. **Demo Control: reject a document with a reason**
4. Vendor: see the verbatim reason, re-upload (V5/V8)
5. **Demo Control: approve** → vendor publishes
6. Buyer: discover → profile → **show the verification audit exposes outcomes, never documents**
7. Bookmark → manage → message with attachment
8. Raise dispute → vendor responds → **Demo Control: decide with reasoning** → both sides see it

> Step 3 carries more weight than it appears: showing a **rejection** is what proves this is a verification platform and not a directory. It is the whole reason Demo Control exists rather than pure auto-advance, which can only show the happy path.

**The old step 9 — "audit log showing every step attributed" — cannot be shown.** Entries are still written for every step, but the A7 screen is deferred to U-16. If auditability matters to the audience, show it as a query and say the UI is deferred. **Never imply a screen exists.**

---

## 12. Working with the user on this project

- **Be direct; lead with the answer.** Status updates read like a standup: what changed, what's blocked, what's next.
- **Flag scope creep** as it happens rather than silently expanding.
- **State tradeoffs and give a recommendation** — don't present an exhaustive survey.
- **Protect the invariants in §3** even under schedule pressure. If something must give, say so explicitly rather than quietly weakening a boundary.
- **Verify before claiming done.** This project's documents were built with mechanical coverage checks; hold code to the same bar.
- **Be explicit about what is deferred, every time it comes up.** v3.0 cut real capability; the risk is not the cut, it is a reader who cannot tell. If a question touches the admin console, notifications, email, or the audit UI, say what is not built and name the upgrade ID before answering.

---

> **File-location note:** Claude Code auto-loads `CLAUDE.md` from the working directory and its parents. Sitting in `Docs/`, this file loads automatically only when working inside `Docs/`. To have it apply repo-wide, move or copy it to the repository root — happy to do that on request.
