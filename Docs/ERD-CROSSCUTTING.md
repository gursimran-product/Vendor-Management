# TrustBridge ERD — API contracts, NFRs, edge cases & traceability

**Status:** v3.0 — demo build, vendor + buyer scope
**Parent:** [`ERD.md`](./ERD.md) — scope, canonical enumerations (§2), Definition of Done and release gates (§11), open items (§12)

> Shared formats and normalisation (§5.1, §5.8), API contract catalogue (§6), cross-cutting behaviour (§7), non-functional requirements (§8), edge cases (§9), and traceability matrices (§10).
>
> **Load this file when:** defining a tRPC procedure, checking an error code, implementing the privacy boundary, working an EC-* edge case, or verifying coverage — T-0.7, T-0.12, T-3.5, T-5.7, and the Phase 6 gates.
>
> **You almost always also need `ERD.md`** — it holds the enumerations every requirement here references. Do not load the other `ERD-*.md` files unless the task spans them.

---

### 5.1 Shared formats

| Format | Rule | Error copy |
|---|---|---|
| Email | RFC 5322 practical subset; lowercased and trimmed; max 254 | "Enter a valid email address" |
| Phone (IN) | E.164, `+91` default, 10 digits after country code | "Enter a valid phone number" |
| Password | 8–128 chars; breach-list checked via k-anonymity range query | "Password must be at least 8 characters" / "This password has appeared in a data breach — choose another" |
| URL | `https` scheme only; max 2048; hostname must resolve syntactically | "Enter a valid https:// URL" |
| GSTIN | 15 chars, `^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$`, uppercased | "Enter a valid 15-character GSTIN" |
| PAN | 10 chars, `^[A-Z]{5}[0-9]{4}[A-Z]$`, uppercased | "Enter a valid 10-character PAN" |
| CIN | 21 chars, `^[LU][0-9]{5}[A-Z]{2}[0-9]{4}[A-Z]{3}[0-9]{6}$` | "Enter a valid 21-character CIN" |
| IFSC | 11 chars, `^[A-Z]{4}0[A-Z0-9]{6}$`, uppercased | "Enter a valid 11-character IFSC code" |
| Bank account no. | 9–18 digits, numeric only; stored encrypted, displayed masked | "Enter a valid account number" |
| Udyam no. | `^UDYAM-[A-Z]{2}-[0-9]{2}-[0-9]{7}$` | "Enter a valid Udyam registration number" |
| IEC | 10 alphanumeric | "Enter a valid 10-character IEC" |
| Date | ISO `YYYY-MM-DD`; rendered `DD MMM YYYY` IST | "Enter a valid date" |
| Free text (short) | 1–200 chars, trimmed, control characters stripped | "Must be 200 characters or fewer" |
| Free text (long) | 1–5000 chars | "Must be 5,000 characters or fewer" |


### 5.8 Normalisation rules

Applied server-side before validation and persistence:

- Trim leading/trailing whitespace on all text; collapse internal runs of whitespace in names.
- Uppercase GSTIN, PAN, CIN, IFSC, IEC, Udyam.
- Lowercase and trim emails; store as `citext`.
- Normalise phone numbers to E.164 with a `+91` default when no country code is supplied.
- Strip Unicode control and zero-width characters from all free text.
- Normalise Unicode to NFC to prevent visually identical duplicate company names.
- Normalise social handles to canonical URLs (`@meridianapparel` → `https://instagram.com/meridianapparel`).

---


## 6. API contract catalogue

All procedures are tRPC. Every one declares an authorization policy in `.meta({ policy })`; a procedure lacking one fails a CI lint rule (`NFR-SEC-004`). Common error codes are returned as typed domain errors, never raw exception text.

### 6.1 Common error codes

| Code | HTTP | Meaning |
|---|---|---|
| `UNAUTHENTICATED` | 401 | No valid session |
| `FORBIDDEN` | 403 | Authenticated but the policy denies the action |
| `NOT_FOUND` | 404 | Absent, or present but outside the caller's tenant (`FR-AUTH-044`) |
| `VALIDATION_FAILED` | 400 | Field errors, returned per-field |
| `CONFLICT` | 409 | Optimistic-lock collision |
| `RATE_LIMITED` | 429 | With `Retry-After` |
| `VERIFICATION_INCOMPLETE` | 422 | Required checks unsatisfied |
| `VERIFICATION_REQUIRED` | 422 | Action needs an approved vendor |
| `MANAGED_RELATIONSHIP_REQUIRED` | 422 | Action needs a managed relationship |
| `DUPLICATE_OPEN_DISPUTE` | 409 | Open dispute exists for that order reference |
| `RELATIONSHIP_HAS_OPEN_DISPUTE` | 409 | Un-manage blocked |
| `DISPUTE_CLOSED` | 409 | Post-resolution mutation |
| `DOCUMENT_INFECTED` | 422 | Antivirus positive |
| `SELF_MODIFICATION_FORBIDDEN` | 403 | Staff acting on own row |
| `LAST_SUPER_ADMIN` / `LAST_OWNER` | 409 | Would remove the final privileged account |
| `USER_ALREADY_IN_COMPANY` | 409 | Invitee belongs elsewhere |
| `ACCOUNT_TYPE_COLLISION` | 409 | Identity registered under the other account type |
| `PROVIDER_UNAVAILABLE` | 503 | External dependency down; work is queued |

### 6.2 Conventions

- **Pagination:** all list procedures return `{ items, nextCursor }`; keyset-based, never OFFSET.
- **Idempotency:** creating and charging mutations accept `idempotencyKey`; results cached 24h keyed by (user, procedure, key).
- **Optimistic locking:** mutations on `verification_cases` and `disputes` accept `version`; mismatch returns `CONFLICT` with the current actor's name.
- **Tenancy:** every procedure resolves `AuthContext` in middleware before the resolver runs.

### 6.3 Marketplace router

| Procedure | Type | Input (abbrev.) | Output | Policy | Limits |
|---|---|---|---|---|---|
| `auth.signup` | mut | `{ role, name?, email, phone?, password?, companyName?, categories? }` | `{ userId, requiresEmailVerification }` | public | 3/h/IP |
| `auth.login` | mut | `{ email, password }` | `{ sessionId }` \| `{ requires2fa }` | public | 5/10min |
| `auth.verifyEmail` | mut | `{ token }` | `{ verified }` | public | 10/h/IP |
| `auth.resendVerification` | mut | `{}` | `{ queued }` | authed | 3/h/address |
| `auth.verifyPhone` | mut | `{ code }` | `{ verified }` | authed | 5/10min |
| `auth.session` | query | — | `{ user, company, role, permissions[] }` | authed | — |
| `auth.signOutEverywhere` | mut | `{}` | `{ ok }` | authed | — |
| `onboarding.saveDomain` | mut | `{ categories[], city, state }` | `{ step }` | vendor: owner\|admin | — |
| `onboarding.saveProfile` | mut | `{ companyDetails, socials? }` | `{ step }` | vendor: owner\|admin\|merchandiser | — |
| `onboarding.saveBank` | mut | `{ holderName, ifsc, accountNumber }` | `{ masked }` | vendor: owner\|finance | — |
| `onboarding.submitForVerification` | mut | `{ idempotencyKey }` | `{ caseId, requiredCount }` | vendor: owner\|admin | `VERIFICATION_INCOMPLETE` |
| `uploads.intent` | mut | `{ purpose, docType?, fileName, mime, byteSize }` | `{ uploadUrl, storageKey, uploadId }` | context-dependent | 20/h/company |
| `uploads.complete` | mut | `{ uploadId, sha256 }` | `{ documentId, scanStatus }` | as intent | — |
| `documents.list` | query | — | `{ items[] }` | vendor: any role | — |
| `documents.signedUrl` | query | `{ documentId }` | `{ url, expiresAt }` | vendor members; **never buyers** | 60/h |
| `verification.status` | query | — | `{ completed, required, checks[] }` | vendor: any role | — |
| `vendor.profile.update` | mut | `{ about?, capabilities?, visibility? }` | `{ profile }` | per `FR-AUTH-040` | — |
| `vendor.portfolio.*` | mut | add / remove / reorder | `{ items[] }` | owner\|admin\|merchandiser | — |
| `vendor.workHistory.*` | mut | add / update / remove | `{ items[] }` | owner\|admin\|merchandiser | — |
| `vendor.shareLink.create` | mut | `{ recipientLabel, expiresInDays }` | `{ token, url }` | owner\|admin\|merchandiser | 20/day |
| `vendor.shareLink.revoke` | mut | `{ token }` | `{ ok }` | same | — |
| `discover.search` | query | `{ q?, categories[]?, verifiedOnly, sort, cursor? }` | `{ items[], facets, total, nextCursor }` | buyer: any role | 60/min |
| `vendors.get` | query | `{ slug }` | `PublicVendorProfile` | buyer: any role | — |
| `relationships.bookmark` | mut | `{ vendorId, on }` | `{ relationship }` | buyer: owner\|admin | — |
| `relationships.manage` | mut | `{ vendorId, on }` | `{ relationship }` | buyer: owner\|admin | `RELATIONSHIP_HAS_OPEN_DISPUTE` |
| `relationships.recommend` | mut | `{ vendorId, on, note? }` | `{ relationship }` | buyer: owner\|admin | `MANAGED_RELATIONSHIP_REQUIRED` |
| `relationships.list` | query | `{ tab, cursor? }` | `{ items[], counts, nextCursor }` | buyer: any role | — |
| `workHistory.confirm` | mut | `{ entryId, response }` | `{ ok }` | buyer: owner\|admin | — |
| `messaging.threads` | query | `{ cursor? }` | `{ items[], nextCursor }` | authed | — |
| `messaging.thread` | query | `{ threadId, cursor? }` | `{ messages[], nextCursor }` | thread participant | — |
| `messaging.send` | mut | `{ threadId?, vendorId?, body, attachmentIds[], clientNonce }` | `{ message }` | see `FR-MSG-003` | 30/min; 10 new threads/h |
| `messaging.markRead` | mut | `{ threadId }` | `{ unreadCount }` | participant | — |
| `messaging.report` | mut | `{ threadId, reason }` | `{ ok }` | vendor participant | 5/day |
| `disputes.raise` | mut | `{ vendorId, category, subReason, orderReference?, description, evidenceIds[], idempotencyKey }` | `{ dispute }` | buyer: owner\|admin | 5/day |
| `disputes.list` | query | `{ cursor? }` | `{ items[], nextCursor }` | participant | — |
| `disputes.get` | query | `{ id }` | audience-scoped view (`FR-DSP-009`) | participant | — |
| `disputes.addRecord` | mut | `{ id, body, evidenceIds[] }` | `{ event }` | participant | `DISPUTE_CLOSED` |
| `disputes.respond` | mut | `{ id, body, evidenceIds[] }` | `{ dispute }` | vendor: owner\|admin\|merchandiser | — |
| `disputes.withdraw` | mut | `{ id }` | `{ dispute }` | buyer: owner\|admin | status-gated |
| ~~`notifications.list`~~ | query | — | — | **deferred** (`FR-SCOPE-018`) | — |
| `notifications.preferences.update` | mut | `{ key, enabled }` | `{ preferences }` | authed (own) | persisted, not enforced (`FR-NOTIF-008`) |
| `settings.account.update` | mut | `{ name?, jobTitle?, email?, phone? }` | `{ user }` | authed (own) | — |
| `settings.team.*` | mut | invite / updateRole / remove | `{ members[] }` | owner\|admin | — |
| `settings.deactivate` | mut | `{ confirm }` | `{ status }` | owner only | dispute-gated |

### 6.4a Demo Control router *(v3.0 — deleted at U-16)*

Mounted only when the build-time demo flag is set. Every procedure requires the `DEMO_CONTROL_SECRET` gate (`FR-DEMO-002`) and is unreachable from any marketplace session. Policies are `demoControl` — an operator gate, not a role.

| Procedure | Type | Input (abbrev.) | Output | Implements |
|---|---|---|---|---|
| `demo.overview` | query | — | `{ vendors[], disputes[] }` | `FR-DEMO-001` |
| `demo.vendor.get` | query | `{ companySlug }` | `{ case, checks[], documents[] }` | `FR-DEMO-001` |
| `demo.document.action` | mut | `{ documentId, action, reason? }` | `{ document, check }` | `FR-DEMO-003` / `FR-VER-013` |
| `demo.document.url` | query | `{ documentId }` | `{ url, expiresAt }` | `FR-DOC-008` (120s TTL, logged) |
| `demo.case.decide` | mut | `{ caseId, decision, reason?, version }` | `{ case }` | `FR-DEMO-004` / `FR-VER-014`, `FR-VER-015` |
| `demo.dispute.get` | query | `{ id }` | both-sides view | `FR-DSP-008` (partial) |
| `demo.dispute.decide` | mut | `{ id, outcome, reasoning, version }` | `{ dispute }` | `FR-DEMO-004` / `FR-DSP-010` |
| `demo.settings.update` | mut | `{ autoAdvance, delaySeconds, forcedFailures }` | `{ settings }` | `FR-DEMO-005` |
| `demo.reset` | mut | `{ confirm }` | `{ ok }` | `FR-DEMO-005` |

**AC (isolation):** GIVEN a production build THEN none of the above are mounted; GIVEN any vendor or buyer session THEN every one returns `FORBIDDEN` (`FR-ADM-001` AC-D1/AC-D2).

### 6.4b Admin router (separate deployment) *(deferred — restored at U-16)*

| Procedure | Type | Input (abbrev.) | Output | Policy |
|---|---|---|---|---|
| `adminAuth.login` | mut | `{ email, password }` \| SSO callback | `{ requires2fa }` | public (admin origin) |
| `adminAuth.verify2fa` | mut | `{ code }` | `{ sessionId }` | pending-2fa session |
| `dashboard.summary` | query | — | `{ kpis, attention[], teamActivity[] }` | any staff except read-only |
| `queue.list` | query | `{ tab, q?, cursor? }` | `{ items[], counts, nextCursor }` | super_admin \| reviewer |
| `queue.get` | query | `{ companySlug }` | `{ case, checks[], summary, auditTrail[] }` | super_admin \| reviewer |
| `queue.assign` | mut | `{ caseId, staffId? }` | `{ case }` | super_admin \| reviewer |
| `queue.checkAction` | mut | `{ checkId, action, reason?, version }` | `{ check }` | super_admin \| reviewer |
| `queue.decide` | mut | `{ caseId, decision, note?, version }` | `{ case }` | super_admin \| reviewer |
| `queue.documentUrl` | query | `{ documentId }` | `{ url, expiresAt }` | super_admin \| reviewer |
| `adminDisputes.list` | query | `{ tab, cursor? }` | `{ items[], counts, nextCursor }` | mediator \| reviewer(read) \| super_admin |
| `adminDisputes.get` | query | `{ id }` | full both-sides view | mediator \| super_admin |
| `adminDisputes.assign` / `.release` | mut | `{ id, staffId?, reason? }` | `{ dispute }` | mediator \| super_admin |
| `adminDisputes.decide` | mut | `{ id, outcome, reasoning, version }` | `{ dispute }` | mediator \| super_admin |
| `adminDisputes.messageParties` | mut | `{ id, body }` | `{ ok }` | mediator \| super_admin |
| `team.list` / `.invite` / `.resendInvite` / `.updateRole` / `.disable` | query/mut | — | `{ members[] }` | super_admin |
| `audit.search` | query | `{ q?, subject?, actor?, from?, to?, cursor? }` | `{ items[], nextCursor }` | super_admin \| read_only |
| `audit.export` | mut | `{ from, to, format }` | `{ downloadUrl }` \| `{ queued }` | super_admin \| read_only |
| `reports.kpis` / `.byCategory` / `.disputeOutcomes` / `.expiringCerts` | query | `{ from, to }` | panel data | any staff |
| `reports.notifyVendor` | mut | `{ documentId }` | `{ ok }` | super_admin \| reviewer |
| `reports.exportCsv` | mut | `{ report, from, to }` | `{ downloadUrl }` \| `{ queued }` | any staff; 10/h |
| `platformSettings.get` / `.update` | query/mut | settings payload | `{ settings }` | super_admin |

### 6.5 Realtime channels (SSE)

> **Demo (`FR-SCOPE-015`, restored at U-3):** no SSE. Each channel below is a **5-second focus-gated poll** of the corresponding query, keyed identically, so U-3 swaps the transport without changing call sites or authorization. The authorization AC below applies unchanged to the polled queries.

| Channel | Events | Subscriber | v3.0 |
|---|---|---|---|
| `thread:{id}` | `message.created`, `message.read`, `typing` | Both participants | polled (no typing indicator) |
| `company:{id}:verification` | `check.updated`, `case.decided` | Vendor members | polled |
| `company:{id}:notifications` | `notification.created`, `badge.updated` | Company members | **not built** (`FR-SCOPE-018`); the unread *message* badge is derived from the thread poll (`FR-MSG-007`) |
| `staff:queue` | `case.created`, `case.assigned`, `case.decided` | Staff (reviewer+) | **not built** (`FR-SCOPE-017`) |
| `dispute:{id}` | `event.created`, `dispute.decided` | Participants + mediator | polled, participants only |

**AC (channel authorization):** GIVEN a subscription request for a channel the session is not entitled to THEN the connection is refused, and no event for that channel is ever delivered on an existing connection.

---

## 7. Cross-cutting behavioural requirements

### FR-XC-001 — Every screen defines six states
**Priority:** Must

Every data-bearing surface must define and implement: **loading**, **empty**, **error**, **offline/degraded**, **partial-permission**, and **stale-data**. A screen shipped without all six defined is incomplete.

| State | Requirement |
|---|---|
| Loading | Skeleton matching final layout dimensions to avoid layout shift (`NFR-PERF-003`). Never a bare spinner on a full page. |
| Empty | Purposeful copy naming what would appear and the action that creates it. Never a blank region. |
| Error | Human-readable cause plus a retry affordance. Never a raw error code or stack. |
| Offline / degraded | A persistent banner; queued actions retry with their idempotency key; read views serve last-known data marked as such. |
| Partial permission | Controls the role cannot use are **absent**, not disabled-without-explanation. Where absence would confuse, an explanatory line states which role is required. |
| Stale data | When a record changed since load, a non-destructive banner offers reload; destructive collisions use optimistic locking (`FR-XC-003`). |

**AC-1** Every route in the traceability matrix (§10.1) marked built has all six states implemented and screenshot-tested. **Demo Control is the single exemption** (§4.12b) — it is an operator surface, not product, and is excluded by name rather than by omission.
**AC-2** GIVEN any list with zero rows THEN its defined empty state renders with actionable copy.

### FR-XC-002 — Empty state inventory
**Priority:** Must

| Surface | Empty copy |
|---|---|
| Discovery results | "No vendors match these filters." + Clear filters |
| Bookmarked | "You haven't bookmarked any vendors yet." + Browse vendors |
| Manage vendors | "No managed vendors yet. Add one from a vendor's profile." |
| Recommended | "You haven't recommended any vendors yet." |
| Messages (both sides) | Vendor: "No buyer conversations yet. Buyers will reach out once your profile is verified." Buyer: "No conversations yet. Message a vendor from their profile." |
| Disputes (both sides) | Buyer: "No disputes raised." Vendor: "No disputes have been raised against you." |
| Documents | *never empty* — always renders the effective requirement set |
| Portfolio photos | "Add photos of your work — finished garments, factory floor, fabric swatches." |
| Catalogue files | "Upload a PDF lookbook or product catalogue." |
| Work history | "Add the companies you've worked with and what you delivered." |
| Admin queue tab *(U-16)* | "Nothing in this tab right now." |
| Admin attention feed *(U-16)* | "Nothing needs your attention." |
| Audit log search *(U-16)* | "No events match this search." |
| Expiring certifications *(U-16)* | "No certifications expiring in this window." |
| Dispute outcomes report *(U-16)* | "No disputes resolved in this period." |
| Notification centre *(U-17)* | "You're all caught up." |

### FR-XC-003 — Concurrency and optimistic locking
**Priority:** Must · **Edge:** EC-008, EC-014, EC-015

**Behaviour:** Decision-bearing mutations carry a `version`; a mismatch returns `CONFLICT` naming the colliding actor. *(v3.0: `demo.case.decide`, `demo.document.action`, `demo.dispute.decide`; from U-16 their `queue.*` / `adminDisputes.*` equivalents. Locking is retained despite a single operator — a decision-bearing mutation without it is a defect waiting for the second user, and the AC below is cheap to keep passing.)* Non-destructive field edits use last-write-wins with a stale-data banner. Privileged-account guards use `SELECT … FOR UPDATE`.

**AC-1** GIVEN two reviewers submit a decision on one case THEN exactly one succeeds and the other receives a named-collision message.
**AC-2** GIVEN two members edit different profile fields concurrently THEN both persist without data loss.
**AC-3** GIVEN two members edit the same field concurrently THEN the later write wins and the earlier author sees a stale-data banner on their next interaction.

### FR-XC-004 — Idempotency
**Priority:** Must

**Behaviour:** Every create-or-charge mutation is idempotent by key: submission, dispute raise, message send, penny-drop initiation, notification dispatch *(U-17)*, and all background jobs.

**AC-1** GIVEN any listed mutation is invoked twice with the same key THEN exactly one effect occurs and both calls return the same result.
**AC-2** GIVEN any background job is redelivered THEN it produces no duplicate side effect.

### FR-XC-005 — Time, timezone and calendar
**Priority:** Must · **Edge:** EC-013, EC-027

**Behaviour:** All instants are stored UTC (`timestamptz`) and rendered in IST. All SLA and report boundaries use an IST business calendar including national public holidays, with configurable state-level holidays. One shared pure function computes every due date so vendor-facing and admin-facing dates cannot disagree.

**AC-1** GIVEN a dispute raised on the day before a 3-day holiday weekend with a 5-business-day target THEN the due date skips those days.
**AC-2** GIVEN a vendor-facing target date and the admin-facing date for the same case THEN they are identical.
**AC-3** GIVEN a client with a skewed system clock THEN server-computed dates are unaffected.

### FR-XC-006 — Text handling
**Priority:** Must · **Edge:** EC-028, EC-029

**Behaviour:** All free text is length-capped server-side with a client counter appearing at 80% of the cap. No silent truncation ever occurs. Unicode is stored NFC-normalised; emoji and non-Latin scripts are fully supported in names, messages and descriptions.

**AC-1** GIVEN text exceeding a cap WHEN submitted THEN it is rejected with the limit stated — never truncated and saved.
**AC-2** GIVEN a company name in Tamil script THEN it stores, renders and searches correctly.

### FR-XC-007 — Error message discipline
**Priority:** Must · **Security:** NFR-SEC-006

**Behaviour:** User-facing errors state the cause and the remedy without exposing internals — no provider names in vendor-facing failures, no stack traces, no SQL, no internal ids. Authentication errors are deliberately generic to prevent account enumeration.

**AC-1** GIVEN any error surface THEN no provider name, stack frame, or internal identifier appears.
**AC-2** GIVEN sign-in with a non-existent email versus a wrong password THEN the messages and response timings are indistinguishable.

---

## 8. Non-functional requirements

### 8.1 Privacy — the buyer-privacy boundary

#### NFR-PRIV-001 — Type-layer isolation
**Priority:** Must · **Arch:** §8.2 layer 1
The buyer-facing router returns a `PublicVendorProfile` type containing no document field. There is no shape in which a document could be serialised to a buyer.
**Verification:** compile-time type test plus router inspection asserting no document-bearing type is reachable from the buyer router.

#### NFR-PRIV-002 — Query-layer isolation
**Priority:** Must · **Arch:** §8.2 layer 2
Buyer-scoped repositories read from a `vendor_public_view` exposing check outcomes (`check_type`, `status`, `verified_at`, and `expires_on` for certifications) and joining no document table.
**Verification:** integration test asserting the view's column list excludes every document column.

#### NFR-PRIV-003 — Signing-layer isolation
**Priority:** Must · **Arch:** §8.2 layer 3
The presigned-URL service refuses to sign a document-bucket key for any actor whose account type is `buyer`, throws, and logs a security event.
**Verification:** integration test attempting to sign with a buyer context and asserting the throw and the log.

#### NFR-PRIV-004 — Infrastructure-layer isolation
**Priority:** Must · **Arch:** §8.2 layer 4
The storage layer denies buyer-scoped access to the documents bucket independently of application code. **Demo:** a Supabase RLS policy on `storage.objects` denies `select` on `documents` to any role other than the vendor/staff service role. **Production:** an IAM role with no `s3:GetObject` on that bucket. The guarantee is identical; the mechanism follows the platform.
**Verification:** policy assertion test in CI plus a live attempt with a buyer-scoped client expecting denial.

> This is the **only** privacy layer whose implementation changes for the demo, and it is substituted rather than dropped. All four layers remain active — the boundary is not weakened for cost.

#### NFR-PRIV-005 — Bank details are never exposed
**Priority:** Must
Bank account numbers are envelope-encrypted, rendered only as last-four, and never present in any buyer-facing or share-link payload. No visibility toggle exists for them.
**Verification:** payload-scanning test across every buyer and share-link endpoint.

#### NFR-PRIV-006 — Vendor dispute response confidentiality
**Priority:** Must · **PROVISIONAL** (OI-3)
No buyer-facing payload contains any substring of `disputes.vendor_response` prior to resolution.
**Verification:** integration test comparing the buyer payload against the stored response text.

### 8.2 Security

| ID | Requirement | Verification |
|---|---|---|
| `NFR-SEC-001` | TLS 1.3, HSTS with preload, TLS-only bucket policies. | SSL Labs A+ scan in CI. |
| `NFR-SEC-002` | Strict CSP with nonces (no `unsafe-inline`), `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, restrictive `Permissions-Policy`. | Header assertion test per route. |
| `NFR-SEC-003` | Passwords hashed with argon2id tuned to ≈250ms; breach-list checked on set. | Unit test of parameters and timing. |
| `NFR-SEC-004` | Every tRPC procedure declares an authorization policy. | CI lint rule fails the build otherwise. |
| `NFR-SEC-005` | Parameterised queries only; no string-built SQL. | Lint rule plus code review. |
| `NFR-SEC-006` | No account enumeration on any auth or sign-up surface. | Timing and response-equivalence test. |
| `NFR-SEC-007` | All uploads pass the scanner gate before retrievability; served `Content-Disposition: attachment` with `X-Content-Type-Options: nosniff`. **Demo: scanner stubbed** (`FR-SCOPE-012`, U-11) — the gate and headers are real, detection is not. | Injected-result test in integration suite; EICAR test on restoration. |
| `NFR-SEC-008` | Admin: invite-only, mandatory TOTP 2FA, idle timeout. **Demo (v3.0): not applicable — there is no admin console and no staff account to protect** (`FR-SCOPE-017`, U-16). Its replacement obligation: Demo Control is secret-gated, excluded from production builds, and unreachable from any marketplace session. | E2E journey 5 (Demo Control integrity). |
| `NFR-SEC-009` | Secrets in a managed secret store; none in the repo. | `git-secrets` pre-commit plus CI scan. |
| `NFR-SEC-010` | Dependency scanning with SBOM per release; no known criticals at release. | CI gate. |
| `NFR-SEC-011` | Third-party penetration test before public launch and annually; findings tracked to closure. **Deferred in demo** (`FR-SCOPE-016`, U-10) — a ₹1–5 lakh test of a system holding synthetic data. **Required before real data.** | Report sign-off. |
| `NFR-SEC-012` | Rate limits enforced per §6 with `Retry-After` and specific user-facing copy. | Integration test per limit. |

### 8.3 Performance

| ID | Metric | Target | Verification |
|---|---|---|---|
| `NFR-PERF-001` | LCP — discovery, mobile 4G | < 2.5s | Lighthouse CI |
| `NFR-PERF-002` | INP | < 200ms | Lighthouse CI / RUM |
| `NFR-PERF-003` | CLS | < 0.1 | Lighthouse CI |
| `NFR-PERF-004` | JS bundle — buyer discovery route | < 180KB gzipped | Bundle-size CI gate |
| `NFR-PERF-005` | p95 API latency (reads), warm | < 300ms | Seeded timing test. Cold-start and post-pause first requests are excluded and documented (ARCHITECTURE.md §26.3). |
| `NFR-PERF-006` | p95 discovery search | < 300ms | Seeded timing test |
| `NFR-PERF-007` | p95 upload intent | < 150ms | Seeded timing test |
| `NFR-PERF-008` | Automated verification check, end to end | < 30s p95 | Job metrics |
| `NFR-PERF-009` | Message delivery to recipient | < 5s p95 (polling, `FR-SCOPE-015`) | E2E timing assertion |
| `NFR-PERF-010` | Admin queue render, 1,000 open cases | < 1s p95 | *Deferred with the console (U-16).* Demo Control's list is seeded-scale and untimed |

### 8.4 Responsiveness & mobile

| ID | Requirement | Verification |
|---|---|---|
| `NFR-RESP-001` | Single responsive codebase; no separate mobile routes or app. | Route inspection. |
| `NFR-RESP-002` | Breakpoints: base / 640 / 768 / 1024 / 1280 with the layout translations in ARCHITECTURE.md §20.2. | Visual regression at 3 widths. |
| `NFR-RESP-003` | No horizontal page scroll at any width ≥320px; wide content scrolls within its own container. | Automated overflow check per route. |
| `NFR-RESP-004` | Tap targets ≥44×44px; inputs ≥16px font to prevent iOS auto-zoom. | Automated measurement in Playwright. |
| `NFR-RESP-005` | Sticky composers use `dvh` and `visualViewport` so the mobile keyboard never occludes them. | Manual device test per release. |
| `NFR-RESP-006` | Theme is set once per route group; no component branches on theme. | Lint rule plus Storybook dual-theme snapshots. |
| `NFR-RESP-007` | Safe-area insets respected for bottom navigation on notched devices. | Device test. |
| `NFR-RESP-008` | Desktop-only surfaces render their defined interstitial, never a broken layout (`FR-ONB-007`, `FR-ADM-007`). | E2E journey 8. |
| `NFR-RESP-009` | Camera capture available for document upload on mobile with HEIC conversion. | Device test + `FR-DOC-004`. |

### 8.5 Accessibility

| ID | Requirement | Verification |
|---|---|---|
| `NFR-A11Y-001` | WCAG 2.2 AA; zero critical axe violations blocks release. | axe in Playwright, all routes. |
| `NFR-A11Y-002` | Status is never conveyed by colour alone — every status chip carries text, and icons where tone alone is ambiguous. | Manual review against §2.7. |
| `NFR-A11Y-003` | Every drag-and-drop zone has an equivalent keyboard-accessible control. | Keyboard-only E2E pass. |
| `NFR-A11Y-004` | Contrast ≥4.5:1 for body text and ≥3:1 for large text, verified against **both** token sets. | Automated contrast check in CI. |
| `NFR-A11Y-005` | Visible focus indicators on all interactive elements, tokenised per theme. | Visual regression. |
| `NFR-A11Y-006` | Form errors associated via `aria-describedby`; error summaries are focus-managed. | axe + manual screen-reader pass. |
| `NFR-A11Y-007` | The 6-box OTP input is a labelled group supporting paste, arrow keys and backspace navigation. | Manual test. |
| `NFR-A11Y-008` | Dialogs trap focus, restore it on close, and close on Escape. | Radix primitives + axe. |

### 8.6 Availability & resilience

| ID | Requirement | Verification |
|---|---|---|
| `NFR-AVAIL-001` | **Demo: no availability target.** The free-tier database pauses after ~7 days idle and resumes in seconds on first request; serverless cold starts add a few hundred ms. Both are documented operational facts, not defects (ARCHITECTURE.md §26.3). 99.5% applies from U-15. | Documented; not measured in demo. |
| `NFR-AVAIL-002` | No external provider outage blocks vendor onboarding or profile management; work degrades to the manual queue. | Chaos test with providers disabled. |
| `NFR-AVAIL-003` | **Demo: no backup guarantee.** The free tier has no point-in-time recovery; the recovery plan is re-running migrations and `pnpm seed`, which is sufficient for synthetic data and sufficient for nothing else. RPO ≤5 min / RTO ≤1 hour applies from U-15. | Seed script tested each release. |
| `NFR-AVAIL-004` | Failed scheduled tasks are recorded to `job_runs` with task, outcome and error — never silently dropped. **Demo:** the write is real; the surface that displays it is Demo Control rather than an admin ops page. | Fault-injection test. |
| `NFR-AVAIL-005` | Atomic deploys with one-click rollback to any previous deployment. | Deploy pipeline test. |
| `NFR-AVAIL-006` | Migrations are backward-compatible (expand/contract), so rollback never faces an incompatible schema. | Migration review checklist. |

### 8.7 Observability

| ID | Requirement | Verification |
|---|---|---|
| `NFR-OBS-001` | **Demo: dropped** (U-8). `request_id` correlation in structured logs replaces distributed tracing at this scale. | Log correlation check. |
| `NFR-OBS-002` | Structured JSON logs carrying request/company/actor ids, with a PII scrubber removing document contents, message bodies, OTPs and bank numbers. | Log-scanning test. |
| `NFR-OBS-003` | The same business questions — queue depth by status, SLA breaches, verification outcomes by check type, `job_runs` history — answered by live SQL instead of a metrics stack. **Demo (v3.0): run as SQL directly**; the ops page arrives with the console (U-16). | Documented query set, reviewed. |
| `NFR-OBS-004` | **Demo: no paging and no in-app alert surface.** The nightly run writes failures into `job_runs`; reading them is a query. Real alerting returns at U-8. | `job_runs` fault-injection test. |

### 8.8 Compliance & data

| ID | Requirement | Verification |
|---|---|---|
| `NFR-COMP-001` | Database and storage region set to Mumbai; hosting edge is global. **Acceptable in demo only because no personal data exists** (`NFR-COMP-005`). Full residency guarantees at U-9. | Configuration check. |
| `NFR-COMP-002` | DPDP Act 2023: consent capture with purpose statement at sign-up; data-principal access, correction and erasure workflows; breach-notification runbook; published DPO contact. **Demo (v3.0): consent capture at sign-up is built and operates on synthetic records. The erasure workflow is deferred with the console** (`FR-SET-007`) — it is staff-executed and there is no staff. **Legal review is a gate before real data, not before the demo** (U-9). | Legal review sign-off before U-9. |
| `NFR-COMP-003` | Audit entries retained 7 years; PII minimised at write (`FR-AUDIT-007`). | Retention policy test. |
| `NFR-COMP-004` | Audit exports written to WORM storage with 7-year Object Lock in COMPLIANCE mode. **Demo: on-demand signed export instead** (`FR-AUDIT-004`, U-4); tamper-evidence preserved by the hash chain. | Delete-attempt test on restoration. |
| `NFR-COMP-005` | **Synthetic data only.** No real GST certificate, PAN, bank detail, or personal record enters the demo. A persistent "Demo environment — synthetic data only" banner is displayed on every page, and every seeded record is traceable to the seed script. **This requirement is what licenses every other demo deferral; if it fails, they all become defects.** | Banner presence asserted in E2E; seed-provenance check in release review. |
| `NFR-DATA-001` | Documents are never hard-deleted; replacement creates a version chain. | `FR-DOC-005` tests. |
| `NFR-DATA-002` | **Demo: no backups.** Recovery is migrations + `pnpm seed`. Acceptable for synthetic data only. Automated backups with 35-day retention from U-15. | Seed script tested each release. |
| `NFR-DATA-003` | Field-level authenticated encryption (AES-256-GCM) for bank account numbers and TOTP secrets, key from an environment secret. **Demo:** no managed KMS on the free tier; the key rotates to KMS-managed at U-5. Encryption itself is real. | Database dump inspection. |
| `NFR-DATA-004` | Deactivation is soft; no destructive delete path exists in the application. | Router inspection. |
| `NFR-DATA-005` | Configuration is validated at boot; the process refuses to start on a missing or malformed value. | Boot test with a broken env. |
| `NFR-DATA-008` | Copy lives in message catalogues from day one; English is the only shipped locale in v1. | Extraction lint — no hardcoded user-facing strings in components. |

---

## 9. Edge case requirements

Each entry is a testable requirement. Cross-references point to the governing functional requirement.

### Onboarding & profile

| ID | Case | Required behaviour | AC |
|---|---|---|---|
| `EC-001` | Vendor abandons onboarding mid-wizard | Autosave on blur; resume at furthest incomplete step; reminders at 24h and 72h only (`FR-ONB-002`) | Exactly two reminders sent; resume lands past completed steps |
| `EC-002` | Categories changed after submission | Requirement set recomputed; new documents surfaced by name; case returns to `manual_review` (`FR-ONB-008`) | Vendor sees which documents the change added |
| `EC-003` | HEIC/HEIF upload from iPhone | Converted server-side to JPEG (`FR-DOC-004`) | Upload succeeds and renders in all target browsers |
| `EC-004` | File extension lies about content | MIME sniffed from magic bytes; rejected with a type-mismatch message (`FR-DOC-002`) | `.pdf` containing `MZ` header is rejected and the object deleted |
| `EC-005` | Same file uploaded for two document types | Permitted; reviewer sees a duplicate advisory (`FR-DOC-010`) | Advisory renders on both rows of the review surface (Demo Control in v3.0, A3 from U-16); nothing is sent to the vendor |
| `EC-006` | Double-click on "Submit for verification" | Idempotency key + unique partial index (`FR-VER-003`) | Exactly one case exists |
| `EC-007` | Duplicate message send on a flaky connection | `client_nonce` dedupe (`FR-MSG-004`) | Exactly one message row |
| `EC-008` | Two team members edit the profile simultaneously | Field-level last-write-wins with a stale-data banner; document actions use optimistic locking (`FR-XC-003`) | No silent loss on document actions |
| `EC-009` | Sole owner attempts to leave or be demoted | Blocked; ownership transfer requires nominee acceptance (`FR-AUTH-014`) | `LAST_OWNER` returned |
| `EC-010` | Invite sent to an email already in another company | Rejected with an explanatory message (`FR-AUTH-013`) | `USER_ALREADY_IN_COMPANY` returned; no invite link is generated |

### Verification & integrations

| ID | Case | Required behaviour | AC |
|---|---|---|---|
| `EC-011` | SMS template not DLT-registered | Startup assertion fails the deploy (`FR-NOTIF-005`). **Demo: not applicable** — there is no messaging channel of any kind (`FR-SCOPE-018`); the assertion returns with SMS at U-7 | *(on restoration)* With SMS enabled and a template lacking a DLT id, the app refuses to boot, naming the template |
| `EC-012` | GSTIN legal name differs cosmetically | Normalised fuzzy match; reviewer sees both strings and a likely-match classification (`FR-VER-005`) | "Pvt Ltd" ≡ "Private Limited" classifies as likely-match |
| `EC-013` | SLA due date lands on a public holiday | Business calendar with national plus configurable state holidays (`FR-XC-005`) | Due date skips holidays |
| `EC-014` | Two reviewers open the same case | Optimistic locking with a named-collision message (`FR-VER-014`) | Exactly one decision persists |
| `EC-015` | Last super admin demotes themselves | Blocked inside a locking transaction (`FR-AUTH-043`) | *Deferred with the console (U-16).* The equivalent marketplace case — last owner (`EC-009`, `FR-AUTH-014`) — **is** tested in v3.0 |
| `EC-016` | Penny-drop succeeds but no callback arrives | Reconciliation by provider reference; idempotency prevents re-charge (`FR-VER-007`) | ₹1 charged exactly once |
| `EC-017` | GST cancelled after approval | Quarterly re-validation flags for staff review; never silent delist (`FR-VER-016`) | *Re-validation deferred (U-16).* The invariant is asserted structurally in v3.0: no code path moves an approved case out of `approved` without an operator action |
| `EC-018` | Certification expires during an open dispute | Independent lifecycles; expiry is mediation context only | Dispute is unaffected; score recomputed |
| `EC-019` | Required-document rules changed mid-review | In-flight cases keep their snapshot (`FR-VER-002`) | Denominator unchanged for in-flight cases |
| `EC-020` | Buyer mass-messages every vendor | Rate limits plus report/block (`FR-MSG-008`) | 11th new thread in an hour is refused |

### Discovery, relationships & disputes

| ID | Case | Required behaviour | AC |
|---|---|---|---|
| `EC-021` | Vendor deactivates while bookmarked or managed | Card renders "No longer available"; relationship and messages persist read-only (`FR-REL-007`, `FR-MSG-009`) | Buyer retains full message history |
| `EC-022` | Report period has zero prior data | Delta renders "—", never "∞%" or "NaN%" (`FR-RPT-001`) | *Deferred with reports (U-16)* |
| `EC-023` | Dispute raised immediately after adding a managed vendor | Permitted; no waiting period; rate limit of 5/day applies | Dispute is created successfully |
| `EC-024` | Sign-up email enumeration attempt | Collision revealed only post-identity-verification; generic pre-verification responses (`FR-AUTH-005`) | Responses for existing and non-existing emails are indistinguishable |
| `EC-025` | Share link forwarded beyond the intended recipient | Per-recipient, revocable, expiring, access-logged tokens (`FR-VPROF-012`) | Revocation takes effect immediately |
| `EC-026` | Bookmarked vendor is subsequently rejected | Vendor leaves discovery; the bookmark renders "Verification pending" and never discloses rejection (`FR-VER-015`) | No buyer-facing surface exposes the rejection |
| `EC-027` | Clock skew / timezone confusion | UTC storage, IST rendering, server-computed dates (`FR-XC-005`) | Client clock skew does not alter displayed due dates |
| `EC-028` | Extremely long free text | Server-enforced caps; client counter at 80%; no silent truncation (`FR-XC-006`) | Over-cap input is rejected, never truncated |
| `EC-029` | Emoji or non-Latin company names | UTF-8 throughout; transliterated slug with numeric fallback (`FR-VPROF-011`) | Devanagari name yields a valid non-empty slug |
| `EC-030` | Profile with zero portfolio, work history or about text | Every section renders its defined empty state; completeness reflects the gap (`FR-XC-002`) | No page error; prompts name the gap |

### Additional cases surfaced during specification

| ID | Case | Required behaviour | AC |
|---|---|---|---|
| `EC-031` | Vendor replaces an already-verified document | Check returns to `in_review`; profile stays published; staff see it flagged (`FR-DOC-006`) | `published_at` unchanged |
| `EC-032` | Vendor never re-uploads within the grace period | Notify, flag for staff; **never** auto-reject (`FR-DOC-011`) | No automatic rejection or delisting |
| `EC-033` | Vendor does not respond to a dispute | Auto-advance to `ready_for_decision` with a lapse event (`FR-DSP-006`) | Mediator can still decide |
| `EC-034` | Buyer deactivates mid-dispute | Dispute continues to resolution (`FR-DSP-013`) | Mediator can decide |
| `EC-035` | Vendor deactivates mid-dispute | Deactivation allowed; reactivation blocked until resolution (`FR-DSP-013`) | Reactivation refused with a reason |
| `EC-036` | Staff member disabled with open assigned cases | Reassignment required before disabling completes (`FR-VER-012`, `FR-DSP-014`) | No orphaned cases |
| `EC-037` | Buyer confirms "didn't work with them" on a work-history claim | Excluded from the score; entry flagged for staff (`FR-TRUST-004`) | Entry appears in the staff attention feed |
| `EC-038` | SSO-only user disconnects their SSO provider | Refused until a password is set (`FR-SET-001`) | Account cannot become unreachable |
| `EC-039` | Antivirus scanner unavailable | `scan_status='error'`; one rescan; then manual staff attention; file stays unretrievable | File is never served while unscanned (tested with an injected error result in the demo) |
| `EC-040` | Two buyers recommend the same vendor within a day | Both count, subject to the per-buyer cap and the 90-day weighting (`FR-TRUST-003`) | Component increments per distinct buyer only |

---

## 10. Traceability matrices

### 10.1 Screen → requirements

All 46 mockup screens plus 4 screens required by the requirements but absent from the mockups (marked ⚠ *design needed*). **The `v3.0` column states what is built now** — 39 screens: 35 mocked screens, 3 unmocked vendor/buyer screens, and Demo Control. The 11 admin screens are deferred to U-16; `/verify-email` is deferred to U-17 with the email channel.

| Screen | Route | Requirements | v3.0 |
|---|---|---|---|
| V1 | `/login` | FR-AUTH-001, 008; FR-XC-007; NFR-RESP-002 | ✅ |
| V1b | `/signup` | FR-AUTH-001, 002, 005, 006; §5.2 | ✅ |
| V2 | `/onboarding/domain` | FR-ONB-001, 002, 003; FR-VER-001; §5.3 | ✅ |
| V3 | `/onboarding/profile` | FR-ONB-001, 002, 004; FR-AUTH-013, 040; §5.3 | ✅ |
| V4 | `/onboarding/documents` | FR-ONB-001, 002, 005, 007; FR-DOC-001–004; FR-VER-001, 003; §5.4 | ✅ |
| V4b | `/onboarding/submitted` | FR-ONB-006; FR-VER-003 | ✅ |
| V5 | `/verification` | FR-VER-009, 010; FR-DOC-011; FR-XC-001 | ✅ |
| V6 | `/profile` | FR-VPROF-001–003, 006, 009, 012; FR-TRUST-001; FR-VER-010, 017 | ✅ |
| V7 | `/portfolio` | FR-VPROF-004–008; FR-DOC-001–004; §5.5 | ✅ |
| V8 | `/documents` | FR-DOC-005–008, 011; FR-XC-001 | ✅ |
| V9 | `/messages` | FR-MSG-001–009 | ✅ |
| V10 | `/settings` | FR-SET-001, 002; FR-AUTH-008, 013; FR-NOTIF-008 | ✅ (preferences persist only) |
| ⚠ | `/verify-email` | FR-AUTH-006 — *no mockup* | ⛔ U-17 — auto-verified in v3.0 |
| ⚠ | `/disputes` (vendor) | FR-DSP-004, 005 — *no mockup; **design needed*** | ✅ **OI-6 blocks Phase 5** |
| ⚠ | `/disputes/[id]` (vendor) | FR-DSP-004, 005, 006, 009 — *no mockup; **design needed*** | ✅ **OI-6 blocks Phase 5** |
| B1 | `/signup` (buyer) | FR-AUTH-001, 003, 005, 006; §5.2 | ✅ |
| B2 | `/discover` | FR-DISC-001–006; FR-REL-002; FR-XC-002 | ✅ |
| B3 | `/vendors/[slug]` | FR-VPROF-010; FR-REL-002, 003, 006; FR-TRUST-001; FR-VER-017; NFR-PRIV-001–005 | ✅ |
| B3b | `/vendors/[slug]` (confirmed) | FR-REL-003 | ✅ |
| B4 | `/bookmarked` | FR-REL-001, 002; FR-XC-002 | ✅ |
| B5 | `/working-with` | FR-REL-001, 004, 005; FR-DSP-001; §5.6 | ✅ |
| B6 | `/messages` (buyer) | FR-MSG-001–009 | ✅ |
| B7 | `/disputes` | FR-DSP-002; FR-XC-002 | ✅ |
| B8 | `/disputes/[id]` | FR-DSP-003, 009, 011, 012 | ✅ |
| ⚠ | `/settings` (buyer) | FR-SET-001, 002; FR-AUTH-041 — *no mockup* | ✅ (OI-7) |
| **DC** | **`/demo-control`** | **FR-DEMO-001–005; FR-VER-013, 014, 015; FR-DSP-008, 010; FR-DOC-008; §5.7b** | ✅ **v3.0 only** |
| A0 | `/login` (admin) | FR-AUTH-009, 012; FR-ADM-001; NFR-SEC-006, 008 | ⛔ U-16 |
| A0b | `/login/verify` | FR-AUTH-010; NFR-A11Y-007 | ⛔ U-16 |
| A1 | `/dashboard` | FR-ADM-003, 004, 005; FR-VER-012 | ⛔ U-16 |
| A2 | `/queue` | FR-VER-011, 012; FR-ADM-002 | ⛔ U-16 |
| A3 | `/queue/[slug]` | FR-VER-013, 014, 015; FR-DOC-008; FR-XC-003 | ⛔ U-16 — **behaviour built on DC** |
| A4 | `/disputes` (admin) | FR-DSP-007 | ⛔ U-16 |
| A5 | `/disputes/[id]` (admin) | FR-DSP-008, 009, 010, 014 | ⛔ U-16 — **decision built on DC** |
| A6 | `/team` | FR-ADM-006; FR-AUTH-013, 042, 043 | ⛔ U-16 |
| A7 | `/audit-log` | FR-AUDIT-001–007 | ⛔ U-16 — **entries still written** |
| A8 | `/reports` | FR-RPT-001–006; FR-VER-017 | ⛔ U-16 |
| A9 | `/settings` (admin) | FR-SET-003–006; FR-VER-001, 002 | ⛔ U-16 — **values seeded** |
| MV1 | `/login` @390px | FR-AUTH-001; NFR-RESP-002, 004 | ✅ |
| MV1b | `/onboarding/domain` @390px | FR-ONB-003; NFR-RESP-002 | ✅ |
| MV2 | `/verification` @390px | FR-VER-009; NFR-RESP-002 | ✅ |
| MV3 | `/profile` @390px | FR-VPROF-001; NFR-RESP-002 | ✅ |
| MV4 | `/profile` detail @390px | FR-TRUST-001; FR-VPROF-006; FR-AUTH-040 | ✅ |
| M1 | `/discover` @390px | FR-DISC-001, 002; NFR-RESP-002, 003 | ✅ |
| M2 | `/vendors/[slug]` @390px | FR-VPROF-010; FR-TRUST-001 | ✅ |
| M3 | `/working-with` @390px | FR-REL-004; FR-DSP-001 | ✅ |
| M4 | `/messages` @390px | FR-MSG-002, 005, 006; NFR-RESP-005 | ✅ |
| M5 | `/disputes` @390px | FR-DSP-002 | ✅ |
| — | Onboarding step 3 @<768px | FR-ONB-007; NFR-RESP-008 | ✅ |
| — | Admin console @<1024px | FR-ADM-007; NFR-RESP-008 | ⛔ U-16 |

**Coverage:** 46/46 mockup screens mapped; 4 additional screens identified as required but unmocked; 1 demo-only screen added. **Built in v3.0: 39.** Deferred: 11 admin screens (U-16) + `/verify-email` (U-17).

### 10.2 PRD section → requirements

| PRD § | Topic | Requirements |
|---|---|---|
| §1 | Product summary | — (context) |
| §2 | Goals | Covered transitively by §4 domains |
| §3 | Non-goals | FR-SCOPE-001–008 |
| §4.1 | Vendor roles | FR-AUTH-040 |
| §4.2 | Buyer role gap | FR-AUTH-041 |
| §4.3 | Staff roles | FR-AUTH-042, 043 |
| §4.5 | Account-type exclusivity | FR-AUTH-004, 005; EC-024 |
| §5 | Category taxonomy | §2.1; FR-ONB-003; FR-VER-001; FR-ONB-008 |
| §6.1 | Verification checks | §2.3; FR-VER-001, 004, 005, 007 |
| §6.2 | Verification lifecycle | FR-VER-003, 008–017; FR-DOC-009, 011 |
| §6.3 | Privacy rule | NFR-PRIV-001–005; FR-VPROF-010 |
| §6.4 | Trust score | FR-TRUST-001–006 |
| §7.1 | Vendor sign-in/up | FR-AUTH-001, 002, 006 |
| §7.2 | Onboarding wizard | FR-ONB-001–006 |
| §7.3 | Verification status | FR-VER-009, 010 |
| §7.4 | Trust profile & sharing | FR-VPROF-001–003, 012 |
| §7.5 | Portfolio | FR-VPROF-004–008 |
| §7.6 | Documents | FR-DOC-005–008 |
| §7.7 | Vendor messages | FR-MSG-001–009 |
| §7.8 | Vendor settings | FR-SET-001, 002; FR-NOTIF-008 *(preferences persist, enforce nothing)* |
| §7.9 | Mobile vendor screens | NFR-RESP-001–009; FR-ONB-007 |
| §8.1 | Buyer navigation | FR-ADM-002 (pattern); FR-DISC-006 |
| §8.2 | Buyer sign-up | FR-AUTH-003 |
| §8.3 | Discovery | FR-DISC-001–005 |
| §8.4 | Buyer vendor profile | FR-VPROF-010; FR-REL-003 |
| §8.5 | Relationship model | FR-REL-001–007 |
| §8.6 | Buyer disputes | FR-DSP-001–003, 009, 011, 012 |
| §8.7 | Buyer messages | FR-MSG-001–009 |
| §8.8 | Mobile buyer screens | NFR-RESP-001–009 |
| §9.1 | Admin navigation | FR-ADM-002 — *deferred U-16* |
| §9.2 | Admin auth | FR-AUTH-009–011; FR-ADM-001 — *deferred U-16*; FR-AUTH-012 built for marketplace |
| §9.3 | Admin dashboard | FR-ADM-003–005 — *deferred U-16* |
| §9.4 | Queue & review | FR-VER-011, 012 *deferred U-16*; **FR-VER-013–015 built on Demo Control** |
| §9.5 | Dispute mediation | FR-DSP-005, 006 built (vendor side); FR-DSP-007, 014 *deferred U-16*; FR-DSP-008 partial; **FR-DSP-009, 010 built** |
| §9.6 | Team & roles | FR-ADM-006; FR-AUTH-043 — *deferred U-16* (vendor/buyer team access via FR-AUTH-013 is built) |
| §9.7 | Audit log | FR-AUDIT-001, 002, 007 built (write path); FR-AUDIT-003–006 *deferred* |
| §9.8 | Reports | FR-RPT-001–006 — *deferred U-16* |
| §9.9 | Platform settings | FR-SET-003, 004 seeded; FR-SET-005, 006 *deferred U-16* |
| — | **Demo Control** *(v3.0 only, PRD §9 demo note)* | **FR-DEMO-001–005** |
| §10 | Data entities | §5 of ARCHITECTURE.md; FR-AUTH-044 |
| §11 | Non-functional | §8 in full |
| §12 | Open questions | §12 below |
| §13 | Screen inventory | §10.1 |

**Coverage:** every numbered PRD section maps to at least one requirement or is explicitly contextual.

### 10.3 Requirement → release-blocking test

Mapped to the E2E journeys in ARCHITECTURE.md §25.

| Journey | Requirements proven |
|---|---|
| **1. Vendor signup → onboarding → auto checks → manual review → approve *(from Demo Control)* → discoverable** | FR-AUTH-001–006; FR-ONB-001–006; FR-DOC-001–004; FR-VER-001–004, 008, 009, 014; FR-DEMO-004; FR-DISC-001 |
| **2. Document rejection with a reason → vendor sees it verbatim → re-upload → re-review → approval** | FR-VER-013; FR-DEMO-003; FR-DOC-005, 006, 007, 011; EC-031, EC-032 |
| **3. Buyer signup → discover → profile → bookmark → manage → message → recommend** | FR-AUTH-003; FR-DISC-001–004; FR-VPROF-010; FR-REL-001–003, 006; FR-MSG-001–007 |
| **4. Dispute raised → vendor responds → decision issued *(from Demo Control)* → reasoning published to both → score updated** | FR-DSP-001–012; FR-DEMO-004; FR-TRUST-001, 005 |
| **5. Demo Control integrity — gate refuses, no auto-approve, every action attributed** | FR-DEMO-001–005; FR-ADM-001 AC-D1/D2; FR-VER-014 AC-6; FR-DOC-008; FR-AUDIT-001, 002 |
| **6. Certification expiry → "expires soon" on the buyer and vendor profile → expiry → vendor stays published** | FR-DOC-009; FR-VER-017 AC-D1; FR-TRUST-002; FR-SET-003 AC-D2 |
| **7. Privacy assertion — buyer denied at every path** | NFR-PRIV-001–006; FR-VPROF-003, 010; FR-DSP-009 |
| **8. Mobile — vendor status & buyer journey @390px; onboarding step 3 shows its desktop interstitial** | NFR-RESP-001–009; FR-ONB-007 |

**Journey 5 replaces v2.0's "Admin SSO + 2FA → queue → decision → audit chain intact".** It is not a lighter test: it asserts the two things the admin console was trusted to guarantee — that **approval cannot happen without a human** (`FR-VER-014` AC-6, `FR-DEMO-004` AC-4) and that **every decision is attributed** (`FR-DEMO-002`) — plus the isolation of the demo surface itself. The hash-chain assertion drops with `FR-AUDIT-003`; the append-only assertion stays.

---


