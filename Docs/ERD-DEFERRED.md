# TrustBridge ERD — Deferred families — NOTIF, ADM, AUDIT, RPT, SET

**Status:** v3.0 — demo build, vendor + buyer scope
**Parent:** [`ERD.md`](./ERD.md) — scope, canonical enumerations (§2), Definition of Done and release gates (§11), open items (§12)

> Requirement families that are wholly or largely deferred in v3.0. Retained as the production specification for U-16 and U-17.
>
> **Load this file when:** restoring the admin console (U-16) or notifications (U-17) — **rarely needed during the v3.0 build.** Two exceptions you may need: FR-AUDIT-001/002 (the audit writer, built in T-0.11) and FR-SET-001/002 (vendor + buyer settings, built in T-1.13 / T-3.10).
>
> **You almost always also need `ERD.md`** — it holds the enumerations every requirement here references. Do not load the other `ERD-*.md` files unless the task spans them.

---

### 4.11 NOTIF — notifications

> ## ⚠ Not built in v3.0 (`FR-SCOPE-018`, restored at U-17)
>
> **No email, no SMS, no in-app notification centre, no `sent_emails` sink or viewer.** `FR-NOTIF-001`–`007` are deferred in full. `FR-NOTIF-008` is built as a *preference surface only* — the V10 toggles render, persist and read back, but enforce nothing, because there is nothing to suppress.
>
> **What remains built and is not a notification:** the **unread message badge** on the vendor and buyer nav (`FR-MSG-007`). It is part of messaging working, is computed from `messages`, and does not go through the notification pipeline.
>
> **Schema is unchanged.** The `notifications` and `notification_preferences` tables and the §2.4 channel/status enums are still created, so U-17 needs no migration. No row is ever written to `notifications` in v3.0; a test asserts the table stays empty after a full seeded journey, so a half-restored pipeline cannot pass silently.
>
> **Two knock-on effects, recorded where they land:** `FR-AUTH-006` (email verification) auto-verifies at sign-up, and `FR-AUTH-013` (team invites) reveals a copyable link instead of emailing it.

#### FR-NOTIF-001 — Notification matrix
**Priority:** Must · **DEFERRED IN DEMO** (`FR-SCOPE-018`, restored at U-17) · **Source:** PRD §7.8, §9.9 · **Arch:** §15.1

> The matrix below stays as the production specification and is what U-17 implements. Every vendor- or buyer-visible row has an in-app equivalent that **is** built on a polled screen — verification on V5, messages in the thread, disputes on the dispute detail — which is why removing the channel costs the demo nothing.

| Event | Vendor | Buyer | Staff | Channels |
|---|:---:|:---:|:---:|---|
| Verification check settles | ✓ | — | — | email (batched), in-app |
| Document needs re-upload | ✓ | — | — | email ~~+ SMS~~ |
| Vendor approved / rejected | ✓ | — | — | email, in-app |
| Certification expiring (60/30/7/1d) | ✓ | — | ✓ digest | email, in-app |
| New message | ✓ | ✓ | — | email if unread >10 min, in-app |
| Dispute raised | ✓ | ✓ ack | ✓ | email, in-app |
| Vendor responded to dispute | — | ✓ fact only | ✓ | email, in-app |
| Dispute decided | ✓ | ✓ | — | email, in-app |
| New submission in queue | — | — | ✓ digest | email |
| Dispute ready for decision | — | — | ✓ | email, in-app |
| Weekly platform summary | — | — | ✓ (off by default) | email |
| Recommendation received | ✓ | — | — | email, in-app |
| Work-history confirmation request | — | ✓ | — | email, in-app |
| Team invite | ✓ | ✓ | ✓ | email |
| Re-upload grace reminders (7/3/1d) | ✓ | — | — | email, in-app |

**AC-D1** GIVEN a complete seeded journey — vendor approved, message sent, dispute decided — THEN the `notifications` table contains zero rows and no outbound send is attempted.
**AC-1** *(on restoration)* Each row is covered by an integration test asserting the notification is produced on the triggering event and suppressed when the corresponding preference is off.
**AC-2** *(on restoration)* GIVEN a "vendor responded" notification to the buyer THEN its body contains no substring of the vendor's response text (`FR-DSP-009`).

#### FR-NOTIF-002 — Unmutable security-critical notices
**Priority:** Must · **DEFERRED IN DEMO** (`FR-SCOPE-018`, restored at U-17) · **Arch:** §15.2

**Behaviour:** Password change, new-device sign-in, account deactivation, and document rejection blocking verification are transactional and cannot be muted by any preference.

**AC-1** GIVEN all notification preferences are off WHEN a password change occurs THEN the notice is still sent.
**AC-2** The unmutable set is enumerated in code and asserted by test.

#### FR-NOTIF-003 — Batching
**Priority:** Should · **DEFERRED IN DEMO** (`FR-SCOPE-018`, restored at U-17) · **Arch:** §15.2

**Behaviour:** Verification-check emails coalesce into one digest per 15 minutes, so a vendor whose four automated checks land together receives one email.

**AC-1** GIVEN four checks settle within 15 minutes THEN exactly one email is sent listing all four.
**AC-2** GIVEN a fifth check settles 20 minutes later THEN a second email is sent.

#### FR-NOTIF-004 — Deduplication
**Priority:** Must · **DEFERRED IN DEMO** (`FR-SCOPE-018`, restored at U-17) · **Arch:** §15.2

**Behaviour:** `notifications.dedupe_key` carries a unique constraint, making re-sends impossible even if a job is redelivered.

**AC-1** GIVEN a notification job is redelivered THEN exactly one notification row and one send occur.
**AC-2** GIVEN the nightly expiry job runs twice THEN each reminder threshold sends once.

#### FR-NOTIF-005 — India DLT compliance for SMS
**Priority:** Must · **WITHDRAWN IN DEMO** (`FR-SCOPE-010`, restored with SMS at U-7) · **Arch:** §15.2 · **Edge:** EC-011

> No SMS is sent in the demo, so no DLT registration is required. The requirement returns unchanged when SMS does. Its startup assertion is retained in code but no-ops while the SMS channel is disabled, so re-enabling SMS without registered templates still fails the deploy.

**Behaviour:** Every transactional SMS template must be pre-registered on the Indian DLT platform with a matching header and entity ID, or carriers silently drop the message. Template IDs live in code; a startup assertion fails the deploy if any template lacks one.

**AC-1** GIVEN a template without a registered DLT id THEN the application fails to start with a message naming the template.
**AC-2** GIVEN an SMS is sent THEN the payload includes the registered template and header ids.

#### FR-NOTIF-006 — Quiet hours
**Priority:** Should · **DEFERRED IN DEMO** (`FR-SCOPE-010` + `FR-SCOPE-018`, restored with SMS at U-7) · **Arch:** §15.2

**Behaviour (on restoration):** SMS is suppressed 21:00–08:00 IST except for security-critical messages, which send regardless. Email is unaffected.

**Demo behaviour:** not applicable — no SMS is produced. The quiet-hours window is implemented as a pure function in `src/core` and unit-tested, so enabling SMS activates it without further work.

**AC-D1** GIVEN the quiet-hours function THEN it is unit-tested across the IST boundary cases (20:59, 21:00, 07:59, 08:00) independently of any channel being active.
**AC-1** *(on restoration)* GIVEN a non-critical SMS at 22:00 IST THEN it is deferred to 08:00 IST.
**AC-2** *(on restoration)* GIVEN a security-critical SMS at 22:00 IST THEN it sends immediately.

#### FR-NOTIF-007 — Bounce and complaint handling
**Priority:** Must · **DEFERRED IN DEMO** (`FR-SCOPE-018`, restored with a real email provider at U-7/U-17) · **Arch:** §15.2

**Behaviour (on restoration):** Bounce and complaint feedback populates a suppression list. A hard bounce nulls `email_verified_at` and prompts the user in-app to correct their address.

**Demo behaviour:** not applicable — no email is produced, so nothing can bounce. There is no send path in v3.0 to hold the suppression check; it returns with the channel at U-17.

**AC-1** *(on restoration)* GIVEN a hard bounce THEN the address is suppressed and no further email is attempted.
**AC-2** *(on restoration)* GIVEN a suppressed address THEN the user sees an in-app prompt to update it.

#### FR-NOTIF-008 — Vendor notification preferences
**Priority:** Must · **PARTIAL IN DEMO — surface only** (`FR-SCOPE-018`, enforcement restored at U-17) · **Source:** PRD §7.8 · **Screens:** V10

**Behaviour:** Four toggles: verification updates (email), urgent document requests (SMS), new buyer messages, product & platform updates (default off). Subject to `FR-NOTIF-002`.

> **Demo behaviour:** the toggles are visible product on V10 and are built — they render, persist to `notification_preferences`, and read back after reload. They enforce nothing, because no notification is produced. The **SMS toggle renders disabled with the label "Coming soon"** (it has no channel in any build). The section carries the copy "Notifications are turned off in this demo — every update appears in the app." **A control that silently does nothing is worse than an absent one**, which is why the state is stated rather than implied.

**AC-D1** GIVEN a toggle is changed and the page is reloaded THEN the new value is reflected, proving persistence.
**AC-D2** GIVEN the notifications section renders THEN the SMS toggle is disabled with "Coming soon" and the demo explanation is present.
**AC-1** *(on restoration)* GIVEN "New buyer messages" is off THEN no message notification email is sent, while in-app delivery continues.
**AC-2** GIVEN "Product & platform updates" THEN it defaults to off for new accounts.

---

### 4.12 ADM — admin console

> ## ⚠ Not built in v3.0 (`FR-SCOPE-017`, restored at U-16)
>
> All eleven admin screens (A0–A9) are deferred. This section remains the production specification — it is what U-16 builds, and it is retained unedited for that reason. **The platform-team decisions the vendor and buyer flows depend on are specified in §4.12b and are built.**
>
> Deferred with it: `FR-AUTH-009`–`011` (staff auth + 2FA), `FR-AUTH-042`/`043` (staff roles), `FR-VER-011`/`012` (queue, assignment), `FR-DSP-007`/`014` (dispute queue, reassignment), `FR-AUDIT-005`/`006` (audit UI, export), `FR-RPT-001`–`006` (reports), `FR-SET-003`–`007` (platform settings).

#### FR-ADM-001 — Admin console is a separate origin
**Priority:** Must · **DEFERRED IN DEMO** (`FR-SCOPE-017`, restored at U-16 with U-1) · **Source:** PRD §9.2 · **Arch:** §3.1

**Behaviour (production):** The admin console is a distinct deployment on its own subdomain with its own auth realm, cookie name and secret. Admin code is never shipped to the marketplace origin.

> **Demo:** there is no admin console to isolate. The principle it protects is enforced instead on Demo Control: it is gated by `DEMO_CONTROL_SECRET`, **excluded from production builds by a build-time flag**, and its procedures are mounted on a router no marketplace session can reach. Restoration is U-16 (build the console) followed by U-1 (extract it to its own deployment).

**AC-D1** GIVEN a production build THEN `/demo-control` returns 404 and its procedures are absent from the router (asserted by a build-output test).
**AC-D2** GIVEN a vendor or buyer session WHEN any Demo Control procedure is invoked THEN it is rejected regardless of the session's role.
**AC-1** *(on restoration)* GIVEN a marketplace session cookie WHEN presented to any admin route THEN it is rejected, and vice versa.
**AC-2** *(on restoration)* GIVEN a buyer-facing page load THEN no admin tRPC procedure is reachable from that client (asserted by router-mounting test).
**AC-3** *(on restoration)* GIVEN admin routes THEN they are server-guarded by role, never by client-side rendering alone.
**AC-P1** *(on restoration)* GIVEN the marketplace bundle THEN it contains no admin route, procedure, or component.

#### FR-ADM-002 — Admin navigation
**Priority:** Must · **DEFERRED IN DEMO** (`FR-SCOPE-017`, restored at U-16) · **Source:** PRD §9.1 · **Screens:** A1–A9

**Behaviour:** Sidebar: Dashboard, Verification queue, Disputes, Reports, Team & roles, Audit log, Settings. Items the signed-in role cannot access are **not rendered**. The top bar shows the staff member's name and team label.

**AC-1** GIVEN a `dispute_mediator` session THEN Verification queue, Team & roles and Audit log are absent from the sidebar.
**AC-2** GIVEN a `read_only` session THEN only Reports and Audit log are present.
**AC-3** GIVEN direct navigation to a hidden route THEN `FORBIDDEN` is returned, not a blank page.

#### FR-ADM-003 — Dashboard KPIs
**Priority:** Must · **DEFERRED IN DEMO** (`FR-SCOPE-017`, restored at U-16) · **Source:** PRD §9.3 · **Screens:** A1

**Behaviour:** Four tiles — Pending review, Verified this week, Open disputes, Avg. review time — served from aggregates cached 60 seconds. A time-of-day personalised greeting is shown.

**AC-1** GIVEN each tile THEN its value equals the corresponding live query within the 60-second cache window.
**AC-2** GIVEN zero pending reviews THEN the tile renders "0", not an empty or dashed value.

#### FR-ADM-004 — Needs your attention feed
**Priority:** Must · **DEFERRED IN DEMO** (`FR-SCOPE-017`, restored at U-16) · **Source:** PRD §9.3 · **Screens:** A1

**Behaviour:** A prioritised union of: unassigned verification cases, certifications inside the reminder window, disputes ready for decision, SLA-breaching cases, lapsed re-upload grace periods, re-validation status changes, and buyer companies with three or more abuse reports. Ordered by urgency then age. Each item carries a direct action link.

**AC-1** GIVEN an unassigned case THEN it appears with subtext naming the submission date and "no reviewer assigned".
**AC-2** GIVEN nothing requires attention THEN a defined empty state renders.
**AC-3** GIVEN an SLA-breaching case and a newer expiring certification THEN the breaching case is ordered first.

#### FR-ADM-005 — Team activity
**Priority:** Could · **DEFERRED IN DEMO** (`FR-SCOPE-017`, restored at U-16) · **Source:** PRD §9.3 · **Screens:** A1

**Behaviour:** Per-staff counters for the current IST day, derived from audit entries (reviews completed, disputes closed).

**AC-1** GIVEN a reviewer approves two vendors today THEN their counter reads 2.
**AC-2** Counters reset at the IST day boundary.

#### FR-ADM-006 — Team & roles management
**Priority:** Must · **DEFERRED IN DEMO** (`FR-SCOPE-017`, restored at U-16) · **Source:** PRD §9.6 · **Screens:** A6

> **Demo behaviour:** staff team management does not exist. **Vendor and buyer company team management (`FR-AUTH-013`, V3/V10) is unaffected and built** — do not confuse the two; they are different entities with different role enums (§2.5).

**Behaviour:** Table of Name, Email, Role, Last active, action. Invite-only per `FR-AUTH-009`. Pending invitees show "Invite pending" with Resend in place of Edit. Role definitions are displayed as a persistent footnote. Self-protection per `FR-AUTH-043`.

**AC-1** GIVEN a pending invitee THEN the row shows "Invite pending" and a Resend action, not a Last active timestamp.
**AC-2** GIVEN a role change THEN the affected staff member's sessions are invalidated at their next request.
**AC-3** GIVEN a non-`super_admin` session THEN the page is not reachable.

#### FR-ADM-007 — Admin console is desktop-only
**Priority:** Must · **DEFERRED IN DEMO** (`FR-SCOPE-017`, restored at U-16) · **Source:** PRD §11, ARCH P7 · **Arch:** §20.4

**Behaviour:** Below 1024px the console renders a full-screen notice: "The TrustBridge admin console requires a desktop browser." No degraded mode is offered — reviewing compliance documents on a phone is a decision-quality risk, not merely a layout inconvenience. Server-rendered from a client hint with a CSS fallback.

> **Demo behaviour:** Demo Control is likewise desktop-only, but it is a stage control rather than product — it renders no purpose-built interstitial and no mobile layout. `FR-ONB-007` (onboarding step 3 below 768px) is **unaffected and built in full**, and is now the only desktop-only surface a real user meets, so `NFR-RESP-008` is proven there.

**AC-1** *(on restoration)* GIVEN a 390px viewport THEN the notice renders and no console UI is reachable.
**AC-2** *(on restoration)* GIVEN a 390px viewport with JavaScript disabled THEN the notice still renders.
**AC-3** *(on restoration)* GIVEN a 1024px viewport THEN the full console renders.

---


### 4.13 AUDIT — audit log

#### FR-AUDIT-001 — Event capture coverage
**Priority:** Must · **Source:** PRD §9.7 · **Arch:** §16.2

**Behaviour:** Audit entries are written for every: state transition (§6 of ARCHITECTURE.md), authentication attempt (success and failure), staff document view, platform settings change (with a before/after diff), team invitation and role change, data export, dispute decision, and privacy-relevant action (share-link creation, visibility toggle change). Each carries a human-readable `summary` composed at write time from a template registry, since A7 renders it directly.

> **Demo scope: the writer ships in full.** Every event class that *can* occur in v3.0 is captured — marketplace auth, all verification and dispute transitions, document views and versioning, share links, visibility toggles, and every Demo Control action. Classes that cannot occur (staff sign-in, platform settings change, audit export) have no source. **Nothing in the demo reads these entries** — the A7 UI is deferred (`FR-AUDIT-005`) — so coverage is proven by test, not by eye. Writing them from day one is the point: retrofitting an audit trail after the fact produces a trail with a hole in it.

**AC-1** GIVEN any state transition in the system THEN a corresponding audit entry exists with actor, subject and summary.
**AC-D1** GIVEN a full seeded journey — signup, submission, document rejection, re-upload, approval, message, dispute, decision — THEN an entry exists for every transition, and each Demo Control action is attributed per `FR-DEMO-002`.
**AC-2** *(on restoration of an editable settings screen)* GIVEN a settings change THEN the entry's metadata contains both prior and new values.
**AC-3** GIVEN an audit entry THEN its `summary` is non-empty and human-readable without client-side composition.
**AC-4** GIVEN a system-initiated event THEN `actor_type='system'` and `actor_label='System'`.

#### FR-AUDIT-002 — Append-only enforcement
**Priority:** Must · **Source:** PRD §9.7 · **Arch:** §16.1

**Behaviour:** The application database role holds only `INSERT` and `SELECT` on `audit_entries`. A `BEFORE UPDATE OR DELETE` trigger raises unconditionally as defence against a future migration granting more.

**AC-1** GIVEN an UPDATE against `audit_entries` under the application role THEN it fails on privileges.
**AC-2** GIVEN an UPDATE attempted under a role that does hold the grant THEN the trigger raises an exception.
**AC-3** GIVEN a DELETE attempt THEN it fails by both mechanisms.

#### FR-AUDIT-003 — Hash chaining and verification
**Priority:** Must · **DEFERRED IN DEMO** (`FR-SCOPE-013`, restored at U-4) · **Arch:** §16.1

> **Demo behaviour:** the chain is not computed. Tamper-*evidence* is deferred; tamper-*resistance* is not — `FR-AUDIT-002` (no grants plus an unconditional trigger) ships in full and is a release gate. The columns `prev_hash` and `row_hash` are created nullable so U-4 backfills rather than migrates. **This is the one audit mechanism the demo drops, and it is recorded here rather than in a footnote: a v3.0 audit log can be trusted not to have been edited through the application, but cannot prove it to a third party.**

**Behaviour (production):** Each row stores `prev_hash` and `row_hash = sha256(prev_hash || canonical_json(row))`. A nightly verifier walks the chain and alerts on any break.

**AC-1** *(on restoration)* GIVEN a sequence of entries THEN each row's `prev_hash` equals the prior row's `row_hash`.
**AC-2** *(on restoration)* GIVEN a row is altered by a privileged out-of-band write THEN the nightly verifier detects the break and alerts.
**AC-3** *(on restoration)* GIVEN the chain is intact THEN the verifier completes without alerting.

#### FR-AUDIT-004 — WORM export
**Priority:** Must · **DEFERRED IN DEMO** (`FR-SCOPE-013` + `FR-SCOPE-017`, restored at U-4) · **Arch:** §16.1

**Behaviour (production):** A daily job writes the day's entries as newline-delimited JSON plus a signed manifest to an S3 Object Lock bucket in COMPLIANCE mode with 7-year retention.

> **Demo:** WORM storage is paid, and irreversible 7-year retention on a demo is a liability rather than a safeguard — test data could never be removed. v3.0 goes one step further than v2.0 and defers export entirely: with no admin console there is no surface to trigger it from, and no one to trigger it. Entries remain queryable directly from the database. Restored at U-4 (retention) on top of U-16 (a UI to invoke it).

**AC-1** *(on restoration)* GIVEN the daily export runs THEN an object exists whose entry count matches the day's rows.
**AC-2** *(on restoration)* GIVEN a delete attempt against an exported object within retention THEN it fails, including under root credentials.

#### FR-AUDIT-005 — Audit log browsing and search
**Priority:** Must · **DEFERRED IN DEMO** (`FR-SCOPE-017`, restored at U-16) · **Source:** PRD §9.7 · **Screens:** A7

> **Demo behaviour:** entries are written (`FR-AUDIT-001`) but have no UI. Demonstrating "every step is attributed" in v3.0 means querying the table, not opening a screen — worth knowing before the demo script promises otherwise.

**Behaviour:** Reverse-chronological rows of timestamp, summary, actor. Searchable by vendor, case, or admin. Keyset paginated. Access restricted to `super_admin` and `read_only`.

**AC-1** GIVEN a search for a vendor name THEN only entries referencing that vendor return.
**AC-2** GIVEN a `verification_reviewer` session THEN the page is not reachable.
**AC-3** GIVEN a search with no matches THEN a defined empty state renders.

#### FR-AUDIT-006 — Audit export
**Priority:** Must · **DEFERRED IN DEMO** (`FR-SCOPE-017`, restored at U-16) · **Source:** PRD §9.7 · **Screens:** A7

**Behaviour:** Exports stream as NDJSON or CSV from a cursor rather than buffering. The export action is itself audit-logged.

**AC-1** GIVEN an export of 100,000 entries THEN memory usage remains bounded and the stream completes.
**AC-2** GIVEN an export completes THEN an `audit.exported` entry exists naming the actor and row count.

#### FR-AUDIT-007 — PII minimisation in audit metadata
**Priority:** Must · **Arch:** §16.3 · **Compliance:** NFR-COMP-003

**Behaviour:** Audit metadata never contains document contents, message bodies, OTPs, passwords, or bank numbers — references only.

**AC-1** GIVEN any audit entry THEN its metadata contains no field matching the prohibited categories (asserted by a scanning test over a seeded corpus).

---

### 4.14 RPT — reports

> ## ⚠ Not built in v3.0 (`FR-SCOPE-017`, restored at U-16)
>
> `FR-RPT-001`–`006` are deferred in full. Reports are an internal analytics surface; no vendor or buyer behaviour depends on one. The specification stands unedited as what U-16 builds.
>
> **One consumer is not deferred with them:** the *certification expiry window* behind `FR-RPT-005` also drives the buyer-facing "expires soon" treatment. That path is built and specified at `FR-VER-017`.

#### FR-RPT-001 — KPI tiles with period deltas
**Priority:** Must · **DEFERRED IN DEMO** (`FR-SCOPE-017`, restored at U-16) · **Source:** PRD §9.8 · **Screens:** A8

**Behaviour:** Four tiles — New vendors, Verification rate, Avg. review time, Disputes closed (with average days to resolve) — each with a period-over-period delta. Both windows are computed in one query using filtered aggregates so the two numbers cannot drift.

**AC-1** GIVEN a 30-day range THEN each delta compares against the immediately prior 30 days.
**AC-2** GIVEN the prior period has zero data THEN the delta renders "—", never "∞%" or "NaN%" (EC-022).
**AC-3** GIVEN the current period has zero data THEN tiles render 0 with a defined empty treatment.

#### FR-RPT-002 — Date range filtering
**Priority:** Must · **DEFERRED IN DEMO** (`FR-SCOPE-017`, restored at U-16) · **Source:** PRD §9.8 · **Screens:** A8

**Behaviour:** A range selector defaulting to "Last 30 days". All boundaries are IST calendar days, stated in the UI so a report is reproducible.

**AC-1** GIVEN "Last 30 days" THEN the range covers 30 IST days ending at the current IST day boundary.
**AC-2** GIVEN the same range is requested twice with no intervening data change THEN identical results return.

#### FR-RPT-003 — Vendors by category
**Priority:** Must · **DEFERRED IN DEMO** (`FR-SCOPE-017`, restored at U-16) · **Source:** PRD §9.8 · **Screens:** A8

**Behaviour:** Counts per category, served from a materialised view refreshed hourly `CONCURRENTLY`. A vendor with multiple categories counts once per category; this is stated in the UI.

**AC-1** GIVEN a vendor with two categories THEN they contribute to both counts and the UI notes that totals exceed the vendor count.
**AC-2** GIVEN the view is refreshing THEN reads are not blocked.

#### FR-RPT-004 — Dispute outcomes
**Priority:** Must · **DEFERRED IN DEMO** (`FR-SCOPE-017`, restored at U-16) · **Source:** PRD §9.8 · **Screens:** A8

**Behaviour:** Rolling 90-day breakdown across the four outcomes (§2.4).

**AC-1** GIVEN disputes resolved in the window THEN the four counts sum to the total resolved in that window.
**AC-2** GIVEN no resolved disputes THEN a defined empty state renders.

#### FR-RPT-005 — Expiring certifications
**Priority:** Must · **DEFERRED IN DEMO** (`FR-SCOPE-017`, restored at U-16) · **Source:** PRD §9.8 · **Screens:** A8

> **Demo behaviour:** the table and its "Notify vendor" action are deferred (the latter twice over — it needs a notification channel). The **expiry-window computation this shares with `FR-VER-017` is built**, and drives the buyer- and vendor-facing "expires soon" treatment.

**Behaviour:** Live (non-materialised) table of Vendor, Certification, Expiry date, with a **Notify vendor** action. The window matches `platform_settings.cert_expiry_reminder_days`.

**AC-1** GIVEN the reminder window is changed to 30 days THEN the table's contents change accordingly without a code change.
**AC-2** GIVEN "Notify vendor" is pressed THEN a notification is sent, the action is audit-logged, and repeat presses within 24 hours are deduplicated.
**AC-3** GIVEN no certifications expire in the window THEN "No certifications expiring in this window" renders.

#### FR-RPT-006 — CSV export
**Priority:** Must · **DEFERRED IN DEMO** (`FR-SCOPE-017`, restored at U-16) · **Source:** PRD §9.8 · **Screens:** A8

**Behaviour:** Streams from a cursor. Exports exceeding 50,000 rows are queued and delivered as a signed link expiring in 24 hours. Every export is audit-logged.

**AC-1** GIVEN a 60,000-row export THEN it is queued and an email with a signed link arrives.
**AC-2** GIVEN the signed link 25 hours later THEN access is refused.
**AC-3** GIVEN any export THEN an audit entry records actor, report type, range and row count.

---

### 4.15 SET — settings & account lifecycle

#### FR-SET-001 — Vendor account settings
**Priority:** Must · **Source:** PRD §7.8 · **Screens:** V10

**Behaviour:** Account (full name, job title, email, phone), Login & security (connected SSO provider with Disconnect, password change), Team access (per `FR-AUTH-013` with role legend), Notifications (per `FR-NOTIF-008`), Danger zone (deactivate).

**AC-1** GIVEN a user with only SSO and no password WHEN Disconnect is invoked THEN it is refused until a password is set, so the account cannot become unreachable.
**AC-2** GIVEN an email change THEN the new address requires verification before it becomes the login identifier.
**AC-3** GIVEN a password change THEN all other sessions are invalidated (`FR-AUTH-008`).

#### FR-SET-002 — Account deactivation
**Priority:** Must · **Source:** PRD §7.8 · **Screens:** V10

**Behaviour:** Deactivation is a soft state: the profile is delisted, verification checks pause, messages become read-only, and all data is retained. Reactivation restores prior state. Copy: "Deactivating hides your profile from buyers and pauses all checks. You can reactivate any time." Blocked while a dispute is open (`FR-DSP-013`). Owner-only.

**AC-1** GIVEN deactivation THEN the vendor disappears from discovery within 60 seconds and existing relationships persist.
**AC-2** GIVEN reactivation THEN the prior published state, portfolio and verification statuses are restored unchanged.
**AC-3** GIVEN an open dispute THEN deactivation proceeds but reactivation is blocked until resolution.
**AC-4** GIVEN an `admin` (non-owner) role THEN the deactivate control is absent and the procedure returns `FORBIDDEN`.

> **`FR-SET-003`–`007`: settings become seeded configuration in v3.0** (`FR-SCOPE-017`, editing restored at U-16).
>
> The `platform_settings` singleton and `category_document_rules` table are created and **populated by the seed with the documented defaults**. Everything that reads them keeps reading them — SLA copy, the `N/M` denominator, the expiry window — so **ARCHITECTURE P5 ("configuration is data, not code") holds in full**. What is deferred is the A9 screen that edits them. Changing a value in v3.0 means re-seeding, which is exactly what a demo needs and nothing more.
>
> This matters more than it looks: had the demo hardcoded these values instead, U-16 would be a refactor of every consumer rather than the addition of a form.

#### FR-SET-003 — Platform settings: verification SLAs
**Priority:** Must · **PARTIAL IN DEMO — seeded, not editable** (`FR-SCOPE-017`, restored at U-16) · **Source:** PRD §9.9 · **Screens:** A9

**Behaviour:** Editable: target review time (default 8 hours), target dispute resolution (default 5 business days), certification expiry reminder (default 60 days), re-upload grace period (default 14 days). These drive both vendor-facing copy and admin-facing SLA computation from one source, so the two can never disagree.

**AC-D1** GIVEN a seeded database THEN all four values exist in `platform_settings` at their documented defaults.
**AC-D2** GIVEN the seed sets the certification reminder to 30 days THEN the vendor and buyer "expires soon" treatment changes accordingly with no code change — proving the value is read, not hardcoded.
**AC-D3** GIVEN the vendor-facing SLA copy ("typically clear within 24–48 hours", a dispute's target resolution date) THEN it is derived from these settings, not from a literal in a template.
**AC-1** *(on restoration)* GIVEN the review target is changed to 12 hours THEN new cases compute `sla_due_at` at +12 business hours.
**AC-2** *(on restoration)* GIVEN a settings change THEN in-flight SLA due dates are unchanged (they were computed at creation).
**AC-3** *(on restoration)* GIVEN any settings change THEN an audit entry records the before and after values.

#### FR-SET-004 — Platform settings: required documents by category
**Priority:** Must · **PARTIAL IN DEMO — seeded, not editable** (`FR-SCOPE-017`, restored at U-16) · **Source:** PRD §9.9 · **Screens:** A9

**Behaviour:** Rules mapping each category to its required document set, extensible via "+ Add category rule". This is the authoritative source for `FR-VER-001` and must stay consistent with the onboarding upload list and the vendor documents page.

> **Demo behaviour:** rules for all 16 categories (§2.1) are seeded. `FR-VER-001` resolves the effective required set from them and `FR-VER-002` snapshots it at submission — **both unchanged and both release-gated**, because the `N/M` denominator on V5 is vendor-visible product.

**AC-D1** GIVEN a vendor in two categories with differing rules THEN their effective required set is the union, resolved from the seeded rules.
**AC-1** *(on restoration)* GIVEN a rule is added THEN new submissions in that category require the added document.
**AC-2** GIVEN the seeded rules change and the database is re-seeded THEN in-flight and decided cases retain their snapshot (`FR-VER-002`).
**AC-3** GIVEN a rule references a document type absent from §2.2 THEN it is rejected at validation (enforced at seed time in v3.0).

#### FR-SET-005 — Platform settings: security
**Priority:** Must · **DEFERRED IN DEMO** (`FR-SCOPE-017` — every toggle governs staff auth, which does not exist; restored at U-16) · **Source:** PRD §9.9 · **Screens:** A9

**Behaviour:** Toggles for mandatory 2FA for all staff and SSO-only sign-in, plus a configurable inactivity timeout (default 30 minutes).

**AC-1** GIVEN `require_2fa` is enabled THEN staff without TOTP enrolled are forced through enrolment at next sign-in.
**AC-2** GIVEN `sso_only` is enabled THEN password fields are absent from the admin sign-in page.
**AC-3** GIVEN `require_2fa` is disabled by a super admin THEN the change is audit-logged with high-severity classification.

#### FR-SET-006 — Platform settings: notifications
**Priority:** Must · **DEFERRED IN DEMO** (`FR-SCOPE-017` + `FR-SCOPE-018` — no console to edit them, no channel to govern; restored at U-16/U-17) · **Source:** PRD §9.9 · **Screens:** A9

**Behaviour:** Toggles for the new-submission email digest, dispute-ready alerts, and the weekly platform summary (off by default).

**AC-1** GIVEN the digest is disabled THEN no submission digest is sent while individual alerts continue.
**AC-2** GIVEN the weekly summary THEN it defaults to off.

#### FR-SET-007 — Data deletion requests
**Priority:** Must · **DEFERRED IN DEMO** (`FR-SCOPE-016` + `FR-SCOPE-017`, restored at U-9/U-16) · **Arch:** §22.4 · **Compliance:** NFR-COMP-002

> **Demo behaviour:** not applicable — there is no personal data to erase (`NFR-COMP-005`) and no staff to execute the workflow. `FR-SET-002` (self-serve account deactivation) is unaffected and built. **This requirement returns the moment real data does**, alongside the DPDP workstream.

**Behaviour:** A staff-executed workflow that anonymises PII while retaining legally-required compliance records for their statutory period, and writes an audit entry. It is never a raw row deletion.

**AC-1** GIVEN a deletion request is executed THEN personal identifiers are anonymised and compliance records remain with their retention markers.
**AC-2** GIVEN execution THEN an audit entry records the request, actor and scope.
**AC-3** GIVEN anonymisation THEN no API returns the original personal identifiers.

---


### 5.7 A3 / A5 / A6 / A9 — admin surfaces *(deferred; see §5.7b for what v3.0 builds)*

| Screen | Field | Type | Required | Constraints | Error copy |
|---|---|---|---|---|---|
| A3 | Rejection / re-submission reason | textarea | ✓ | 10–1000 chars | "Give a reason the vendor will see (at least 10 characters)" |
| A3 | Case decision note | textarea | ✓ on reject | 10–2000 chars | "Give a reason for this decision" |
| A5 | Decision outcome | radio | ✓ | §2.4 outcomes | "Select an outcome" |
| A5 | Resolution reasoning | textarea | ✓ | 20–5000 chars; published to both parties | "Enter the reasoning both parties will see (at least 20 characters)" |
| A6 | Invite email | text | ✓ | email; company domain enforced when configured | "Enter a valid email address" / "Staff invitations must use a company email address" |
| A6 | Invite role | select | ✓ | §2.5 staff roles | "Select a role" |
| A9 | Target review time | number | ✓ | 1–168 hours | "Enter between 1 and 168 hours" |
| A9 | Target dispute resolution | number | ✓ | 1–30 business days | "Enter between 1 and 30 business days" |
| A9 | Cert expiry reminder | number | ✓ | 7–180 days | "Enter between 7 and 180 days" |
| A9 | Re-upload grace period | number | ✓ | 1–90 days | "Enter between 1 and 90 days" |
| A9 | Session idle timeout | number | ✓ | 5–480 minutes | "Enter between 5 and 480 minutes" |
| A9 | Category rule — category | select | ✓ | §2.1 | "Select a category" |
| A9 | Category rule — documents | multi-select | ✓ | ≥1 from §2.2 | "Select at least one document" |


