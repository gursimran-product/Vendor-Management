# TrustBridge ERD — Verification engine & Demo Control

**Status:** v3.0 — demo build, vendor + buyer scope
**Parent:** [`ERD.md`](./ERD.md) — scope, canonical enumerations (§2), Definition of Done and release gates (§11), open items (§12)

> The VER requirement family (§4.4) and the demo-only DEMO family (§4.12b), plus Demo Control field validation (§5.7b).
>
> **Load this file when:** building the verification state machine, mock providers, check execution, or Demo Control — all of Phase 2, plus T-5.6.
>
> **You almost always also need `ERD.md`** — it holds the enumerations every requirement here references. Do not load the other `ERD-*.md` files unless the task spans them.

---

### 4.4 VER — verification

#### FR-VER-001 — Effective requirement resolution
**Priority:** Must · **Source:** PRD §6.1, §9.9 · **Arch:** §9.1

**Behaviour:** The set of required checks for a vendor is a pure function of their categories and the admin-configured `category_document_rules`:

```
required = baseline{gstin, pan, bank_penny_drop, address_proof, epfo_esic}
         ∪ rules[category] for each selected category
         ∖ optional checks the vendor declared inapplicable (e.g. udyam "not registered")
```

The result is the denominator in "N of M checks complete" on V5/MV2 and "N / M checks" on A3.

**AC-1** GIVEN a vendor with only `design_odm` THEN the required set excludes `factory_license` and `iec`.
**AC-2** GIVEN a vendor with `exporter` THEN the required set includes `iec`.
**AC-3** GIVEN a vendor with `full_package` and `exporter` THEN the required set is the union of both rules with no duplicates.
**AC-4** GIVEN the vendor declares no Udyam registration THEN `udyam` is `skipped` and excluded from the denominator.
**AC-5** The function is unit-tested against all 16 single-category cases and a representative sample of multi-category combinations.

#### FR-VER-002 — Requirement snapshot at submission
**Priority:** Must · **Arch:** §5.2, §17.1 · **Edge:** EC-019

**Behaviour:** `verification_cases.required_check_count` is written at submission from the rules in force at that moment. A subsequent admin change to `category_document_rules` does not retroactively alter an in-flight or decided case.

**AC-1** GIVEN a case submitted requiring 7 checks WHEN an admin adds an 8th requirement to that category THEN the in-flight case still shows "of 7".
**AC-2** GIVEN the same rule change WHEN a new vendor submits THEN their case shows "of 8".

#### FR-VER-003 — Submission creates the case and enqueues automated checks
**Priority:** Must · **Source:** PRD §6.2 · **Arch:** §9.2

**Behaviour:** In one transaction: create `verification_cases` with status `new_submission`, snapshot the requirement count, create one `verification_checks` row per requirement, and compute `sla_due_at = now + target_review_hours` against the IST business calendar. One idempotent job is enqueued per automatic check, keyed `verify:{case_id}:{check_type}`.

**AC-1** GIVEN submission succeeds THEN exactly one check row exists per required check.
**AC-2** GIVEN the transaction fails at any point THEN no case, no check rows, and no enqueued jobs persist.
**AC-3** GIVEN "Submit for verification" is double-clicked THEN exactly one case exists (EC-006).
**AC-4** GIVEN submission at 17:00 IST Friday with an 8-hour SLA THEN `sla_due_at` falls on the next business day, not Saturday.

#### FR-VER-004 — Automated check execution
**Priority:** Must · **Source:** PRD §6.1 · **Arch:** §9.3

**Behaviour:** Each automated check calls its configured provider through a common adapter returning one of three outcomes: `verified`, `failed` (with a typed reason), or `indeterminate`. **`indeterminate` routes the check to manual review rather than failing the vendor.** Provider raw responses are persisted for audit and are never returned to any marketplace client.

> **Demo (`FR-SCOPE-009`, restored by U-2):** the configured provider is `MockVerificationProvider`, which implements the identical interface and selects outcomes from patterns in the submitted identifier (ARCHITECTURE.md §9.3). Every AC below is testable against it — and every failure path in `FR-VER-005` becomes reproducible on demand, which a real provider cannot offer. Latency is configurable so in-progress states are visible.

**AC-1** GIVEN a provider returns a valid GSTIN with a matching legal name THEN the check becomes `verified` with the identifier and source recorded.
**AC-2** GIVEN a provider is unreachable after all retries THEN the check becomes `in_progress` with mode escalated to manual, and A3 shows "automated check unavailable — verify manually".
**AC-3** GIVEN any provider response THEN no field of that raw response appears in any vendor- or buyer-facing API payload.
**AC-4** GIVEN a check job is redelivered THEN no duplicate provider call is made and the result is unchanged.

#### FR-VER-005 — Automated check failure taxonomy
**Priority:** Must · **Arch:** §9.4

**Behaviour:** Typed failure reasons drive distinct UI and workflow:

| Reason | Outcome | Vendor sees | Reviewer sees |
|---|---|---|---|
| `name_mismatch` | failed | "Details need review" | Both strings, with a likely-match/clear-mismatch classification |
| `status_inactive` (GSTIN cancelled/suspended) | failed | "GST registration appears inactive" | Blocks approval — genuine compliance failure |
| `not_found` | failed | "We couldn't find this record" | Registry returned no match |
| `beneficiary_name_mismatch` | failed | "Bank account name doesn't match" | Bank-returned name (staff only) |
| `account_invalid` (closed / bad IFSC) | failed | Bank's reason, prompting correction | Re-entry, not re-upload |
| `already_expired` | failed | "This certificate expired on <date>" | — |
| `provider_unavailable` | indeterminate | "In progress" | "Verify manually" |
| `rate_limited` | indeterminate | "In progress" | "Verify manually" |

Name comparison normalises case, punctuation, and legal-form abbreviations ("Pvt Ltd" ≡ "Private Limited"), then applies Levenshtein ≤ 2 plus token-set ratio to classify likely-match versus clear mismatch.

**AC-1** GIVEN registry name "MERIDIAN APPAREL WORKS PRIVATE LIMITED" and submitted "Meridian Apparel Works Pvt Ltd" THEN the comparison classifies as likely-match, not clear mismatch (EC-012).
**AC-2** GIVEN a cancelled GSTIN THEN case approval is blocked until the check is resolved.
**AC-3** GIVEN `beneficiary_name_mismatch` THEN the bank-returned name is visible to staff only and appears in no vendor-facing payload.
**AC-4** GIVEN any `failed` reason THEN the vendor-facing message never exposes provider internals or raw response text.

#### FR-VER-006 — Provider resilience
**Priority:** Must · **Arch:** §9.4, P8

**Behaviour:** Retries: 5 attempts, exponential backoff with jitter (30s → 8m). Per-provider token-bucket rate limiting in Redis. Circuit breaker opens at ≥50% failures over 5 minutes, holds 2 minutes, and raises an ops alert. Vendor-visible status during any of this remains "In progress" — never an error the vendor cannot act on.

**AC-1** GIVEN a provider returning 503 THEN 5 attempts are made with increasing delays before escalation to manual.
**AC-2** GIVEN the circuit is open THEN no provider calls are made, queued checks wait, and an alert fires.
**AC-3** GIVEN provider degradation of any kind THEN the vendor-facing V5 row shows "In progress" and no error state.

#### FR-VER-007 — Bank penny-drop verification
**Priority:** Must · **Source:** PRD §6.1 · **Arch:** §9.4 · **Edge:** EC-016

**Behaviour:** A ₹1 credit is initiated with an idempotency key; the beneficiary name returned by the bank is matched against the registered legal name. Pending results are polled with backoff up to 48 hours, then escalated to manual. Reconciliation matches any charge lacking a callback by provider reference. The ₹1 is never charged twice for one bank record.

> **Demo (`FR-SCOPE-009`):** **no money moves.** The mock records a `₹1 credited` event and derives the outcome from the account-number pattern, including an async case (`…5555`) that stays pending for 30s before verifying, so the polling path is exercised. Idempotency and reconciliation logic are real and tested; only the payment rail is absent.

**AC-1** GIVEN a penny-drop job is redelivered THEN the provider is called with the same idempotency key and no second ₹1 is charged.
**AC-2** GIVEN no callback within 48h THEN the check becomes `indeterminate` and is queued for manual review.
**AC-3** GIVEN a charge succeeded but no callback arrived THEN reconciliation resolves it by provider reference without re-charging.
**AC-4** GIVEN the vendor corrects their account number THEN a new penny-drop is initiated with a new idempotency key.

#### FR-VER-008 — Automated checks never auto-approve
**Priority:** Must · **Source:** PRD §6.2 · **Arch:** §6.1, P3

**Behaviour:** When all automated checks settle, the case transitions `new_submission → manual_review`. There is **no** `new_submission → approved` transition in the state machine. A human decision is always recorded with an actor.

**AC-1** GIVEN all automated checks return `verified` THEN the case status is `manual_review`, not `approved`.
**AC-2** GIVEN a direct attempt to transition `new_submission → approved` via the domain API THEN `InvalidTransitionError` is raised (negative AC).
**AC-3** GIVEN any approved case THEN `decided_by` references a real staff user, never `system`.

#### FR-VER-009 — Vendor-facing verification status page
**Priority:** Must · **Source:** PRD §7.3 · **Screens:** V5, MV2

**Behaviour:** Shows "N of M checks complete" with a progress bar, a live-update assurance banner, and one row per check with label, source/detail line, and status chip per §2.4. Failed checks requiring vendor action render a prominent action control with the reason verbatim. Footer offers "Continue setting up your profile". The page is reachable at any time from the sidebar, whose "Verification" item carries a badge counting actionable items.

**AC-1** GIVEN 5 of 7 checks verified THEN the header reads "5 of 7 checks complete" and the bar is ~71% filled.
**AC-2** GIVEN an `awaiting_reupload` check THEN the row shows the rejection reason verbatim and a re-upload control.
**AC-3** GIVEN a `skipped` check THEN it is shown with its reason and excluded from the denominator.
**AC-4** GIVEN a check status changes server-side THEN the open page reflects it within 5 seconds without a manual refresh. *(Demo: satisfied by 5s focus-gated polling, `FR-SCOPE-015`.)*
**AC-5** The sidebar badge count equals the number of checks in `awaiting_reupload` or `failed`.

#### FR-VER-010 — Verification is non-blocking
**Priority:** Must · **Source:** PRD §7.3

**Behaviour:** A vendor with an in-flight case has full access to profile building, portfolio, documents, settings, and messages. Only publication to buyers is gated on approval.

**AC-1** GIVEN a case in `new_submission` THEN portfolio and profile editing are fully available.
**AC-2** GIVEN an unapproved vendor THEN they do not appear in any buyer discovery result.
**AC-3** GIVEN an unapproved vendor's profile page THEN a non-dismissible banner states buyers cannot see it yet and links to the verification status page.

#### FR-VER-011 — Admin verification queue
**Priority:** Must · **DEFERRED IN DEMO** (`FR-SCOPE-017`, restored at U-16) · **Source:** PRD §9.4 · **Screens:** A2

> **Demo behaviour:** Demo Control renders a flat, unfiltered vendor list with case status and `N/M` check progress (`FR-DEMO-001`) — enough to pick a vendor to act on. Tabs, live counts, keyset pagination, search and cross-reviewer live updates are not built; with one operator and a seeded dataset they solve a problem the demo does not have.

**Behaviour:** Tabs with live counts: All, New submissions, Manual review needed, Approved, Rejected. Columns: Vendor, Category, Submitted, Auto-checks progress ("4 / 4 passed", "2 / 4 pending", "1 / 4 failed"), Status, Review action. Keyset paginated. Live updates via the staff queue channel so two reviewers do not collide.

**AC-1** GIVEN tab counts render THEN each equals the count of cases in the corresponding status.
**AC-2** GIVEN the auto-checks column THEN it reports counts of automated checks only, independent of the overall case status.
**AC-3** GIVEN another reviewer claims a case THEN the open queue reflects the assignment within 5 seconds.
**AC-4** GIVEN the queue is empty for a tab THEN a defined empty state renders (§7.2).

#### FR-VER-012 — Case assignment
**Priority:** Must · **DEFERRED IN DEMO** (`FR-SCOPE-017`, restored at U-16) · **Arch:** §9.5

> **Demo behaviour:** not applicable — there is no staff pool to assign to. `verification_cases.assigned_staff_id` exists in the schema and stays null. Nothing in the vendor or buyer surface reads it.

**Behaviour:** New cases are auto-assigned round-robin among active `verification_reviewer` and `super_admin` staff, weighted by open-case count. A case may be manually claimed or reassigned. `assigned_staff_id IS NULL` surfaces in the admin attention feed as "no reviewer assigned".

**AC-1** GIVEN three active reviewers with 2, 5 and 9 open cases THEN the next case is assigned to the reviewer with 2.
**AC-2** GIVEN no active reviewers THEN the case remains unassigned and appears in the attention feed.
**AC-3** GIVEN a reviewer is disabled with open assigned cases THEN those cases return to unassigned and appear in the attention feed.

#### FR-VER-013 — Per-document review actions
**Priority:** Must · **BUILT IN DEMO from Demo Control** (`FR-DEMO-003`) · **Source:** PRD §9.4 · **Screens:** A3 → Demo Control

**Behaviour:** Each checklist row offers, per its state: View file, Verify, Reject, Request re-submission, Message vendor. Reject and Request re-submission require a reason string, which is surfaced verbatim to the vendor. Every action writes an audit entry attributed to the acting staff member.

> **Demo delta:** the actions, the reason requirement and the verbatim-to-vendor guarantee are unchanged; only the surface and the actor change — Demo Control instead of A3, `demo-control` instead of a named reviewer. "Message vendor" is not offered (it needs a staff→vendor thread, and no staff identity exists); the reason string is the channel by which the platform team speaks to the vendor in v3.0. **This requirement carries the demo's single most important moment** — a rejection the vendor then answers with a re-upload.

**AC-1** GIVEN Reject is chosen with an empty reason THEN submission is blocked with a validation message.
**AC-2** GIVEN "Request re-submission" with reason "Utility bill image unclear" THEN the vendor sees exactly that string on V5 and V8.
**AC-3** GIVEN any per-document action THEN an audit entry names the actor (`demo-control` in v3.0), the document, and the action.
**AC-4** *(on restoration)* GIVEN a `dispute_mediator` session THEN no per-document action controls are rendered or accepted.

#### FR-VER-014 — Case-level decision: Verify vendor
**Priority:** Must · **BUILT IN DEMO from Demo Control** (`FR-DEMO-004`) · **Source:** PRD §9.4 · **Screens:** A3 → Demo Control · **Arch:** §9.5

> **This is the "a human always approves" invariant** (ARCHITECTURE P3). It is fully enforced in v3.0. The state machine has no `new_submission → approved` or `manual_review → approved`-without-actor edge; approval is an explicit, attributed, audited action taken by an operator on Demo Control. Auto-advance (`FR-DEMO-005`) may settle *checks*; it may never approve a *case*.

**Precondition:** `case.status = manual_review`.
**Behaviour:** "Verify vendor" is enabled only when every required check is `verified` or `skipped`; otherwise it is disabled with a tooltip naming the outstanding checks. On success, in one transaction: case → `approved`, `vendor_profiles.published_at` set, trust score recomputed, audit entry written, vendor notified, discovery caches invalidated.

> **Demo delta:** "vendor notified" becomes "the vendor's V5/V6 reflect approval on their next poll (≤5s)" — there is no notification channel (`FR-SCOPE-018`). Every other effect in the transaction is unchanged.
**Concurrency:** optimistic lock on `verification_cases.version`.

**AC-1** GIVEN 6 of 7 required checks verified WHEN the reviewer opens A3 THEN "Verify vendor" is disabled and the tooltip names the outstanding check.
**AC-2** GIVEN all required checks verified WHEN "Verify vendor" is clicked THEN the case becomes `approved`, `published_at` is set, the trust score is recomputed, and an audit entry exists; the vendor's verification page reflects it within 5 seconds of the next poll.
**AC-6** GIVEN auto-advance is enabled (`FR-DEMO-005`) and every required check has settled WHEN the delay elapses THEN the case remains in `manual_review` and is **not** approved.
**AC-3** GIVEN `case.version` changed since page load WHEN the decision is submitted THEN a 409 with a named-collision message is returned and no write occurs (EC-014).
**AC-4** GIVEN approval succeeds THEN the vendor appears in buyer discovery within 60 seconds.
**AC-5** GIVEN any step of the transaction fails THEN none of the effects persist.

#### FR-VER-015 — Case-level decision: Reject vendor
**Priority:** Must · **BUILT IN DEMO from Demo Control** (`FR-DEMO-004`) · **Source:** PRD §9.4 · **Screens:** A3 → Demo Control

**Behaviour:** Rejection requires a reason. The case becomes `rejected`, the profile is not published, the vendor sees the reason on V5, and a re-submission path is offered. A rejected vendor may correct and resubmit, creating a new case (`rejected → new_submission`).

**AC-1** GIVEN rejection with a reason THEN the vendor sees status "Verification unsuccessful" with the reason and a resubmit action.
**AC-2** GIVEN a rejected vendor resubmits THEN a new case is created and the prior case is retained in history.
**AC-3** GIVEN a rejected vendor THEN they appear in no buyer discovery result and their bookmark cards render as "Verification pending", never disclosing the rejection (EC-026).

#### FR-VER-016 — Periodic re-validation of statutory identifiers
**Priority:** Should · **DEFERRED IN DEMO** (`FR-SCOPE-017` — its only consumer is the admin attention feed; restored at U-16) · **Arch:** §9.6 · **Edge:** EC-017

> **Demo behaviour:** the nightly sweep does not re-validate. The rule it protects — **a status change never silently delists a vendor** — is preserved by construction: no code path in v3.0 can move an approved case out of `approved` without an operator action on Demo Control.

**Behaviour:** Previously verified GSTIN, PAN and CIN are re-validated quarterly. A status change (e.g. GST cancelled after approval) flags the vendor for staff review. It never silently delists.

**AC-1** GIVEN a previously verified GSTIN becomes cancelled WHEN re-validation runs THEN the vendor appears in the admin attention feed.
**AC-2** GIVEN such a change THEN the vendor remains published until a staff member decides otherwise.

#### FR-VER-017 — Certification expiry reminders
**Priority:** Must · **Source:** PRD §6.2, §9.8 · **Arch:** §9.6

**Behaviour:** A nightly job identifies certifications expiring within `cert_expiry_reminder_days` (default 60). These surface in the admin reports table, the admin attention feed, and as a red "expires soon" treatment on the buyer-facing profile. Vendor reminders fire at 60, 30, 7 and 1 days remaining, deduplicated so each fires exactly once.

> **Demo scope:** the **expiry window computation and the "expires soon" treatment are built** — they are visible product on B3/M2 and on the vendor's own V6, and the certification-expiry lifecycle is a PRD §6.2 headline. What is deferred is every *push* of that information: the reminder notifications (`FR-SCOPE-018`) and the A8 table / A1 feed (`FR-SCOPE-017`). The window is read from seeded `platform_settings`, not an editable settings screen (`FR-SET-003` deferred).

**AC-D1** GIVEN a certification expiring in 59 days and a 60-day window THEN it renders with the "expires soon" treatment on the buyer-facing profile and on V6, driven by the seeded setting rather than a hardcoded constant.
**AC-1** *(on restoration)* GIVEN a certification expiring in 59 days THEN it appears in A8's expiring table and A1's attention feed.
**AC-2** *(on restoration)* GIVEN the nightly job runs twice in one day THEN each reminder threshold produces exactly one notification.
**AC-3** GIVEN a certification within the reminder window THEN B3's sidebar renders its expiry with the "soon" emphasis treatment.
**AC-4** *(on restoration)* GIVEN a certification is renewed before expiry THEN pending reminders for that document are cancelled.

---


### 4.12b DEMO — Demo Control *(v3.0 only; deleted at U-16)*

The single hidden page that stands in for the admin console. It is a **stage control, not a product surface**: no empty-state polish, no mobile layout, no six-state treatment (`FR-XC-001` does not apply to it), and no accessibility gate beyond keyboard operability. Its route, gate and behaviour are specified in ARCHITECTURE.md §17.0.

**What it must never become:** a shortcut around a rule. Every invariant the admin console would have enforced is enforced here — the requirements below say which, and each one is a release gate.

#### FR-DEMO-001 — Demo Control overview
**Priority:** Must · **Arch:** §17.0

**Behaviour:** A flat vendor list showing company name, case status (§2.4), and `N/M` required-check progress, plus a flat list of open disputes showing case reference, parties and status. Selecting either reveals its detail: for a vendor, the document/check checklist with per-item actions (`FR-DEMO-003`); for a dispute, both parties' text side by side with the decision form (`FR-DEMO-004`). Seeded data only — no search, no pagination, no tabs.

**AC-1** GIVEN a seeded vendor with 5 of 7 required checks settled THEN the list shows "5/7" matching `verification.status` for that vendor.
**AC-2** GIVEN a vendor detail is open THEN every check in the vendor's snapshotted required set (`FR-VER-002`) is listed, including those still `pending`.

#### FR-DEMO-002 — Access gate and attribution
**Priority:** Must · **Arch:** §17.0 · **Security:** NFR-SEC-004

**Behaviour:** `/demo-control` is gated by a shared secret (`DEMO_CONTROL_SECRET`, an operator gate rather than an identity) and excluded from production builds by a build-time flag. Every mutation it performs writes an audit entry with `actor_type='demo_control'` and `actor_label='Demo Control'` — **never `system`**, so an operator's decision can never be mistaken for an automatic one when the log is read back.

**AC-1** GIVEN a request to `/demo-control` without the secret THEN it is refused and no procedure executes.
**AC-2** GIVEN any Demo Control mutation THEN its audit entry carries `actor_type='demo_control'` and no entry from this surface carries `actor_type='system'`.
**AC-3** GIVEN a production build THEN the route and its procedures are absent (`FR-ADM-001` AC-D1).
**AC-4** GIVEN the secret is unset in a non-production environment THEN the application refuses to start rather than serving the page unguarded.

#### FR-DEMO-003 — Document verify / reject with reason
**Priority:** Must · **Implements:** `FR-VER-013` · **Arch:** §17.0

**Behaviour:** Per document: View file (`FR-DOC-008` signed URL, logged), Verify, or Reject / Request re-submission with a **required reason** (§5.7 constraints unchanged: 10–1000 chars). Reject sets the document to `awaiting_reupload` and its check to `awaiting_reupload`; the reason is shown **verbatim** to the vendor on V5 and V8, where the re-upload loop (`FR-DOC-006`) takes over.

**AC-1** GIVEN Reject with a reason under 10 characters THEN it is refused by schema validation, not merely by the UI.
**AC-2** GIVEN Reject with "Utility bill image unclear — please re-upload" THEN that exact string renders on the vendor's V5 and V8 within 5 seconds of their next poll.
**AC-3** GIVEN a document is rejected and the vendor replaces it THEN a new document version exists (`FR-DOC-005`), the check returns to `in_review`, and the prior version is retained.

#### FR-DEMO-004 — Case and dispute decisions
**Priority:** Must · **Implements:** `FR-VER-014`, `FR-VER-015`, `FR-DSP-010` · **Arch:** §17.0

**Behaviour:** **Approve vendor** — disabled until every required check is `verified` or `skipped`, with a tooltip naming what is outstanding; performs the `FR-VER-014` transaction unchanged. **Reject vendor** — reason required; performs `FR-VER-015`. **Issue dispute decision** — outcome radio plus required reasoning; performs `FR-DSP-010` including publication of the reasoning to both parties and the trust-score recompute.

**AC-1** GIVEN one required check outstanding THEN Approve is disabled, its tooltip names that check, and the underlying procedure **also** refuses the call (`VERIFICATION_INCOMPLETE`) when invoked directly.
**AC-2** GIVEN approval succeeds THEN the vendor is discoverable to buyers within 60 seconds and the audit entry names `Demo Control` as the actor.
**AC-3** GIVEN a dispute decision with empty reasoning THEN it is refused by schema validation.
**AC-4** GIVEN no operator action THEN no case ever reaches `approved` and no dispute ever reaches `resolved`, by any code path including the nightly sweep and auto-advance.

#### FR-DEMO-005 — Auto-advance and forced provider failure
**Priority:** Should · **Arch:** §17.0

**Behaviour:** **Auto-advance** (default on, 30s delay, operator-adjustable) settles the two manual checks — `epfo_esic` and `address_proof` — to `verified` after the delay, so an unattended demo still progresses to the point of decision. It **never** touches a case or a dispute status. **Forced provider failure** makes the next N automated checks return `provider_unavailable`, exercising the `FR-VER-006` degradation path. **Reset demo data** re-runs the seed.

**AC-1** GIVEN auto-advance is on WHEN the delay elapses THEN `epfo_esic` and `address_proof` become `verified` and the case status is unchanged at `manual_review`.
**AC-2** GIVEN auto-advance is off THEN those checks remain `in_progress` indefinitely.
**AC-3** GIVEN forced failure is armed for 2 calls THEN the next two automated checks return `provider_unavailable`, route to manual review, and the third proceeds normally.
**AC-4** GIVEN Reset demo data THEN the database returns to the seeded state and no residual case, document version, message, or dispute from the prior run remains.

---


### 5.7b Demo Control — the four fields v3.0 actually builds

The A9 numeric ranges above still bound the **seeded** values (`FR-SET-003`), enforced by the seed script rather than a form. The fields below are live inputs, and their constraints are **identical to their A3/A5 counterparts** — the operator surface is crude, the validation is not, because these strings reach real users.

| Field | Type | Required | Constraints | Error copy |
|---|---|---|---|---|
| Document reject / re-submission reason (`FR-DEMO-003`) | textarea | ✓ | 10–1000 chars; shown **verbatim** to the vendor on V5 and V8 | "Give a reason the vendor will see (at least 10 characters)" |
| Vendor rejection reason (`FR-DEMO-004`) | textarea | ✓ | 10–2000 chars | "Give a reason for this decision" |
| Dispute decision outcome (`FR-DEMO-004`) | radio | ✓ | §2.4 outcomes | "Select an outcome" |
| Dispute resolution reasoning (`FR-DEMO-004`) | textarea | ✓ | 20–5000 chars; published to both parties | "Enter the reasoning both parties will see (at least 20 characters)" |
| Auto-advance delay (`FR-DEMO-005`) | number | ✓ | 5–300 seconds | "Enter between 5 and 300 seconds" |


