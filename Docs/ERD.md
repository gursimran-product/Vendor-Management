# TrustBridge — Engineering Requirements Document

**Status:** v3.0 — **demo build, vendor + buyer scope**
**Date:** 2026-08-10
**Companions:** `Docs/PRD.md` (product intent) · `Docs/ARCHITECTURE.md` (system design) · `Docs/Apparel Vendor Platform UI Mockups/` (46 screens)

---

## This document is split — load only what your task needs

`ERD.md` (this file) is the **always-load core**: scope and deferral register (§1), the canonical enumerations every other file references (§2), the Definition of Done and release gates (§11), and open items (§12). Roughly 15k tokens.

The requirement families live in seven sibling files. **Load one.** Loading all of them costs ~63k tokens and puts §4.9 Disputes in context while you build a login screen.

| File | Contains | Load it when |
|---|---|---|
| **`ERD.md`** *(this file)* | §1 scope · §2 enumerations · §11 DoD & gates · §12 open items | **Always** — the other files reference §2 constantly |
| [`ERD-AUTH.md`](./ERD-AUTH.md) | §3 permission matrices · §4.1 AUTH · §5.2 | Sign-in, sign-up, sessions, invites, roles, tenancy |
| [`ERD-VENDOR.md`](./ERD-VENDOR.md) | §4.2 ONB · §4.3 DOC · §4.5 VPROF · §5.3–5.5 | Onboarding wizard, uploads, documents, trust profile, portfolio |
| [`ERD-VERIFICATION.md`](./ERD-VERIFICATION.md) | §4.4 VER · §4.12b DEMO · §5.7b | The verification engine and Demo Control — all of Phase 2 |
| [`ERD-BUYER.md`](./ERD-BUYER.md) | §4.6 DISC · §4.7 REL · §4.10 TRUST · §5.6 | Discovery, buyer profile, relationships, trust score |
| [`ERD-MSG-DISPUTES.md`](./ERD-MSG-DISPUTES.md) | §4.8 MSG · §4.9 DSP | Messaging or disputes — both need two sides built |
| [`ERD-CROSSCUTTING.md`](./ERD-CROSSCUTTING.md) | §5.1/5.8 formats · §6 API · §7 XC · §8 NFR · §9 EC · §10 traceability | Defining a procedure, an error code, the privacy boundary, an edge case, or checking coverage |
| [`ERD-DEFERRED.md`](./ERD-DEFERRED.md) | §4.11 NOTIF · §4.12 ADM · §4.13 AUDIT · §4.14 RPT · §4.15 SET · §5.7 | **Rarely.** Production spec for U-16/U-17. Exceptions: `FR-AUDIT-001/002` (audit writer, T-0.11) and `FR-SET-001/002` (settings screens, T-1.13/T-3.10) |

**Section numbering is unchanged.** A cross-reference to "§4.4" still means §4.4 — it now lives in `ERD-VERIFICATION.md`. Requirement IDs are unchanged and remain globally unique, so `FR-VER-014` resolves by grep across the set:

```bash
grep -rn "FR-VER-014" Docs/ERD*.md
```

**Maintenance rule:** a new requirement goes in the file that owns its domain, and any new enumeration value goes in §2 of *this* file first (`ERD.md` §11.3 check 4). Never duplicate an enumeration into a domain file.

---

## 1. Purpose, scope & how to read

### 1.1 What this document is for

PRD.md states *what* the product does and *why*. ARCHITECTURE.md states *how* the system is built. Neither states **what must be true for a capability to be accepted as done, and which test proves it.** This document does.

Every capability here has a stable identifier, a source reference, explicit behaviour including error and edge paths, and objectively verifiable acceptance criteria. §10's traceability matrices prove that all 46 mockup screens and every PRD section map to at least one requirement — a screen with no requirement is a visible hole, not a silent omission.

This document is written to be **self-sufficient for implementation**: field-level validation (§5), API contracts (§6), and complete enumerations (§2) are inline, so a screen can be built without opening the other two documents.

### 1.2 Identifier scheme

| Prefix | Meaning |
|---|---|
| `FR-<DOMAIN>-<nnn>` | Functional requirement, e.g. `FR-VER-014` |
| `NFR-<CLASS>-<nnn>` | Non-functional requirement, e.g. `NFR-PRIV-002` |
| `EC-<nnn>` | Edge case requirement (§9) |
| `AC-<n>` | Acceptance criterion, scoped to its parent requirement |

Identifiers are **permanent**. A withdrawn requirement is marked `WITHDRAWN` with a reason; its number is never reused.

**Domains:** `AUTH` `ONB` `DOC` `VER` `VPROF` `DISC` `REL` `MSG` `DSP` `TRUST` `NOTIF` `ADM` `DEMO` `AUDIT` `RPT` `SET`
(`DEMO` exists only in the v3.0 demo build — it specifies the Demo Control page that stands in for the admin console, and is deleted at U-16.)
**NFR classes:** `PERF` `SEC` `PRIV` `RESP` `A11Y` `AVAIL` `OBS` `COMP` `DATA`

### 1.3 Priority (MoSCoW)

| Priority | Meaning |
|---|---|
| **Must** | v1 does not ship without it. |
| **Should** | Significant value; may slip one release with explicit sign-off. |
| **Could** | Desirable; first to be cut under pressure. |
| **Won't-v1** | Deliberately excluded. Recorded so the exclusion reads as a decision, not an oversight. |

### 1.4 Acceptance criteria conventions

ACs are written `GIVEN <precondition> WHEN <action> THEN <observable outcome>`. Every AC must be objectively checkable — an assertion a test can make or a reviewer can observe. Phrases like "works correctly", "is fast", or "handles errors gracefully" are defects in this document, not requirements.

Where an AC asserts a negative ("must not be possible"), it is testable by attempting the action and asserting failure. Negative ACs are used deliberately for the privacy boundary and forbidden state transitions.

### 1.5 Provisional requirements

Requirements marked **`PROVISIONAL`** implement a decision that has not received product sign-off (see §12). They are specified to a definite bar so they are buildable and testable, and so revision is a bounded change rather than a discovery.

### 1.6 Out of scope for v1

| ID | Exclusion | Rationale |
|---|---|---|
| `FR-SCOPE-001` | Payments, invoicing, escrow | Won't-v1. No mockup depicts them; the platform mediates trust and communication, not transactions. |
| `FR-SCOPE-002` | Order / shipment management | Won't-v1. Drives the `FR-TRUST-004` design specifically to avoid requiring it. |
| `FR-SCOPE-003` | Public unauthenticated vendor browsing | Won't-v1. Discovery requires a buyer account. Share links (`FR-VPROF-012`) are the only unauthenticated view. |
| `FR-SCOPE-004` | Staff impersonation ("view as vendor") | Won't-v1. Creates a hole in the privacy boundary and an audit ambiguity. |
| `FR-SCOPE-005` | Public / partner API | Won't-v1. Boundary defined in ARCHITECTURE.md §21.4. |
| `FR-SCOPE-006` | Vendor-initiated outreach to buyers | Won't-v1. Vendors reply; buyers initiate (`FR-MSG-003`). |
| `FR-SCOPE-007` | Mobile-native apps | Won't-v1. One responsive web codebase (§8 `NFR-RESP-*`). |
| `FR-SCOPE-008` | Locales other than English | Won't-v1. Extraction infrastructure required from day one (`NFR-DATA-008`). |

### 1.7 Demo-build scope (v3.0)

This release targets **a working demo for a handful of users at ₹0 recurring cost** (ARCHITECTURE.md §1 P10–P11). Requirements below are unchanged in *intent*; where the demo satisfies one differently, the requirement says so inline and names its upgrade ID (U-n, ARCHITECTURE.md §30).

**v3.0 narrows the build to the vendor and buyer flows.** The admin console and the notification system are not built. Everything the vendor and buyer flows *depend on* from the platform team — a document rejected with a reason, a vendor approved, a dispute decided — still happens, but from a single hidden **Demo Control** page (§4.12b, ARCHITECTURE.md §17.0).

| ID | Demo exclusion | Requirement status | Restored by |
|---|---|---|---|
| `FR-SCOPE-009` | **Real verification-provider integrations.** All KYC and penny-drop calls are served by a deterministic mock. | `FR-VER-004/005/007` fully implemented against the mock interface | U-2 |
| `FR-SCOPE-010` | **SMS on any channel.** No transactional SMS, no phone OTP. | `FR-AUTH-007` deferred; `FR-NOTIF-005` withdrawn | U-7 |
| `FR-SCOPE-012` | **Real antivirus scanning.** Stub marks files clean. | `FR-DOC-003` state machine implemented, scanner stubbed | U-11 |
| `FR-SCOPE-013` | **WORM audit retention.** | `FR-AUDIT-004` deferred; `FR-AUDIT-001/002/007` unchanged | U-4 |
| `FR-SCOPE-015` | **Push realtime.** Polling replaces SSE. | `FR-MSG-006`, `FR-VER-009` retimed to 5s | U-3 |
| `FR-SCOPE-016` | **Penetration test, DPDP workstream, formal IR runbook.** | `NFR-SEC-011`, `NFR-COMP-002` deferred — no personal data exists | U-9, U-10 |
| `FR-SCOPE-017` | **The admin console (A0–A9).** Replaced by the Demo Control page (`FR-DEMO-001`–`005`). | `FR-ADM-001`–`007` deferred; `FR-AUTH-009`–`011` deferred; `FR-AUDIT-005/006` deferred; `FR-RPT-001`–`006` deferred; `FR-SET-003`–`007` deferred. **`FR-VER-013/014/015` and `FR-DSP-010` keep every behaviour and every AC — the actor and the surface change, the rule does not.** | U-16 |
| `FR-SCOPE-018` | **The notification system.** No email, no SMS, no in-app notification centre, no `sent_emails` sink or viewer. | `FR-NOTIF-001`–`007` deferred; `FR-NOTIF-008` renders and persists preferences without enforcing them; `FR-MSG-007` unread badges **built** | U-17 |
| ~~`FR-SCOPE-011`~~ | ~~Outbound email transmission (rendered to a sink)~~ | **Superseded by `FR-SCOPE-018`** — the demo has no email channel at all | U-7 |
| ~~`FR-SCOPE-014`~~ | ~~Separate admin deployment~~ | **Superseded by `FR-SCOPE-017`** — there is no admin console to deploy | U-1, then U-16 |

**Why the reduction is safe.** Every notification in `FR-NOTIF-001` had an in-app counterpart on a polled screen — V5 for verification, the thread for messages, the dispute detail for disputes. A demo never leaves the platform, so the off-platform channel carries no demo weight. And the admin console's *decisions* are what the vendor and buyer flows react to, not its dashboards: Demo Control issues the same decisions under the same rules and writes the same audit entries.

**What the reduction does not touch:** the buyer-privacy boundary (§8.1), the no-auto-approve rule (`FR-VER-014`), role-based access control, tenant isolation, accessibility, and synthetic-data-only.

**Hard constraint:** the demo processes **synthetic data only**. Every deferral above is justified by that and by nothing else. `NFR-COMP-005` makes it testable.

**Reading a deferred requirement.** A requirement marked **`DEFERRED IN DEMO`** is not built in v3.0 and is not a release gate. It keeps its identifier, its behaviour and its ACs so restoration is a build, not a re-specification. Where a deferred requirement has demo-specific behaviour, that behaviour is stated under **Demo behaviour** with `AC-D*` criteria, which *are* gates.

---

## 2. Canonical enumerations

**This section is the single source of truth.** Any value used in code, copy, database enum, or test fixture must appear here. A value present in the schema but absent here — or vice versa — is a defect (verification step 4, §11.3).

### 2.1 Vendor categories (16)

| Code | Display label | Example descriptors (UI subtitle) |
|---|---|---|
| `full_package` | Full-package manufacturer | Knitwear · Wovenwear · Activewear |
| `cmt_jobwork` | CMT / job-work unit | Cut & sew · Trimming · Finishing |
| `fabric_mill` | Fabric mill | Weaving · Knitting · Yarn dyeing |
| `printing_dyeing` | Printing / embroidery / dyeing | Screen print · Digital print · Embroidery |
| `trims_packaging` | Trims & packaging supplier | Labels & tags · Buttons & zips · Cartons |
| `design_odm` | Design studio / ODM | Pattern making · Tech packs · Sampling |
| `exporter` | Exporter / trading house | FOB export · Buying house · Merchandising |
| `ladies_apparel` | Ladies apparel | Dresses · Ethnicwear · Loungewear |
| `menswear` | Menswear | Shirts · Trousers · Denim |
| `kidswear` | Kidswear | Casual · Ethnic · School uniforms |
| `ethnicwear` | Sarees, lehenga & ethnicwear | Bridal wear · Silk sarees · Salwar suits |
| `sportswear` | Sportswear & activewear | Performance wear · Compression · Teamwear |
| `winterwear` | Winter wear & outerwear | Jackets · Sweaters · Thermals |
| `leather_goods` | Leather goods & accessories | Belts · Bags · Footwear |
| `home_textiles` | Home textiles | Bedding · Curtains · Towels |
| `industrial_safety` | Industrial & safety wear | Uniforms · High-visibility · Workwear |

### 2.2 Document types (13)

| Code | Display label | Default requirement | Expires? |
|---|---|---|---|
| `gst_certificate` | GST registration certificate | Required (all) | No |
| `pan_card` | PAN card | Required (all) | No |
| `coi_mca` | Certificate of Incorporation | Required (incorporated entities) | No |
| `udyam_msme` | Udyam / MSME certificate | Optional | Yes |
| `factory_license` | Factory / trade license | Required (manufacturing categories) | Yes |
| `iec_code` | IEC code | Required (`exporter`) | No |
| `cancelled_cheque` | Cancelled cheque | Required (all) | No |
| `address_proof` | Address proof | Required (all) | No |
| `epfo_esic` | EPFO / ESIC compliance | Required (all) | No |
| `itr_ack` | ITR acknowledgements | Optional | No |
| `sedex_smeta` | SEDEX (SMETA) audit | Optional | Yes |
| `iso_9001` | ISO 9001 certification | Optional | Yes |
| `other` | Other supporting document | Optional | Optional |

"Required (all)" is the baseline set; the effective set per vendor is resolved by `FR-VER-001` from admin-configured category rules.

### 2.3 Verification check types (11)

| Code | Display label | Mode | Provider / source |
|---|---|---|---|
| `gstin` | GSTIN | automatic | GST Network |
| `pan` | PAN | automatic | Income Tax / NSDL |
| `mca_cin` | Certificate of Incorporation | automatic | MCA |
| `bank_penny_drop` | Bank account | automatic | Payments provider (₹1 penny-drop) |
| `udyam` | Udyam / MSME status | automatic | Udyam registry |
| `epfo_esic` | EPFO / ESIC compliance | manual | Platform team |
| `address_proof` | Address proof | manual | Platform team |
| `factory_license` | Factory / trade license | manual | Platform team |
| `iec` | IEC code | manual | Platform team |
| `sedex` | SEDEX (SMETA) audit | manual | Platform team |
| `iso_9001` | ISO 9001 certification | manual | Platform team |

### 2.4 Status enumerations

**`companies.account_type`** — `vendor` · `buyer` (mutually exclusive, immutable)
**`companies.status`** — `active` · `deactivated`
**`users.status`** — `invited` · `active` · `suspended`
**`staff_users.status`** — `invited` · `active` · `disabled`

**`documents.status`**

| Code | Vendor-facing label | Admin-facing label |
|---|---|---|
| `not_uploaded` | Not uploaded | Not uploaded |
| `uploaded` | Uploaded | Awaiting review |
| `in_review` | In review | In your queue |
| `verified` | Verified | Verified |
| `awaiting_reupload` | Needs re-upload | Awaiting re-upload |
| `rejected` | Rejected | Rejected |
| `expired` | Expired | Expired |

**`verification_checks.status`** — `pending` · `in_progress` · `verified` · `failed` · `skipped` · `awaiting_reupload`

| Code | Vendor-facing label (V5/MV2) | Admin-facing label (A3) |
|---|---|---|
| `pending` | Not started | Queued |
| `in_progress` | In progress | In your queue |
| `verified` | Verified | Auto-verified *(mode=automatic)* / Verified *(mode=manual)* |
| `failed` | Action needed | Failed |
| `skipped` | Skipped | Skipped |
| `awaiting_reupload` | Re-upload | Awaiting re-upload |

**`verification_cases.status`** — `new_submission` · `manual_review` · `approved` · `rejected`

| Code | Vendor-facing label | Admin queue tab |
|---|---|---|
| `new_submission` | Verifying your documents | New submissions |
| `manual_review` | Verifying your documents | Manual review needed |
| `approved` | Verified | Approved |
| `rejected` | Verification unsuccessful | Rejected |

Vendors see one label for both in-flight states deliberately — the internal routing distinction is not the vendor's concern and exposing it invites "why am I still in manual review" support load.

**`disputes.status`** — `awaiting_vendor_response` · `ready_for_decision` · `resolved`
**`disputes.outcome`** — `buyer_favour` · `vendor_favour` · `partial` · `no_action` · *(null while unresolved)*
**`disputes.category`** — `quality` · `delivery` · `payment`

**Dispute label mapping (authoritative — resolves the PRD §12 #8 mismatch):**

| status | outcome | Buyer sees | Vendor sees | Admin sees |
|---|---|---|---|---|
| `awaiting_vendor_response` | — | Admin reviewing | Response needed | Awaiting vendor |
| `ready_for_decision` | — | Admin reviewing | Admin reviewing | Ready for decision |
| `resolved` | `buyer_favour` | Resolved — in your favour | Resolved — credit or re-work required | Resolved |
| `resolved` | `vendor_favour` | Closed — no action | Resolved — claim dismissed | Resolved |
| `resolved` | `partial` | Resolved — partial resolution | Resolved — partial resolution | Resolved |
| `resolved` | `no_action` | Closed — no action | Closed — no action | Resolved |

**`portfolio_items.kind`** — `photo` · `catalogue`
**`work_history.status`** — `completed` · `in_progress` (derived: `in_progress` when `ended_on IS NULL`)
**`scan_status`** — `pending` · `clean` · `infected` · `error`
**`notifications.channel`** — `email` · `sms` · `in_app`
**`notifications.status`** — `queued` · `sent` · `failed` · `suppressed`

### 2.5 Roles

**Vendor company roles (5)** — `owner` · `admin` · `merchandiser` · `finance` · `viewer`
**Buyer company roles (3 of the same enum in use)** — `owner` · `admin` · `viewer`
**Platform staff roles (4)** — `super_admin` · `verification_reviewer` · `dispute_mediator` · `read_only`

### 2.6 Other enumerations

**`entity_type`** — `proprietorship` · `partnership` · `llp` · `private_limited` · `public_limited` · `opc` · `huf` · `trust` · `society`
**`employee_band`** — `1-10` · `11-50` · `51-120` · `120-250` · `250-500` · `500+`
**`turnover_band`** — `<₹1 crore` · `₹1–5 crore` · `₹5–25 crore` · `₹25–100 crore` · `₹100+ crore`
**`moq_unit` / `capacity_unit`** — `pcs` · `yds` · `units` · `kg` · `sets`
**`external_links.kind`** — `website` · `instagram` · `linkedin` · `behance` · `whatsapp` · `custom`
**`dispute_events.kind`** — `raised` · `assigned` · `vendor_responded` · `buyer_added_record` · `vendor_added_record` · `admin_messaged` · `decided` · `withdrawn` · `response_window_lapsed`
**`audit_entries.actor_type`** — `user` · `staff` · `system` · `demo_control`
 — `demo_control` exists only in the v3.0 demo (`FR-DEMO-002`) and is deliberately distinct from `system`: an operator's decision must never read back as an automatic one. It is retired at U-16, when `staff` takes over those entries. Historic rows keep the value.

### 2.7 Status tone mapping (UI)

A single `statusTone(status)` function drives every badge in both themes, so the vendor, buyer, and admin renderings of one state can never diverge visually.

| Tone | Applied to | Industry theme | Editorial theme |
|---|---|---|---|
| `positive` | `verified`, `approved`, `resolved`, `active`, `clean` | `--accent-tint` bg / `--accent-deep` text | `--success` text |
| `progress` | `in_progress`, `in_review`, `manual_review`, `new_submission`, `ready_for_decision` | outlined `--accent-ink` | neutral chip + clock icon |
| `attention` | `awaiting_reupload`, `failed`, `rejected`, `expired`, `infected` | `--alert` bg / inverse text | dark chip |
| `neutral` | `skipped`, `not_uploaded`, `no_action`, `deactivated` | `#f5f5f8` bg / muted text | muted chip |

---

---

## 11. Definition of Done & release gates

### 11.1 Per-requirement Definition of Done

A requirement is Done when all of the following hold:

1. Every AC has an automated test, or a documented manual test where automation is impractical (device-specific behaviour).
2. All six screen states (`FR-XC-001`) are implemented for any surface it touches.
3. Authorization is enforced server-side and covered by a negative test for each role denied the action.
4. Error paths return typed codes from §6.1 with the user-facing copy specified in §5.
5. Any state transition it performs writes an audit entry.
6. Accessibility: zero critical axe violations on the affected routes; keyboard path verified.
7. Responsive behaviour verified at 390px, 768px and 1440px.
8. Copy matches the mockups verbatim where the mockups specify it.
9. Observability: relevant business metrics emitted; failures traceable by request id.

### 11.2 Release gates (all blocking)

| Gate | Criterion |
|---|---|
| **Privacy** | E2E journey 7 passes — a buyer session is denied document access at all four layers. Non-negotiable, and unchanged by the v3.0 reduction. |
| **Human approval** | E2E journey 5 passes — no code path reaches `approved` without an attributed operator action (`FR-VER-014` AC-6, `FR-DEMO-004` AC-4). **This is the other core claim, and v3.0 gates it explicitly.** |
| **Audit integrity** | Append-only holds: `UPDATE`/`DELETE` fail by both grants and trigger (`FR-AUDIT-002`), and every transition in a full seeded journey has an attributed entry (`FR-AUDIT-001` AC-D1). *Hash chain deferred to U-4; WORM export to U-4/U-16.* |
| **Demo Control isolation** | The route and its procedures are absent from a production build and unreachable from any marketplace session (`FR-ADM-001` AC-D1/D2). |
| **Notification silence** | The `notifications` table is empty after a full seeded journey (`FR-NOTIF-001` AC-D1) — a half-restored pipeline cannot pass unnoticed. |
| **Accessibility** | Zero critical axe violations across all routes, both themes. Demo Control is exempt (keyboard-operable only). |
| **Performance** | All `NFR-PERF-*` budgets met in CI. |
| **Security** | No known critical dependency vulnerabilities. *Demo:* penetration test deferred (U-10) — **this gate hardens before any real data is accepted.** |
| **Coverage** | `src/core` ≥90% unit coverage; all 8 E2E journeys green. |
| **Traceability** | Zero unmapped screens in §10.1; zero PRD sections unmapped in §10.2; every deferred requirement names its upgrade ID. |
| **Data** | *Demo:* `pnpm seed` reproduces a complete demo dataset from empty, and `FR-DEMO-005` reset returns to it cleanly. Backup-restore rehearsal applies from U-15. |
| **Demo integrity** | `NFR-COMP-005` holds: synthetic-data banner present, no real records in any environment. |
| **Boot safety** | Application refuses to start on invalid config, or with `DEMO_CONTROL_SECRET` unset in a demo build (`FR-DEMO-002` AC-4). *(The DLT-template assertion returns with SMS at U-7.)* |

### 11.3 Document maintenance

This ERD is maintained alongside the code. Verification checks to run whenever it changes:

1. All 46 screen IDs appear in §10.1, each with a `v3.0` disposition.
2. Every PRD section appears in §10.2.
3. All 40 `EC-*` entries carry at least one AC.
4. Every enumeration value in §2 matches the database schema enums in ARCHITECTURE.md §5; discrepancies are defects.
5. No duplicate requirement identifiers; no dangling cross-references.
6. Every `FR-DSP-*` and `FR-MSG-*` has an opposite-actor counterpart.
7. No AC uses subjective language ("works correctly", "is fast", "handles errors gracefully").
8. **Every requirement marked `DEFERRED IN DEMO` or `PARTIAL IN DEMO` names its `FR-SCOPE-*` and its upgrade ID**, and every `FR-SCOPE-*` in §1.7 is referenced by at least one requirement.
9. **Every `AC-D*` is a live gate and every `*(on restoration)*` AC is not** — an AC that is neither is a defect, because it will silently be tested for behaviour that does not exist or skipped for behaviour that does.

---

## 12. Open items requiring product sign-off

These implement a specific decision without product confirmation. Each is built to a definite bar; revision is bounded.

| ID | Item | Current decision | Requirement | Impact if changed |
|---|---|---|---|---|
| **OI-1** | **On-time delivery data source.** No order-management system exists, yet this is 20% of the trust score. | Derived from buyer-confirmed work-history entries with a neutral 60% baseline below 3 confirmations. | `FR-TRUST-004` | Medium. Isolated to one scoring function plus one confirmation flow. Alternative sources (self-declared, buyer survey, imported logistics data) would need a new data path. |
| **OI-2** | **Buyer authentication options.** B1 shows Google SSO only. | Buyers get the same options as vendors, including email + password. | `FR-AUTH-003` | Low. Removing the password field is a form change. |
| **OI-3** | **Dispute visibility asymmetry.** Buyers see *that* the vendor responded but not the text — unusual for mediation. | Implemented as designed in the mockups, via per-event visibility flags. | `FR-DSP-009`, `NFR-PRIV-006` | Low by construction. Flags-based design makes reversal a policy change, not a rewrite. |
| **OI-4** | **Recommend UX.** Named as an action and a trust-score input, but no screen exists. | Binary endorsement with optional note, requires a managed relationship, revocable, no public review text. | `FR-REL-006` | Medium. A numeric rating or public testimonial would change both the data model and the score computation. |
| **OI-5** | **Discovery ranking transparency.** Weights are invented; no paid placement assumed. | Published weighted formula with a verified-vendor floor and a buyer-facing help link. | `FR-DISC-003` | Low. Weights are configuration. Introducing paid placement would require labelling and disclosure. |
| **OI-6** | **Vendor dispute screens.** Required by the state machine, absent from the mockups. | Mirrors B7/B8 in the Industry theme. | `FR-DSP-004` | Low effort, but **the only remaining design blocker — needed before Phase 5.** v3.0 raises its weight: with the admin console gone, the dispute lifecycle's demo value rests entirely on the two marketplace sides. |
| **OI-7** | **Buyer settings screen.** Referenced in the B2 navigation, never mocked. | Mirrors V10 minus vendor-specific sections. | `FR-SET-001`, `FR-AUTH-041` | Low. |
| **OI-8** | ~~**Email verification screen.**~~ **Closed for v3.0.** | Deferred with the email channel (`FR-SCOPE-018`); sign-up auto-verifies and the gate stays live in code. Returns at U-17. | `FR-AUTH-006` | None now. Reopens with U-17. |

**v3.0 note:** `OI-1`, `OI-4` and `OI-5` are unaffected by the scope reduction — they concern trust score and discovery, both fully built. `OI-3` (dispute visibility asymmetry) becomes *more* visible, not less: with mediation collapsed into Demo Control, the operator can now show both sides and the buyer's restricted view on one screen, which is the clearest test this decision has had.

### Resolved from PRD §12

| PRD OQ | Resolution |
|---|---|
| #1 Email verification | `FR-AUTH-006` — gates verification submission, not onboarding progress. |
| #2 Buyer auth | `FR-AUTH-003` (OI-2). |
| #3 Ranking | `FR-DISC-003` (OI-5). |
| #4 Recommend flow | `FR-REL-006` (OI-4). |
| #5 On-time delivery | `FR-TRUST-004` (OI-1). |
| #6 Trust score breakdown | `FR-TRUST-001` — one model, three densities. |
| #7 Buyer roles | `FR-AUTH-041`. |
| #8 Dispute label mismatch | §2.4 mapping table. |
| #9 `/working-with` URL | §10.1 — retained as mocked. |
| #10 Dual-role companies | `FR-AUTH-004` — trigger-enforced exclusivity. |







