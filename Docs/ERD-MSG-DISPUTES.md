# TrustBridge ERD — Messaging & disputes

**Status:** v3.0 — demo build, vendor + buyer scope
**Parent:** [`ERD.md`](./ERD.md) — scope, canonical enumerations (§2), Definition of Done and release gates (§11), open items (§12)

> MSG (§4.8) and DSP (§4.9) requirement families — the two flows that need both sides built.
>
> **Load this file when:** building threads, the message UI, attachments, or any part of the dispute lifecycle — Phases 4 and 5.
>
> **You almost always also need `ERD.md`** — it holds the enumerations every requirement here references. Do not load the other `ERD-*.md` files unless the task spans them.

---

### 4.8 MSG — messaging

#### FR-MSG-001 — Thread model
**Priority:** Must · **Source:** PRD §7.7, §8.7 · **Screens:** V9, B6, M4

**Behaviour:** Exactly one thread per (buyer, vendor) pair, created on first message. A unique constraint plus `ON CONFLICT DO NOTHING` resolves the race where both sides initiate simultaneously.

**AC-1** GIVEN both parties send a first message concurrently THEN exactly one thread exists and both messages are attached to it.
**AC-2** GIVEN a thread exists THEN a second attempt to create one for the same pair returns the existing thread.

#### FR-MSG-002 — Two-pane inbox (both sides)
**Priority:** Must · **Source:** PRD §7.7, §8.7 · **Screens:** V9 (vendor), B6 (buyer), M4 (mobile)

**Behaviour:** Conversation list showing counterparty name, timestamp, truncated preview and unread emphasis; thread pane with bubbles (self right-aligned in the accent colour, counterparty left-aligned on surface); composer with attach and send. The buyer thread header offers "View profile". Both sides render in their own theme.

**AC-1** GIVEN a vendor session THEN V9 renders in the Industry theme; GIVEN a buyer session THEN B6 renders in the editorial theme.
**AC-2** GIVEN an unread thread THEN it renders with unread emphasis and is counted in the nav badge.
**AC-3** GIVEN a thread is opened THEN its messages are marked read and the badge decrements accordingly.
**AC-4** GIVEN no threads exist THEN a defined empty state renders on both sides.

#### FR-MSG-003 — Buyers initiate; vendors reply
**Priority:** Must · **Source:** PRD §11, §7.7 · **Arch:** §12.2

**Behaviour:** A buyer may initiate a thread with any published vendor. A vendor may only send within an existing thread. There is no vendor-side "find a buyer" or cold-outreach path.

**AC-1** GIVEN a vendor session WHEN thread creation is invoked directly against the API THEN `FORBIDDEN` is returned.
**AC-2** GIVEN a buyer messages an unpublished vendor THEN `NOT_FOUND` is returned.

#### FR-MSG-004 — Message send idempotency
**Priority:** Must · **Arch:** §12.2 · **Edge:** EC-007

**Behaviour:** Every send carries a `client_nonce`. A duplicate nonce returns the existing message rather than creating a second.

**AC-1** GIVEN the same nonce is submitted twice THEN exactly one message row exists and both responses reference it.
**AC-2** GIVEN a send times out client-side and is retried with the same nonce THEN no duplicate appears in the thread.

#### FR-MSG-005 — Attachments
**Priority:** Must · **Source:** PRD §7.7 · **Screens:** V9, B6, M4

**Behaviour:** Attachments follow the §4.3 upload pipeline and render as file cards showing name and size. An attachment pending scan renders "Scanning…" with no download control. **Unverified vendors cannot send attachments** — this limits use of the platform as an anonymous file-distribution channel — though they may receive and read them.

**AC-1** GIVEN an unapproved vendor WHEN an attachment send is attempted THEN `VERIFICATION_REQUIRED` is returned with an explanatory message.
**AC-2** GIVEN an attachment with `scan_status='pending'` THEN the recipient sees "Scanning…" and no download control.
**AC-3** GIVEN an infected attachment THEN it is never downloadable and the sender is notified.

#### FR-MSG-006 — Realtime delivery
**Priority:** Must · **Arch:** §12.1

**Behaviour:** Messages, read receipts and unread counts reach the recipient by **polling** — TanStack Query `refetchInterval` at 5s while the thread is focused, suspended while the tab is hidden, and refetched on focus. No long-lived connection is held.

> **Demo rationale (`FR-SCOPE-015`, upgrade U-3):** at two users, polling is within five seconds of push and removes a deployable, a Redis instance and a reconnection protocol. Supabase Realtime replaces `refetchInterval` at the query-hook layer when push is needed.

**AC-1** GIVEN both parties have the thread open THEN a sent message appears to the recipient within 5 seconds.
**AC-2** GIVEN the tab is hidden THEN no polling requests are issued for that view.
**AC-3** GIVEN the tab regains focus after 60 seconds THEN all missed messages appear exactly once, in order, on the next fetch.
**AC-4** GIVEN a failed fetch THEN the client retries with backoff and surfaces a reconnecting state rather than silently stalling.

#### FR-MSG-007 — Unread count consistency
**Priority:** Must · **Arch:** §12.2

**Behaviour:** Unread counts are denormalised on the thread and updated in the same transaction as the message insert, so the nav badge can never disagree with the thread list.

**AC-1** GIVEN a message insert fails THEN no unread increment persists.
**AC-2** GIVEN a nav badge shows 3 THEN exactly 3 threads render with unread emphasis.

#### FR-MSG-008 — Rate limiting and abuse controls
**Priority:** Must · **Arch:** §12.2, §21.3 · **Edge:** EC-020

**Behaviour:** 30 messages/minute/user; 10 new-thread initiations/hour/buyer company. A vendor may report a buyer; three reports auto-flag the buyer company for staff review. A blocked pair's thread becomes read-only for both sides.

**AC-1** GIVEN 31 messages within a minute THEN the 31st returns 429 with `Retry-After` and a specific user-facing message.
**AC-2** GIVEN an 11th new thread within an hour THEN it is refused with a specific message.
**AC-3** GIVEN three reports against one buyer company THEN it appears in the admin attention feed.
**AC-4** GIVEN a blocked pair THEN neither side can send and both can still read history.

#### FR-MSG-009 — Message retention on deactivation
**Priority:** Must · **Edge:** EC-021

**Behaviour:** A deactivated company's threads become read-only for the counterparty rather than disappearing — the counterparty may need the record for a dispute.

**AC-1** GIVEN a vendor deactivates THEN the buyer can still read the full thread and cannot send.

---

### 4.9 DSP — disputes

#### FR-DSP-001 — Raising a dispute (buyer side)
**Priority:** Must · **Source:** PRD §8.6 · **Screens:** B5 modal, M3

**Preconditions (all enforced server-side, not merely by hiding the control):** the actor's company is `account_type='buyer'`; an active relationship with `managed_since IS NOT NULL` exists; no open dispute exists for that pair **with the same order reference**.
**Behaviour:** Modal fields: Issue category (§2.4), free-text description, evidence attachments. Reference IDs are generated `DSP-{n}` from a sequence.

**AC-1** GIVEN a bookmarked-but-not-managed vendor WHEN raise is invoked THEN `MANAGED_RELATIONSHIP_REQUIRED` is returned.
**AC-2** GIVEN an open dispute for PO-4471 WHEN a second is raised for PO-4471 THEN `DUPLICATE_OPEN_DISPUTE` is returned.
**AC-3** GIVEN an open dispute for PO-4471 WHEN one is raised for PO-5000 THEN it succeeds.
**AC-4** GIVEN a dispute is raised THEN status is `awaiting_vendor_response`, `sla_due_at` is computed against the business calendar, a `raised` timeline event exists, and both the vendor and staff are notified.
**AC-5** GIVEN an empty description THEN validation blocks submission.

#### FR-DSP-002 — Buyer dispute list
**Priority:** Must · **Source:** PRD §8.6 · **Screens:** B7, M5

**Behaviour:** Table of Vendor, Category, Raised date, Status (buyer-facing labels per §2.4), with navigation to detail. Copy: "Raised from a vendor's profile. Our team mediates using the evidence both sides submit."

**AC-1** GIVEN disputes in each status THEN each renders its buyer-facing label exactly as mapped in §2.4.
**AC-2** GIVEN no disputes THEN a defined empty state renders.

#### FR-DSP-003 — Buyer dispute detail
**Priority:** Must · **Source:** PRD §8.6 · **Screens:** B8

**Behaviour:** Shows the buyer's own description; an evidence & timeline panel with four progression stages (submitted → assigned → vendor responded → decision), future stages visually de-emphasised; a case summary sidebar (order reference, category, mediator, target resolution date); and an "Add to the record" panel for further comments/evidence routed to the mediator.

**AC-1** GIVEN the vendor has responded THEN the timeline shows that the response occurred **and the response text is absent from the payload** (`FR-DSP-009`).
**AC-2** GIVEN the dispute is unresolved THEN the decision stage renders in the pending/de-emphasised treatment.
**AC-3** GIVEN a resolved dispute THEN the mediator's reasoning is displayed in full.
**AC-4** GIVEN evidence is added after resolution is attempted THEN it is refused per `FR-DSP-011`.

#### FR-DSP-004 — Vendor dispute list and detail (vendor side)
**Priority:** Must · **Source:** derived — required by the state machine · *no mockup exists; design needed*

**Behaviour:** The vendor needs a surface to see disputes raised against them, since `awaiting_vendor_response` cannot otherwise be satisfied. Mirrors B7/B8 in the Industry theme: a list with vendor-facing labels (§2.4) and a detail view showing the buyer's claim, the buyer's evidence, a response composer, an evidence uploader, and the timeline. Reachable from a "Disputes" sidebar item carrying a badge when a response is needed.

**AC-1** GIVEN a dispute is raised against a vendor THEN it appears in their dispute list with status "Response needed" and the sidebar badge increments.
**AC-2** GIVEN the vendor opens the detail THEN the buyer's claim text and evidence are visible.
**AC-3** GIVEN a `finance` or `viewer` role THEN the response composer is not rendered or accepted (`FR-AUTH-040`).

#### FR-DSP-005 — Vendor response
**Priority:** Must · **Source:** PRD §9.5 · **Arch:** §6.3

**Behaviour:** The vendor submits a response with optional evidence. On submission: `vendor_response` and `vendor_responded_at` are set, status advances to `ready_for_decision`, a `vendor_responded` timeline event is created (visible to both sides as a *fact*), and the mediator is notified.

**AC-1** GIVEN a vendor responds THEN status becomes `ready_for_decision` and the mediator is notified.
**AC-2** GIVEN a vendor attempts a second response THEN it is refused; further input uses "add to the record".
**AC-3** GIVEN an empty response THEN validation blocks submission.

#### FR-DSP-006 — Response window lapse
**Priority:** Must · **Arch:** §6.3, §13.4

**Behaviour:** If the vendor does not respond within the response window (target resolution days minus a buffer), the dispute auto-advances to `ready_for_decision` with a `response_window_lapsed` timeline event, so a non-responsive vendor cannot stall mediation indefinitely. The mediator sees the lapse explicitly.

**AC-1** GIVEN the window elapses with no response THEN status becomes `ready_for_decision` and a lapse event exists.
**AC-2** GIVEN the lapse occurred THEN A5 displays it as timeline context.
**AC-3** GIVEN a response arrives after the lapse but before a decision THEN it is accepted and recorded.

#### FR-DSP-007 — Admin dispute queue
**Priority:** Must · **DEFERRED IN DEMO** (`FR-SCOPE-017`, restored at U-16) · **Source:** PRD §9.5 · **Screens:** A4

> **Demo behaviour:** Demo Control lists open disputes flatly with their status, sufficient to select one and decide it (`FR-DEMO-001`). No tabs, counts, assignment or mediator scoping.

**Behaviour:** Tabs with counts: All, Awaiting vendor response, Ready for decision, Resolved. Columns: Case, Buyer, Vendor, Category, Status, action (Mediate / View). Visible per `FR-AUTH-042`.

**AC-1** GIVEN a `verification_reviewer` session THEN the queue is readable and no Mediate action is offered.
**AC-2** GIVEN tab counts THEN each equals the count of disputes in the corresponding status.

#### FR-DSP-008 — Mediation detail
**Priority:** Must · **PARTIAL IN DEMO** (`FR-SCOPE-017`, full screen restored at U-16) · **Source:** PRD §9.5 · **Screens:** A5 → Demo Control

> **Demo behaviour:** Demo Control shows **both parties' text side by side** — this part is not optional, because it is what makes the asymmetric-visibility rule (`FR-DSP-009`) demonstrable: the operator can show that the mediator sees what the buyer cannot. Pooled evidence is listed as links rather than a gallery; the case-summary sidebar (trust score, prior dispute count, SLA target) and "Message both parties" are deferred.

**Behaviour:** Side-by-side buyer claim and vendor response; pooled evidence from both sides; a case summary sidebar showing order reference, the vendor's current trust score, the vendor's prior dispute count, and the target resolution date; and a timeline. Top actions: Message both parties, Issue decision.

**AC-1** GIVEN both sides have submitted THEN both texts render side by side.
**AC-2** *(on restoration)* GIVEN the sidebar renders THEN it shows the vendor's live trust score and prior dispute count.
**AC-3** GIVEN evidence from both sides THEN all items are reachable from one place, labelled by submitting side (a pooled gallery from U-16; a labelled link list in v3.0).

#### FR-DSP-009 — Asymmetric visibility
**Priority:** Must · **Source:** PRD §8.6 · **Arch:** §13.3 · **PROVISIONAL** (see §12 OI-3)

**Behaviour:** The buyer sees *that* the vendor responded but not the response text, until the decision publishes the mediator's reasoning. Implemented via `dispute_events.visible_to_buyer` / `visible_to_vendor` flags plus a buyer-scoped view that never selects `disputes.vendor_response`.

**AC-1** GIVEN a vendor response exists WHEN the buyer fetches the dispute THEN no substring of `vendor_response` appears anywhere in the response payload (asserted by integration test).
**AC-2** GIVEN a decision is issued THEN `resolution_reasoning` is visible to both parties in full.
**AC-3** GIVEN the visibility flags are inverted in configuration THEN buyer visibility of the response changes with no schema or query rewrite (design reversibility check).

#### FR-DSP-010 — Issuing a decision
**Priority:** Must · **BUILT IN DEMO from Demo Control** (`FR-DEMO-004`) · **Source:** PRD §9.5 · **Screens:** A5 → Demo Control

> **Demo delta:** actor is `demo-control`; "notifications to both parties" becomes "both parties' dispute detail reflects the decision on their next poll (≤5s)". The required outcome, the required reasoning, the single transaction, the publication of the reasoning to both sides, and the trust-score recompute are all unchanged — **the decision is the point of the dispute lifecycle, so none of it is simplified.**

**Behaviour:** Requires an outcome selection (§2.4) **and** non-empty reasoning; both enforced by schema validation, not UI alone. One transaction performs: status → `resolved`, outcome and reasoning persisted, `decided` timeline event, audit entry, notifications to both parties, trust score recompute, relationship status refresh.
**Concurrency:** optimistic lock on `disputes.version`.

**AC-1** GIVEN empty reasoning THEN the decision is refused with a validation error.
**AC-2** GIVEN a decision is issued THEN both parties' dispute detail reflects it within 5 seconds of their next poll, each showing its audience-appropriate label per §2.4.
**AC-3** GIVEN outcome `buyer_favour` THEN the vendor's trust score is recomputed with the dispute penalty applied.
**AC-4** GIVEN any step fails THEN none of the effects persist.
**AC-5** GIVEN any marketplace session (vendor or buyer) attempts to invoke the decision procedure THEN `FORBIDDEN` is returned — in v3.0 it is reachable only through the Demo Control gate; from U-16, only by `dispute_mediator` or `super_admin`.

#### FR-DSP-011 — Post-resolution immutability
**Priority:** Must · **Arch:** §13.4

**Behaviour:** After resolution, no party may add evidence or records. An appeal is a new dispute referencing the original via `related_dispute_id`.

**AC-1** GIVEN a resolved dispute WHEN evidence is added THEN `DISPUTE_CLOSED` is returned with an explanation.
**AC-2** GIVEN an appeal is raised THEN a new dispute exists referencing the original.

#### FR-DSP-012 — Dispute withdrawal
**Priority:** Should · **Arch:** §13.4

**Behaviour:** A buyer may withdraw while status is `awaiting_vendor_response`. The dispute becomes `resolved` with outcome `no_action` and reason "withdrawn by buyer". **No trust-score penalty is applied to the vendor.**

**AC-1** GIVEN withdrawal in `awaiting_vendor_response` THEN status is `resolved`, outcome `no_action`, and the vendor's dispute-free score component is unchanged.
**AC-2** GIVEN withdrawal is attempted in `ready_for_decision` THEN it is refused.

#### FR-DSP-013 — Party deactivation during a dispute
**Priority:** Must · **Arch:** §13.4

**Behaviour:** If the buyer deactivates, the dispute continues — the vendor's right to resolution is not contingent on the counterparty remaining active. If the vendor deactivates, deactivation proceeds but the profile stays delisted and reactivation is blocked until the dispute resolves.

**AC-1** GIVEN the buyer deactivates mid-dispute THEN the dispute remains actionable and the mediator can still decide it.
**AC-2** GIVEN a vendor with an open dispute attempts reactivation THEN it is refused with the reason stated.

#### FR-DSP-014 — Mediator release and reassignment
**Priority:** Should · **DEFERRED IN DEMO** (`FR-SCOPE-017`, restored at U-16) · **Arch:** §13.4

> **Demo behaviour:** not applicable — there is no mediator pool. Disputes are never assigned, so they cannot be orphaned.

**Behaviour:** A mediator may release a case back to the pool with a recorded reason (conflict of interest). Disabling a staff member with assigned open cases requires reassignment first — the UI forces the choice rather than orphaning cases.

**AC-1** GIVEN a case is released THEN it becomes unassigned, the reason is recorded, and it appears in the attention feed.
**AC-2** GIVEN a mediator with open cases is disabled THEN the flow requires reassignment before completing.

---


