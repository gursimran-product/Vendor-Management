# TrustBridge ERD — Discovery, relationships & trust score

**Status:** v3.0 — demo build, vendor + buyer scope
**Parent:** [`ERD.md`](./ERD.md) — scope, canonical enumerations (§2), Definition of Done and release gates (§11), open items (§12)

> DISC (§4.6), REL (§4.7) and TRUST (§4.10) requirement families, plus buyer-surface field validation (§5.6).
>
> **Load this file when:** building discovery, the buyer vendor profile, bookmarks / managed vendors / recommend, or the trust score engine — T-3.2 through T-3.9.
>
> **You almost always also need `ERD.md`** — it holds the enumerations every requirement here references. Do not load the other `ERD-*.md` files unless the task spans them.

---

### 4.6 DISC — discovery & search

#### FR-DISC-001 — Discovery result set
**Priority:** Must · **Source:** PRD §8.3 · **Screens:** B2, M1

**Behaviour:** Only companies with `account_type='vendor'`, `status='active'`, and `published_at IS NOT NULL` are eligible. Cards show factory photo, verification badge, bookmark toggle, name, category · location, MOQ, lead time, and a View profile action whose visual weight is conditional on verification status.

**AC-1** GIVEN a deactivated vendor THEN they appear in no result set.
**AC-2** GIVEN a vendor with an in-flight re-verification but `published_at` set THEN they remain in results.
**AC-3** GIVEN a `Verifying` vendor THEN their card CTA renders in the muted variant, and a `Verified` vendor's renders filled.
**AC-4** GIVEN the bookmark control on a card is activated THEN no navigation occurs and the state toggles in place.

#### FR-DISC-002 — Filters
**Priority:** Must · **Source:** PRD §8.3 · **Screens:** B2

**Behaviour:** Category chips (from §2.1), a "Verified only" toggle (default on), and keyword search over name, trade name and about text. Filter state lives in the URL so results are shareable and back-button correct. A result count and sort indicator are displayed.

**AC-1** GIVEN filters are applied THEN the URL reflects them and reloading reproduces the identical result set.
**AC-2** GIVEN "Verified only" is on THEN no `Verifying` vendor appears.
**AC-3** GIVEN a keyword with a typo ("Meridien") THEN trigram matching still surfaces "Meridian Apparel Works".
**AC-4** GIVEN zero matches THEN a defined empty state renders with a filter-clearing action.

#### FR-DISC-003 — Ranking
**Priority:** Must · **Source:** PRD §12 OQ-3 (resolved) · **Arch:** §10.2 · **PROVISIONAL** (see §12 OI-5)

**Behaviour:** "Best match" is a transparent weighted score:

```
0.40 × normalised trust score
0.25 × text relevance (0 when no keyword)
0.15 × profile completeness
0.10 × responsiveness (median first-reply time, 30-day)
0.10 × recency of activity (decayed)
```

A **hard floor** applies: a `Verifying` vendor never outranks a `Verified` vendor at equal relevance. Buyers may re-sort by Best match / Trust score / Newest / Fastest lead time. No paid placement exists in v1; if introduced it must be labelled.

**AC-1** GIVEN a `Verifying` vendor with a higher composite score than a `Verified` vendor at equal text relevance THEN the `Verified` vendor ranks higher.
**AC-2** GIVEN no keyword THEN the text-relevance term contributes zero and does not distort ordering.
**AC-3** GIVEN sort is changed to "Trust score" THEN ordering is strictly by trust score descending with a stable tiebreak.
**AC-4** Ranking weights are documented in a buyer-accessible help link.

#### FR-DISC-004 — Pagination and facet counts
**Priority:** Must · **Arch:** §10.3

**Behaviour:** Keyset pagination on `(rank, id)`. Facet counts (category chip counts, total matches) are cached 60 seconds keyed by filter signature.

**AC-1** GIVEN a vendor is published between page 1 and page 2 requests THEN no previously seen vendor is duplicated on page 2.
**AC-2** GIVEN identical filters within 60 seconds THEN the facet count query is served from cache.
**AC-3** GIVEN the last page THEN `nextCursor` is null and no further-pages control renders.

#### FR-DISC-005 — Popular categories
**Priority:** Could · **Source:** PRD §8.3 · **Screens:** B2

**Behaviour:** Six category quick-filter tiles. Selecting one applies the equivalent category filter.

**AC-1** GIVEN a popular-category tile is selected THEN the same result set is produced as selecting that category chip.

#### FR-DISC-006 — Global vendor search
**Priority:** Should · **Source:** PRD §8.1 · **Screens:** B2–B8 nav

**Behaviour:** The buyer top-nav search accepts a vendor name or capability and routes to discovery with the keyword applied.

**AC-1** GIVEN a search from any buyer page THEN the user lands on discovery with the keyword in the URL and applied.

---

### 4.7 REL — buyer/vendor relationships

#### FR-REL-001 — Relationship model
**Priority:** Must · **Source:** PRD §8.5 · **Arch:** §5.2, §6.4

**Behaviour:** One `relationships` row per (buyer, vendor) pair expresses all three states as independent nullable timestamps: `bookmarked_at`, `managed_since`, `recommended_at`. Tab counts are counts of non-null values.

**AC-1** GIVEN a vendor is added to managed without ever being bookmarked THEN `managed_since` is set and `bookmarked_at` remains null.
**AC-2** GIVEN a bookmark is removed from a managed vendor THEN `managed_since` is unchanged.
**AC-3** GIVEN tab counts render THEN each equals the count of rows with the corresponding non-null timestamp.

#### FR-REL-002 — Bookmarking
**Priority:** Must · **Source:** PRD §8.5 · **Screens:** B2, B3, B4

**Behaviour:** Toggleable from a discovery card or a profile, without navigation. Idempotent.

**AC-1** GIVEN a bookmark toggle is double-clicked THEN the final state is deterministic and exactly one row exists.
**AC-2** GIVEN a bookmarked vendor THEN they appear in the Bookmarked tab with View profile and Add to managed vendors actions.

#### FR-REL-003 — Add to managed vendors
**Priority:** Must · **Source:** PRD §8.4, §8.5 · **Screens:** B3, B3b, B5

**Behaviour:** Idempotent. Once added, the primary CTA is replaced by a confirmed non-primary state ("✓ Added to managed vendors"), a success banner offers a link into Manage vendors, and the nav active state shifts.

**AC-1** GIVEN a vendor is already managed WHEN the action is invoked again THEN no duplicate row is created and the confirmed state renders.
**AC-2** GIVEN the action succeeds THEN the confirmation banner and the "View in Manage vendors" link render.

#### FR-REL-004 — Manage vendors list
**Priority:** Must · **Source:** PRD §8.5 · **Screens:** B5, M3

**Behaviour:** Table of Vendor, Since, Status, action. Status is `Active` or "N dispute(s) open". The row action is conditional: **Raise dispute** when no open dispute exists, **View dispute** when one does.

**AC-1** GIVEN a vendor with an open dispute THEN the row shows the dispute count and a View dispute action.
**AC-2** GIVEN a vendor with no dispute THEN the row shows `Active` and a Raise dispute action.
**AC-3** GIVEN a vendor with two open disputes THEN the status reads "2 disputes open".

#### FR-REL-005 — Un-managing is blocked during an open dispute
**Priority:** Must · **Arch:** §6.4

**Behaviour:** Removing managed status is refused while an open dispute exists for that pair, because the dispute is anchored to the relationship. The UI states the reason rather than presenting a disabled control without explanation.

**AC-1** GIVEN an open dispute WHEN un-manage is invoked THEN `RELATIONSHIP_HAS_OPEN_DISPUTE` is returned and a message explains why.
**AC-2** GIVEN the dispute resolves THEN un-managing succeeds.

#### FR-REL-006 — Recommend a vendor
**Priority:** Must · **Source:** PRD §12 OQ-4 (resolved) · **Screens:** B3 · **Arch:** §6.4 · **PROVISIONAL** (see §12 OI-4) · *UI design needed*

**Behaviour:** A binary endorsement with an optional note, available only when `managed_since IS NOT NULL` — a buyer can only vouch for a vendor they have actually worked with. It is revocable. It feeds the trust score per `FR-TRUST-003`. The vendor is notified. No numeric rating and no public review text in v1.

**AC-1** GIVEN a bookmarked-but-not-managed vendor WHEN Recommend is invoked THEN `MANAGED_RELATIONSHIP_REQUIRED` is returned.
**AC-2** GIVEN a recommendation is given THEN `recommended_at` is set, the vendor is notified, and the trust score is recomputed.
**AC-3** GIVEN a recommendation is withdrawn THEN `recommended_at` is nulled and the trust score is recomputed downward.
**AC-4** GIVEN the same buyer recommends twice THEN it counts once.

#### FR-REL-007 — Relationship survives vendor deactivation
**Priority:** Must · **Edge:** EC-021

**Behaviour:** If a vendor deactivates, relationship rows and message history persist. Cards render "No longer available"; profile navigation is disabled.

**AC-1** GIVEN a managed vendor deactivates THEN the row persists showing "No longer available".
**AC-2** GIVEN a deactivated vendor THEN existing message threads remain readable to the buyer and read-only.

---


### 4.10 TRUST — trust score

#### FR-TRUST-001 — Canonical model
**Priority:** Must · **Source:** PRD §12 OQ-6 (resolved) · **Arch:** §11.1

**Behaviour:** One breakdown summing to 100:

| Component | Max | Computation |
|---|---|---|
| Document verification | 40 | `40 × (verified_required / required)`, minus 5 per lapsed certification, floored at 0 |
| Buyer recommendations | 25 | `min(25, 5 × distinct recommending buyers)`, each ×1.0 if the relationship is ≥90 days old, ×0.5 if newer |
| On-time delivery | 20 | per `FR-TRUST-004` |
| Platform tenure | 10 | `min(10, months since approval)` |
| Dispute-free record | 5 | 5 baseline; −2 per `buyer_favour`, −1 per `partial` in the last 12 months; floored at 0 |

Three presentation densities render the same numbers: five rows (V6), sidebar breakdown (B3), and a compressed form combining tenure and disputes as "/15" (MV4, M2).

**AC-1** GIVEN any vendor THEN the five components sum to the displayed total.
**AC-2** GIVEN the compressed rendering THEN tenure + dispute-free equals the "/15" figure shown.
**AC-3** GIVEN a vendor with all required checks verified, no certifications, no recommendations, no disputes and 0 months tenure THEN the score is 40 + 0 + 12 + 0 + 5 = 57.

#### FR-TRUST-002 — Certification lapse penalty
**Priority:** Must · **Arch:** §11.1

**Behaviour:** Each currently-lapsed certification deducts 5 points from the document-verification component, floored at 0. Lapse does not delist (`FR-DOC-009`).

**AC-1** GIVEN a vendor with 40/40 and one lapsed SEDEX THEN the component is 35.
**AC-2** GIVEN the certification is renewed THEN the component returns to 40 on recompute.

#### FR-TRUST-003 — Recommendation weighting
**Priority:** Must · **Arch:** §11.1

**Behaviour:** Each distinct recommending buyer contributes 5 points, halved when the relationship is under 90 days old, capped at 25. Withdrawal removes the contribution.

**AC-1** GIVEN two recommendations from relationships aged 100 and 30 days THEN the component is 5 + 2.5 = 7.5.
**AC-2** GIVEN six recommendations all aged >90 days THEN the component caps at 25, not 30.
**AC-3** GIVEN the same buyer recommends, withdraws and re-recommends THEN it counts once.

#### FR-TRUST-004 — On-time delivery from buyer-confirmed work history
**Priority:** Must · **Source:** PRD §12 OQ-5 · **Arch:** §11.2 · **PROVISIONAL** (see §12 OI-1)

**Behaviour:** No order-management system exists, so this component derives from buyer confirmation of vendor-declared work history. When a vendor adds a work-history entry naming a company present on the platform, that buyer is prompted: "Did <vendor> deliver this on time?" → On time / Late / Didn't work with them.

```
confirmed_total ≥ 3 → 20 × (confirmed_on_time / confirmed_total)
confirmed_total < 3 → 20 × 0.6   (neutral baseline)
```

"Didn't work with them" responses are excluded from both numerator and denominator and flag the entry for staff attention. The UI labels the component "based on N confirmed engagements" so it is never mistaken for shipment telemetry.

**AC-1** GIVEN fewer than 3 confirmations THEN the component is 12 and the UI states the confirmation count.
**AC-2** GIVEN 4 confirmations of which 3 are on time THEN the component is 15.
**AC-3** GIVEN a "Didn't work with them" response THEN the entry is flagged for staff and excluded from the calculation.
**AC-4** GIVEN a vendor names a company not on the platform THEN no confirmation is requested and the entry does not contribute.

#### FR-TRUST-005 — Recomputation triggers
**Priority:** Must · **Arch:** §11.3

**Behaviour:** Event-driven recompute on: verification approval, any check status change, certification expiry, recommendation added/withdrawn, dispute resolved, work-history confirmation, and the monthly tenure tick. A nightly reconciliation recomputes every active vendor and alerts on drift greater than 1 point.

**AC-1** GIVEN any listed event THEN a new `trust_score_snapshot` exists within 60 seconds.
**AC-2** GIVEN nightly reconciliation finds a >1 point discrepancy THEN an alert is emitted naming the vendor and both values.

#### FR-TRUST-006 — Score explainability
**Priority:** Should · **Arch:** §11.3

**Behaviour:** Every computation writes a snapshot including the `inputs` it saw, so "why did my score change?" is answerable from data rather than reconstruction.

**AC-1** GIVEN a score change THEN two consecutive snapshots exist whose `inputs` differ in at least one field.
**AC-2** Snapshots are retained for the account's lifetime.

---


### 5.6 B2 / B5 / B8 — buyer surfaces

| Screen | Field | Type | Required | Constraints | Error copy |
|---|---|---|---|---|---|
| B2 | Keyword search | text | — | ≤200 chars; sanitised for FTS | — |
| B2 | Category filter | chips | — | subset of §2.1 | — |
| B2 | Verified only | toggle | — | default on | — |
| B5 | Issue category | select | ✓ | §2.4 dispute categories | "Select an issue category" |
| B5 | Sub-reason | select | ✓ | dependent on category | "Select a reason" |
| B5 | Order reference | text | — | ≤60 chars; unique among that pair's open disputes | "There's already an open dispute for this order reference" |
| B5 | Description | textarea | ✓ | 20–5000 chars | "Describe what happened in at least 20 characters" |
| B5 | Evidence | file[] | — | ≤10 files; images/PDF; ≤10MB each | "Attach up to 10 files, 10MB each" |
| B8 | Add to the record | textarea | ✓ | 1–5000 chars | "Enter a comment for the mediator" |


