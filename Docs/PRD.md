# TrustBridge — Product Requirements Document

**Status:** v3.0 — **demo build, vendor+buyer scope** · derived from UI mockup catalog (`Docs/Apparel Vendor Platform UI Mockups/TrustBridge UI Mockups.dc.html`, 46 screens)
**Date:** 2026-08-10
**Working name:** TrustBridge (placeholder — rename anytime, per source mockup notes)

---

## 1. Product summary

TrustBridge is a B2B marketplace and verification platform that connects **apparel vendors** (Indian manufacturers, mills, job-work units, trims suppliers, design studios, exporters, etc.) with **buyers** (retail brands, D2C companies, trading houses) sourcing production capacity. Its core differentiator: every vendor is **document-verified once** (GST, PAN, incorporation, bank, EPFO, category certifications) by a dedicated **platform verification team**, so buyers never have to chase or re-request compliance paperwork, and vendors never have to re-submit the same documents to every buyer.

Three constituencies, three products stitched into one platform:

| Constituency | Sub-product | Access |
|---|---|---|
| Vendors | Registration, onboarding, verification tracking, trust profile, portfolio, documents, messaging, settings | Self-serve signup, web (desktop + responsive mobile, with exceptions — see §4) |
| Buyers | Discovery, vendor profiles, bookmarking/managed relationships, messaging, disputes | Self-serve signup, web (desktop + mobile) |
| Platform / internal team | Verification queue, dispute mediation, reporting, team & role administration, audit log | Invite-only, desktop-only, SSO + mandatory 2FA |

The mockups render two distinct visual systems: an internal **"Industry" system** (square corners, hairline borders, steel-blue accent, Barlow/Barlow Condensed) shared by the vendor and admin surfaces, and a **detached "editorial" theme** (warm cream ground, pill buttons, vermilion accent, Playfair Display/Work Sans) used exclusively for the buyer-facing surfaces. This is a deliberate brand split, not an inconsistency, and both must be preserved as designed.

---

> ### Demo-build note (v3.0 — scope reduced to vendor + buyer)
>
> **The admin console is not built.** Sections §9.1–§9.9 below describe the platform-team product as designed and remain the specification for production — but for this demo, the eleven admin screens (A0–A9) are replaced by a **single hidden Demo Control page** that simulates the platform team's decisions.
>
> | Area | v3.0 demo scope |
> |---|---|
> | **Vendor flow** (§7) | **Built in full** — the priority |
> | **Buyer flow** (§8) | **Built in full** — the priority |
> | **Admin flow** (§9) | **Not built.** Simulated by one Demo Control page: approve/reject a vendor, verify/reject a document with a reason, issue a dispute decision, toggle auto-advance |
> | **Messaging** (§7.7, §8.7) | **Built in full, both directions** — buyer↔vendor with attachments |
> | **Disputes** (§8.6) | Buyer raises, vendor responds and sees status; the **decision is issued from Demo Control** |
> | **Notifications** (§7.8) | **Not built.** No email, no SMS, no notification centre. Unread message badges remain — they are part of messaging working |
> | **Reports (A8), Audit log UI (A7), Team & roles (A6), Platform settings (A9)** | **Not built.** Settings become seeded configuration; audit entries are still written but have no UI |
>
> **Screens: 39** (35 of the 46 mockups + 3 unmocked vendor/buyer screens + Demo Control). The 11 admin screens are deferred, not cancelled.
>
> **What is still not reduced:** the buyer-privacy boundary (§6.3), the "a human always approves" rule (§6.2 — the approval simply happens in Demo Control rather than A3), role-based access control, and accessibility.
>
> Everything else about the demo build is unchanged from v2.0:
>
> | Area | Demo behaviour | Why |
> |---|---|---|
> | Verification checks (§6.1) | A **deterministic mock** stands in for GST/PAN/MCA/Udyam APIs and the ₹1 penny-drop | Real KYC lookups cost per call and penny-drop moves real money. The mock reproduces *every* outcome on demand — verified, name mismatch, cancelled GST, provider outage — which demos better than a live API that only ever succeeds |
> | Bank penny-drop (§6.1) | Simulated; **no money moves** | Same |
> | SMS notifications (§7.8) | **Removed.** The V10 SMS toggle renders disabled with "Coming soon" | Indian transactional SMS needs DLT registration (~₹5,900 + weeks) before the first message |
> | Email notifications | **Removed entirely in v3.0** — no channel, no sink, no viewer. Sign-up marks the address verified; team invites reveal a copyable link | Every state change is visible in-app on a polled screen, and a demo never leaves the platform |
> | Data (§11) | **Synthetic only** — no real GST certificates, PAN cards, bank details or personal data | This single constraint is what makes the rest defensible; it removes DPDP, residency and retention obligations from *this phase* |
>
> `ARCHITECTURE.md §30` lists every deferral with its trigger, cost and effort. **Read it before this demo is put in front of real vendors or real documents.**

---

## 2. Goals

1. Let a vendor register and reach a **shareable, credible trust profile** with minimal upfront friction (no company details required at signup).
2. Verify a vendor's compliance documents (GST, PAN, MCA/incorporation, bank, EPFO, category certifications) through a mix of **automated API checks** and **manual platform-team review**, and keep that verification state visible and current (including certificate expiry) for the life of the account.
3. Let a buyer **discover, filter, and evaluate** vendors purely from verified information — with the underlying documents never exposed to the buyer, only verification outcomes.
4. Give buyers a lightweight relationship model (bookmark → add to managed vendors → recommend) and a way to **message vendors** and **raise/track disputes** without leaving the platform.
5. Give the platform's internal team the tools to **review submissions, mediate disputes, administer staff access, and report on platform health**, all under an auditable, security-hardened console.

## 3. Non-goals / explicitly out of scope (per mockups)

- No payments, invoicing, or order-management functionality is depicted — the platform mediates trust and communication, not transactions.
- No public/unauthenticated browsing of vendor profiles is shown — discovery requires a buyer account.
- Vendor onboarding's document-heavy steps and the entire admin console are **desktop-only by design** (explicit mockup annotation) — no mobile requirement for these.
- No vendor-side "search for buyers" — outreach is buyer-initiated only.

---

## 4. Personas & roles

### 4.1 Vendor-side roles (company team members, set during onboarding / managed in Settings)
| Role | Scope |
|---|---|
| Owner | Full control |
| Admin | Manage team & documents |
| Merchandiser | Profile & buyer messages |
| Finance | Bank & billing |
| Viewer | Read-only |

### 4.2 Buyer-side
Buyers sign up as a company (with named users) but no distinct internal role tiers are shown in the mockups — treat as a single "buyer user" role scoped to their company's account until further specced.

### 4.3 Platform/admin roles (invite-only, set in Team & roles)
| Role | Scope |
|---|---|
| Super admin | Full access incl. team & settings |
| Verification reviewer | Queue & documents only |
| Dispute mediator | Disputes only |
| Read-only (reports) | Reports only, no edit rights |

### 4.4 Illustrative seed personas used throughout mockups (for reference/test data)
- Vendor: **Rakesh Iyer** (Managing Director / Owner), **Meridian Apparel Works Pvt Ltd**, Tiruppur, TN.
- Buyer: **Northfield Retail Co.**, user initials "NR".
- Admin: **Ananya Rao**, Verification team.
### 4.5 Account type is mutually exclusive
A company is **either a vendor or a buyer — never both**. The "I am a: Vendor / Buyer" toggle at the top of sign-up (V1, V1b, B1, MV1) is a one-time, account-defining choice, not a switchable mode. The two sides see entirely different products (different navigation, different visual theme, different capabilities), and there is no in-app path to convert or dual-list an account.

Implications:
- Enforce role exclusivity at the data layer — a Company record carries exactly one account type.
- A business that genuinely operates on both sides (e.g., a trading house that both sources and supplies) must register two separate accounts with distinct sign-in identities; the platform does not link or reconcile them.
- Where the same company name appears on both sides in the mockups (e.g., "Coastal Textiles Ltd" shown as a vendor in discovery and as a buyer in the admin disputes queue), that is **mockup seed-data reuse, not a product requirement** — do not build for it.
- Design consideration to resolve: what happens when a user signs in with an identity already registered under the other account type — block with a clear message, or allow a separate account under the same email? Recommend blocking with an explanatory message to keep the model unambiguous.

---

## 5. Vendor category taxonomy

16 categories are supported platform-wide (selectable multiply during onboarding, used for filtering and required-document rules):

Full-package manufacturer (FPP) · CMT / job-work unit · Fabric mill · Trims & packaging supplier · Printing / embroidery / dyeing · Design studio / ODM · Exporter / trading house · Ladies apparel · Menswear · Kidswear · Sarees, lehenga & ethnicwear · Sportswear & activewear · Winter wear & outerwear · Leather goods & accessories · Home textiles · Industrial & safety wear.

Each category carries example sub-descriptors shown in onboarding (e.g., Full-package → "Knitwear · Wovenwear · Activewear"; CMT → "Cut & sew · Trimming · Finishing") — treat these as illustrative tags, not a separate taxonomy.

Category selection is **multi-select** ("select all that apply") and directly drives: (a) which documents/certifications are required (§8.4), (b) which buyer category filters surface the vendor, and (c) discovery placement.

---

## 6. Verification model

### 6.1 Checks performed (7-check framework)
1. **GSTIN** — automated, via GST Network API
2. **PAN** — automated, via Income Tax/NSDL
3. **Certificate of Incorporation / CIN** — automated, via MCA
4. **Bank account** — automated, ₹1 penny-drop deposit with name match *(demo: simulated, no money moves)*
5. **Udyam / MSME registration** — automated where applicable; optional, skippable if not registered
6. **EPFO / ESIC compliance** — manual review by platform team
7. **Address proof** — manual review by platform team

Category-conditional / certification documents layered on top (configurable — see §8.4):
- Factory / trade license (required for manufacturing units)
- IEC code (exporters only)
- SEDEX (SMETA) audit, ISO 9001 (industry certifications, tracked with **expiry dates**)

### 6.2 Verification lifecycle
1. Vendor submits documents at the end of onboarding (V4) → confirmation screen (V4b) states GST/PAN/incorporation clear instantly; bank, EPFO, and address proof route to manual review, typically clearing in **24–48 hours**.
2. A persistent **Verification status page** (V5, and its mobile equivalent MV2) shows live progress as "N of 7 checks complete" with a progress bar, per-check status (`Verified` / `Skipped` / `In progress` / a **re-upload prompt** when a document is rejected/unclear), and is explicitly non-blocking — vendors can keep building their profile while checks run.
3. On the admin side, submissions land in the **Verification queue** (A2), pass through 4 automated checks first; **passing all automated checks routes the vendor to `Manual review`, never straight to `Approved`** — a human always makes the final call.
4. Per-vendor review detail (A3) exposes a document checklist with per-document actions (View file, Verify, Reject, Request re-submission, Message vendor) and case-level actions (Verify vendor, Reject, Request re-submission), each entry recorded to a per-vendor audit trail with actor attribution ("system" or a named reviewer).
5. Overall vendor status values used across admin: `New submission` · `Manual review` · `Approved` · `Rejected`.
6. Rejected/unclear documents move to a **re-upload loop**: flagged by admin → vendor sees "Needs re-upload" / "Re-upload" with a direct replace action → governed by a configurable **14-day grace period** (§8.4).
7. **Certification expiry is an ongoing lifecycle, not a one-time check.** A configurable reminder (default 60 days before expiry) surfaces expiring certifications to: the admin dashboard ("needs your attention"), a dedicated admin report ("Certifications expiring in the next 60 days" with a **Notify vendor** action), and the vendor's own public trust profile as a red "expires soon" warning once inside the window.

### 6.3 Verification privacy rule (must be preserved)
**Buyers see verification outcomes and dates, never document contents.** The vendor's public trust profile states this explicitly: "Checked by TrustBridge — document contents stay private to the vendor." Bank account details specifically are labeled "Never shared" in the vendor's own sharing controls (V6). This is a hard product/compliance requirement, not a UI nicety.

### 6.4 Trust score model
A 0–100 composite score shown to the vendor (dashboard, settings) and to buyers (profile sidebar), with four weighted components (example weights from the seed vendor, 87/100 total):
- Document verification — /40
- Buyer recommendations — /25
- On-time delivery — /20
- Platform tenure & dispute-free record — combined /15 in some views, split as tenure /10 + disputes /5 in others (V6 desktop breaks it into 5 sub-rows: Document verification, Buyer recommendations, On-time delivery, Platform tenure, Dispute-free record). Reconcile to a single canonical breakdown during design; both views must sum to 100.

Trust score inputs are influenced by: verification completeness, buyer "Recommend" actions (§7.3), on-time delivery history (source TBD — no order-management screens exist yet to originate this data; flag as an open dependency), platform tenure, and dispute outcomes (a resolved-against-vendor dispute should be able to depress this score; the admin mediation screen explicitly surfaces "vendor's prior disputes: 0" as case context, implying this linkage).

---

## 7. Vendor flow — detailed requirements

Screens: V1, V1b, V2, V3, V4, V4b, V5, V6, V7, V8, V9, V10 (12 desktop screens) + mobile equivalents MV1, MV1b, MV2, MV3, MV4.

### 7.1 Sign in / Create account (V1, V1b)
- A single entry surface for both sign-in and account-creation, gated by an **"I am a" Vendor/Buyer toggle at the very top**, above all other choices — this selection must be made before anything else, including SSO.
- Auth options: **Google SSO**, **Microsoft SSO**, or **email/phone + password**.
- Vendor signup is deliberately thin: only **full name**, **work email or phone**, and **password** are collected — *no company details up front*. Copy explicitly promises this ("Just your name and email to start — we'll ask about your business on the next screen").
- Post-signup, an email verification step is implied ("We'll email you to verify your address next" — no dedicated screen provided; flag as a gap to design).
- Marketing copy panel (left rail) reinforces trust messaging: documents verified once, API-checked GST/PAN/MCA, "200+ buyer companies sourcing today".

### 7.2 Onboarding wizard — 3 steps (V2, V3, V4), with a persistent step progress bar and a "Save & exit" affordance available at every step

**Step 1 — Business domain (V2)**
- Multi-select grid of the 16 categories (§5), each with example sub-descriptors.
- City / State fields (free text or lookup — mockup shows plain fields).
- Continue → Step 2.

**Step 2 — Company profile (V3)**
- **Company details:** Legal entity name, Trade/brand name, Entity type (e.g., "Private limited company"), Year established, Employee count (range picker, e.g., "120–250"), Registered address.
- **Team members & roles** — an inline team-management table (Name / Email / Role / action) seeded with the account owner; supports **"Invite by email"** with a role dropdown (Owner/Admin/Merchandiser/Finance/Viewer) and a **Send invite** action. This is the same team model surfaced later in Settings (§7.10).
- **Social & web presence (optional):** Website, Instagram, LinkedIn, WhatsApp Business.
- Back / Continue navigation.

**Step 3 — Documents & financials (V4)**
- **Statutory documents** grid, each row showing name, required/optional annotation, and upload state (`Uploaded` / `Upload` CTA). PDF or image, up to 10MB each.
  - GST registration certificate (required)
  - PAN card (required)
  - Certificate of Incorporation (required)
  - Udyam / MSME certificate (optional — "if registered")
  - Factory / trade license ("required for manufacturing units" — conditional, see §8.4)
  - IEC code (optional — "exporters only" — conditional, see §8.4)
- **Bank account:** Account holder name, IFSC, Account number (masked after entry, e.g. "••••••4482"), Cancelled cheque upload. Confirmed via a ₹1 penny-drop deposit — explicitly "no action needed" from the vendor beyond providing the details.
- **Financials (optional, "unlocks larger buyer engagements"):** Annual turnover (range picker, e.g. "₹5–25 crore"), ITR acknowledgements upload (last 2 years).
- Primary CTA: **"Submit for verification"**.

**Submission confirmation (V4b)**
- Confirms GST/PAN/incorporation are already auto-verified; bank, EPFO, and address proof are queued for manual review, typically 24–48 hours, with email updates as each clears.
- Explicitly tells the vendor they don't need to wait on this screen — CTA "Go to your dashboard".

### 7.3 Verification status dashboard (V5 / mobile MV2)
Reachable at any time via the "Verification" nav item (which carries a numeric badge — mockup shows "2", presumably count of pending/actionable items).
- Header: "N of M checks complete" + progress bar (e.g., "5 of 7 checks complete", 71%).
- Non-blocking banner: "This page updates live... no need to check in."
- Per-check rows (see §6.1 for the 7 checks), each with a status chip: `Verified` (with the verifying source noted, e.g. "via GST Network", "via MCA"), `Skipped` (for optional/non-applicable checks, e.g. Udyam if not registered), `In progress` (manual review, "assigned to platform team"), or a **`Re-upload`** action state when a document is rejected/unclear (with the specific reason shown, e.g. "Utility bill image unclear — please re-upload").
- Footer CTA: "Continue setting up your profile" — reinforces that profile-building continues in parallel with verification.

### 7.4 Trust profile & sharing (V6 — vendor's own management view of what buyers see)
Two-column layout: main profile content (left) + trust/sharing controls (right sidebar).

**Main column:**
- Header card: company name, category chips, location/founding/employee-count summary, and a **verification status badge** (e.g. "Verification in progress"). Actions: **Preview as buyer**, **Share profile**.
- **About** — free-text description.
- **Operational capabilities** (4-up stat tiles): Monthly capacity, Min. order qty (MOQ), Lead time, Certifications.
- **Client portfolio** — thumbnail grid, with a "Manage portfolio →" link to the dedicated Portfolio page (§7.5).
- **Past companies & work history** — structured entries (Company name, status `Completed`/`In progress`, duration, free-text description of what was delivered) — this is the same data managed in the Portfolio page.

**Sidebar:**
- **Trust score** card (§6.4) with per-component progress bars.
- **Verified documents** — a condensed checklist icon-list (GSTIN, PAN, Incorporation, Bank account) shown with checkmarks once verified.
- **Sharing & permissions** — per-field visibility toggles controlling what appears on the buyer-facing profile: Contact info (on), Financial summary (off by default), Bank details (**hard-disabled, "Never shared"** — not a toggle). A usage line reports recent sharing activity, e.g. "Shared with 3 buyers this month".

*Business rule:* before verification clears, the profile carries a non-dismissible banner stating buyers won't see it until bank, EPFO and address checks clear, with a link back to the Verification status page.

### 7.5 Portfolio & catalogue (V7)
A dedicated content-management page, separate from V6, feeding the profile's portfolio and work-history sections:
- **Photos of past work** — drag-and-drop or click-to-upload image grid (finished garments, factory floor, fabric swatches).
- **Catalogue files** — uploaded PDFs (lookbooks/product catalogues) with file name, size, and a **Replace** action; upload affordance capped at 25MB per file.
- **Past companies & work history** — structured, editable table (Company / What you delivered / Duration), with inline add-row and per-row delete.
- **Links to your work** (optional) — labeled URL rows for company website, Instagram, Behance, or a custom label/URL pair, each removable.
- Explicit note: this entire page's content **only appears on the trust profile once verification clears**.
- Save changes CTA persists the page.

### 7.6 Documents (V8)
A flat list of every document the vendor has submitted (superset of the onboarding upload list), each row showing file name/size and a status chip (`Verified`, `In review`, `Needs re-upload`, `Not uploaded` for optional docs not yet provided), with **View** and **Replace** actions per row. Replacing a file automatically re-queues it for verification. A link at the top jumps to the Verification status page (§7.3) for check-level detail.

### 7.7 Messages (V9 / mobile M4 note: mobile messaging screens for vendor are not separately itemized beyond the buyer-side M4 — treat vendor and buyer messaging as the same threaded system viewed from each side)
Two-pane inbox: conversation list (name, timestamp, truncated last-message preview, unread state) + thread view (chat bubbles, left = counterparty, right = self; file-attachment message bubbles supported, e.g. sharing a catalogue PDF inline) + composer with attach-file affordance and Send button.

### 7.8 Settings (V10)
- **Account** — Full name, Role (job title, e.g. "Managing Director"), Email, Phone.
- **Login & security** — connected SSO provider (with Disconnect), password change.
- **Team access** — the same team-member list/role model as onboarding Step 2 (§7.2), plus "+ Invite teammate".
- **Notifications** (toggles): Email me about verification updates, SMS for urgent document requests, New buyer messages, Product & platform updates (default off).
- **Danger zone** — Deactivate account: "hides your profile from buyers and pauses all checks; reactivate any time" (soft-delete, not permanent deletion).

### 7.9 Mobile vendor screens (Industry theme carries over responsively)
- **MV1** — Sign in, condensed to the same Vendor/Buyer toggle + SSO + single email-or-phone field.
- **MV1b** — Business-domain multi-select (subset shown; same underlying 16-category list).
- **MV2** — Verification status (condensed per-check list, same 7-check model).
- **MV3** — Trust profile summary (status badge, description, MOQ/lead-time stat pair, portfolio image grid).
- **MV4** — Team members & roles + trust score breakdown + past companies, reached via a secondary "back" navigation from the trust profile.
- **Explicitly out of mobile scope:** the full onboarding document/financials step (V4) and anything requiring multi-column desktop layouts for bulk document management.

---

## 8. Buyer flow — detailed requirements

Screens: B1–B8 (desktop) + M1–M5 (mobile). Editorial visual theme throughout (see §1 theme table).

### 8.1 Global buyer navigation
Persistent top bar: wordmark, **Discover · Bookmarked · Manage vendors · Messages · Disputes**, a global vendor search field, **Settings**, and an avatar. The Messages nav item carries an unread-count badge.

### 8.2 Create account (B1)
- Same Vendor/Buyer role toggle pattern as the vendor flow, defaulting to Buyer here.
- Fields: Company name, Work email, and a **"What are you sourcing?"** multi-select chip picker drawn from the same category taxonomy (§5).
- Google SSO supported; no explicit password field shown (implies SSO-first, or a follow-up step — flag as an assumption to confirm).
- No verification/approval gate is implied for buyers — buyer signup is self-serve and immediate, in contrast to the admin console's invite-only model.

### 8.3 Discover vendors (B2)
- Hero stats: verified-vendor count, category count, buyer-company count, and a "0 documents you chase" trust message.
- "Popular categories" quick-filter tiles (subset of the 16-category taxonomy).
- Filter chip row (category filters, single or multi-select — mockup shows one active at a time) plus a **"Verified only"** toggle (on by default in the mockup).
- Result count + "Sorted by best match" (implies a relevance-ranking algorithm — inputs undefined; flag as an open question, likely trust score + category/keyword match + recency).
- 4-up vendor card grid: factory photo, `Verified`/`Verifying` status badge, bookmark toggle (card-level, no navigation required), name, category + location, MOQ, lead time, and a **View profile** CTA whose visual weight is conditional on verification status (filled/primary for `Verified`, muted/outlined for `Verifying`).
- MOQ units vary by category (pieces, yards, or units) — must be a per-category configurable unit, not a fixed string.

### 8.4 Vendor profile — buyer view (B3)
- Hero: circular logo, name, `Verified` badge, category chips, location/founding/size meta, action cluster (Share, Bookmark, **Recommend**, **Message**, primary **Add to managed vendors**).
- **About**, **Operational capabilities** (capacity/MOQ/lead time/certifications), **Client portfolio** (photo grid), **Key contacts** (named team members with role, drawn from the vendor's own team-member list, §7.2/§7.8 — implies at least some team member entries are buyer-visible by design, distinct from the fully-internal admin roles).
- Sidebar: **Trust score** with breakdown (§6.4); **Verification audit** — check name + `Verified` + date per check, explicitly *without exposing documents* (§6.3), plus a **Certifications & expiry** sub-list (name, expiry date, with a red bold "expires soon" treatment once inside the reminder window); **Past companies worked for**; **Catalogue & links** (download PDF, external links).
- **Add to managed vendors** is an idempotent action: once added, the primary CTA is replaced with a confirmed, non-primary "✓ Added to managed vendors" state, and a success banner (B3b) offers a direct link into the Manage vendors list. The buyer's nav "active" state also shifts.

### 8.5 Relationship model — Bookmarked / Managed / Recommended (B4, B5, M3)
Three tab-scoped views of the buyer's relationship to vendors, sharing one underlying data model:
- **Bookmarked** — lightweight saved-for-later list (bookmark toggle on any card/profile). Row actions: View profile, **Add to managed vendors**.
- **Manage vendors** ("Managed" on mobile) — vendors the buyer has an active working relationship with. Table: Vendor, Since (date), Status (`Active` or `N dispute(s) open`), and a conditional action: **Raise dispute** when clean, **View dispute** when one is already open.
- **Recommended** — count-only tab implied by the profile's "Recommend" action; no dedicated screen provided in the mockup set. This action is what feeds the trust score's "Buyer recommendations" component (§6.4) — flag that a Recommend confirmation/detail screen needs to be designed.

*Note on URL:* the mockup's Manage-vendors screen resolves at `/working-with`, not `/manage-vendors` — preserve or reconcile intentionally with engineering.

### 8.6 Disputes — buyer view (B5 modal, B7, B8)
- **Raising a dispute** is only available from an existing managed-vendor relationship (via the Manage vendors row action or the vendor profile), never as a cold/unrelated action. Modal fields: **Issue category** (select, e.g. "Quality — below agreed spec"; category taxonomy includes Quality, Delivery, Payment sub-reasons per §8.7), **Description** (free text), **Evidence** (file/photo attach, drag-and-drop). Submit / Cancel.
- **Disputes list (B7)** — table of Vendor, Category, Raised date, Status, with a link into detail. Status values: `Admin reviewing`, `Resolved — refund issued`, `Closed — no action` (and by extension any of the admin decision outcomes, §8.8).
- **Dispute detail (B8)** — buyer's own submitted description; an **evidence & timeline** panel showing a 4-stage progression (buyer submitted → assigned to mediation → vendor responded → admin decision, with future stages visually de-emphasized/pending); a **case summary** sidebar (order reference, category, mediator = "TrustBridge team", target resolution date); and an **"Add to the record"** panel letting the buyer append further comments/evidence after initial submission, routed to the mediator.
- **Explicit privacy rule:** the buyer sees that the vendor responded (timeline event) but **not the vendor's response text itself** — that is visible only to platform admins during mediation (§9.5). Confirm this is intentional (asymmetric visibility) before build.

### 8.7 Messages — buyer view (B6 / mobile M4)
Same threaded messaging system as the vendor side (§7.7): conversation list + thread pane + composer, with inline file-attachment bubbles (e.g., vendor sharing a catalogue PDF) and a "View profile" shortcut from the thread header back to the vendor's profile.

### 8.8 Mobile buyer screens (M1–M5)
Editorial theme is explicitly preserved on mobile (not swapped for the Industry system). Covers: Discover (condensed filter chips + card grid), Vendor profile (condensed hero + stats + trust score + past companies), Manage vendors (tab list with a **Dispute** row action), Messages, and Disputes (status-chip cards). Functionally equivalent to their desktop counterparts at reduced information density — no mobile-only buyer features identified.

---

## 9. Platform / admin flow — detailed requirements

> **⚠️ NOT BUILT IN THE v3.0 DEMO.** This section remains the production specification. For the demo, the behaviours below that the vendor and buyer flows depend on — approving a vendor, rejecting a document with a reason, issuing a dispute decision — are performed from a single hidden **Demo Control** page (ARCHITECTURE.md §17). Everything else in this section (dashboard, queue, team, audit UI, reports, settings) is deferred.

Screens: A0, A0b, A1–A9 (11 screens total). Industry visual theme, desktop-only, invite-only access.

### 9.1 Global admin navigation
Sidebar: **Dashboard · Verification queue · Disputes · Reports · Team & roles · Audit log · Settings**. Top bar carries the signed-in staff member's name and team (e.g. "Ananya Rao · Verification team").

### 9.2 Authentication (A0, A0b)
- **No self-serve admin signup** — explicitly "Restricted to TrustBridge staff. Access is invite-only."
- Sign-in via company SSO or work email + password, followed by a **mandatory 6-digit two-factor code** (authenticator app + SMS fallback stated in copy — "sent to your authenticator app and to •••82") before session start.
- Explicit compliance statement on the login screen: "All sign-ins require a second factor and are logged to the audit trail" — every admin login must produce an audit-log entry including geo (e.g., "Signed in with SSO + 2FA from Chennai, IN", as seen in A7).

### 9.3 Dashboard (A1)
- Personalized, time-of-day greeting.
- 4 KPI tiles: Pending review count, Verified this week, Open disputes, Avg. review time.
- **"Needs your attention"** — a prioritized action feed mixing new unassigned submissions, expiring certifications, and disputes awaiting decision, each with a direct action link (Review / View / Mediate).
- **Team activity today** — per-staff-member counters (reviews completed, disputes closed) — a lightweight productivity/workload view.

### 9.4 Verification queue (A2) and vendor review detail (A3)
- Queue is tab-filterable by status with live counts: `All`, `New submissions`, `Manual review needed`, `Approved`, `Rejected`.
- Table: Vendor, Category, Submitted date, **Auto-checks** progress ("4/4 passed", "2/4 pending", "1/4 failed" — i.e., automated-check completion is shown independent of overall manual status), overall Status, Review action.
- **Review detail (A3):**
  - Case-level actions in the top bar: Reject, Request re-submission, **Verify vendor** (final approval).
  - Document checklist: each check (GSTIN, PAN, address proof, EPFO/ESIC, certifications) shown with its own status chip, verification-source detail line, and **per-document actions** (View file, Verify, Reject, Request re-submission, Message vendor) — i.e., reviewers can act at the individual-document level before making the case-level call.
  - Sidebar: vendor summary (category, location, submission date, "N/7 checks" completeness, next certification expiry highlighted), and a **per-vendor audit trail** distinguishing system-automated events from named-reviewer actions.

### 9.5 Disputes queue (A4) and mediation detail (A5)
- Queue tab-filterable: `All`, `Awaiting vendor response`, `Ready for decision`, `Resolved`, with counts.
- Table: Case ID, Buyer, Vendor, Category, Status, action (Mediate/View).
- **Mediation detail (A5):**
  - Top-bar actions: Message both parties, **Issue decision**.
  - **Side-by-side claim comparison** — buyer's claim text vs. vendor's response text (the response the buyer themselves cannot see, §8.6) — both are admin-visible here.
  - Pooled evidence gallery from both parties.
  - **Decision** — single-select radio between three outcomes: *Uphold buyer's claim* (require credit/re-work), *Uphold vendor's response* (dismiss), *Partial/split resolution* — plus a required reasoning text field explicitly **published to both parties** once submitted.
  - Sidebar: order reference/value, the vendor's current trust score and prior-dispute count (surfaced as mediation context — implies disputes and trust score are linked in the data model), and the SLA-derived target resolution date.

### 9.6 Team & roles (A6)
- Invite-only staff management: table of Name, Email, Role, Last active, action.
- **+ Invite teammate** primary action; a pending invitee shows "Invite pending" with a **Resend invite** action in place of Edit.
- Own row cannot be edited/self-demoted (no action shown for the signed-in admin's own row).
- Four roles as defined in §4.3, with the role definitions displayed as a persistent footnote on the page for reference.

### 9.7 Audit log (A7)
- Immutable, exportable event log — described as "Every verification, decision and access event on the platform — immutable and exportable for compliance."
- Searchable by vendor, case, or admin.
- Event classes observed: vendor document submissions/responses, dispute routing/assignment, document re-upload flags, admin sign-in events (with geolocation), vendor approvals, and staff invitations — each row attributed to either a named admin or "System".
- **Compliance requirement:** this log must be genuinely immutable (append-only) and support export, given the explicit "for compliance" framing.

### 9.8 Reports (A8)
- Date-range filter (default "Last 30 days") + **Export CSV**.
- 4 KPI tiles with period-over-period deltas: New vendors, Verification rate, Avg. review time, Disputes closed (with avg. resolution days).
- **Vendors by category** — bar/list breakdown across the category taxonomy.
- **Dispute outcomes** (rolling 90-day window) broken down by the four decision outcomes (buyer-favour / vendor-favour / partial / closed-no-action).
- **Certifications expiring in the next 60 days** — table (Vendor, Certification, Expiry date, **Notify vendor** action) — window matches the configurable reminder setting in A9.

### 9.9 Settings (A9) — platform configuration, admin-only
Four sections, each independently editable:
1. **Verification SLAs** — Target review time for new submissions (default 8 hours), Target dispute resolution time (default 5 business days), Certification expiry reminder lead time (default 60 days), Re-upload grace period (default 14 days).
2. **Required documents by category** — a rules engine mapping each vendor category to its required document set (e.g., Full-package manufacturer → GST, PAN, MCA, Bank, Factory license; Exporter → …, IEC code; Design studio/ODM → GST, PAN, Bank only), extensible via "+ Add category rule". This is the authoritative source for each vendor's "N/7 checks" completeness denominator and must stay in sync with the onboarding document list (§7.2 Step 3) and the vendor Documents page (§7.6).
3. **Security** — toggles for mandatory 2FA for all staff, SSO-only sign-in restriction, and a configurable auto-sign-out inactivity timeout (default 30 minutes).
4. **Notifications** — toggles for email digest of new submissions, alerts when a dispute reaches "ready for decision", and a weekly platform summary (off by default).

---

## 10. Cross-cutting data entities (inferred — for engineering scoping, not authoritative schema)

- **Account** (user identity) → belongs to exactly one **Company**.
- **Company** → carries exactly one account type: **Vendor** or **Buyer** (mutually exclusive, set at sign-up and immutable — see §4.5). Has a set of team-member Accounts each with a role (vendor-side: Owner/Admin/Merchandiser/Finance/Viewer; admin-side staff are a separate entity, not company members: Super admin/Verification reviewer/Dispute mediator/Read-only).
- **VendorProfile** → categories (multi), company details, capabilities (capacity/MOQ/lead time), about text, portfolio (photos, catalogue files, work-history entries, external links), trust score (computed), sharing/visibility settings.
- **Document** → type (from a category-conditional required-set), file, status (`Not uploaded`/`In review`/`Verified`/`Awaiting re-upload`/`Rejected`), verification source (auto-API name or "manual"), expiry date (for certifications), audit trail of status changes.
- **VerificationCase** → one per vendor submission cycle; aggregates Document statuses into an overall vendor status (`New submission`/`Manual review`/`Approved`/`Rejected`); has an assigned reviewer and an audit trail.
- **BuyerVendorRelationship** → buyer ↔ vendor, with independent boolean/state flags for bookmarked, managed (with a "since" date), recommended.
- **Dispute** → buyer, vendor, order reference, category (Quality/Delivery/Payment with sub-reason), buyer claim text + evidence, vendor response text + evidence (buyer-hidden), status (`Awaiting vendor response`/`Ready for decision`/`Resolved`; buyer-facing labels differ slightly, see §8.6), decision outcome + published reasoning, assigned mediator, SLA target date, timeline events.
- **MessageThread** → buyer ↔ vendor, ordered messages with optional file attachments.
- **AuditLogEntry** → timestamp, event description, actor (named admin or "System"), immutable.
- **PlatformSettings** → SLA values, required-documents-by-category rules, security toggles, notification toggles (singleton, admin-editable).

---

## 11. Non-functional requirements

- **Security:** admin console access is invite-only, requires password + mandatory TOTP 2FA (SSO-only enforcement available in production), and a configurable session inactivity timeout. *(v3.0 demo: no admin console exists; Demo Control sits behind a shared-secret gate and is excluded from production builds.)* Every access and decision event must be captured in an immutable, exportable audit log. *(Demo: TOTP 2FA and the audit log ship in full; OIDC SSO needs a paid identity tenant and is deferred.)*
- **Data privacy:** vendor-uploaded compliance documents and bank details must never be exposed to buyers — only verification outcomes, dates, and (for certifications) expiry status. This must be enforced at the API/data layer, not just hidden in the UI.
- **Responsiveness:** vendor sign-in, verification status, and trust profile must work responsively on mobile for both vendor and buyer surfaces; vendor onboarding's document/financials step and the entire admin console are desktop-only by design and do not need mobile layouts.
- **File handling:** statutory documents accept PDF/image up to 10MB each; portfolio catalogue files accept PDF up to 25MB.
- **SLA-driven UX:** review-time and resolution-time targets (§9.9) are not just internal metrics — they surface directly to end users (e.g., "typically clear within 24–48 hours" copy on the vendor confirmation screen, "Target resolution: 11 Aug 2026" on a dispute) and must be computed consistently from the same configurable settings.
- **Auditability/compliance:** the audit log's "immutable and exportable for compliance" framing suggests this platform anticipates external compliance/audit review (consistent with the Indian vendor-onboarding compliance domain: GST/PAN/MCA/Udyam/EPFO). Retention and export requirements should be confirmed with legal/compliance stakeholders. *(Demo: append-only enforcement and hash-chained tamper-evidence ship in full; 7-year WORM retention is deferred — irreversible retention on a demo would make test data undeletable.)*
- **Cost:** the demo runs at **₹0 recurring** on free tiers. Any change that introduces a paid dependency is a scope decision, not an implementation detail.

---

## 12. Open questions & assumptions to confirm before build

1. **Email verification step** for vendor/buyer signup is referenced in copy ("we'll email you to verify your address next") but has no corresponding screen — needs to be designed.
2. **Buyer signup** shows no password field, only SSO + form fields — confirm whether email/password signup is also supported for buyers as it is for vendors, or if buyers are SSO-only.
3. **Discovery relevance ranking** ("Sorted by best match") — the ranking algorithm's inputs (trust score, keyword match, recency, sponsorship?) are undefined and need a spec.
4. **"Recommend" flow** — referenced as a profile action and as a named tab/trust-score input, but no confirmation screen or detail view exists in the mockups; needs definition (is it a rating, a testimonial, a binary endorsement?).
5. **On-time delivery** trust-score component has no originating data source in the current screens (no order/shipment tracking is depicted) — clarify how this metric is captured, or whether it's manually entered/estimated in v1.
6. **Trust score breakdown reconciliation** — desktop (V6, 5 components) and mobile/buyer views (2–3 components shown) must resolve to one canonical, consistently-summing model.
7. **Buyer internal roles** — unlike vendor and admin sides, buyer accounts show no role/permission tiers; confirm if multi-user buyer companies need role scoping (e.g., can any buyer employee raise a dispute or add managed vendors?).
8. **Dispute-status label reconciliation** — the buyer-facing dispute list uses labels like "Admin reviewing" / "Resolved — refund issued" / "Closed — no action" while the admin queue uses "Awaiting vendor response" / "Ready for decision" / "Resolved" — confirm the mapping between these two label sets so they represent the same underlying state machine without contradiction.
9. **URL naming** — the Manage-vendors buyer screen resolves at `/working-with` in the mockup rather than `/manage-vendors`; confirm intended routing before implementation.
10. ~~Whether a company can hold both vendor and buyer roles.~~ **Resolved:** account type is mutually exclusive — a company is either a vendor or a buyer, never both (§4.5). The duplicate company name across both sides in the mockups is seed-data reuse. Remaining sub-question: the sign-in collision behaviour flagged in §4.5 (what happens when an email already registered as one type attempts sign-up as the other).

---

## 13. Screen inventory (reference index)

| ID | Screen | Flow |
|---|---|---|
| V1 | Sign in / create account | Vendor |
| V1b | Create account (vendor) | Vendor |
| V2 | Onboarding — business domain | Vendor |
| V3 | Onboarding — company profile | Vendor |
| V4 | Onboarding — documents & financials | Vendor |
| V4b | Submission confirmed | Vendor |
| V5 | Verification status dashboard | Vendor |
| V6 | Trust profile & sharing | Vendor |
| V7 | Portfolio & catalogue | Vendor |
| V8 | Documents | Vendor |
| V9 | Messages | Vendor |
| V10 | Settings | Vendor |
| B1 | Create account (buyer) | Buyer |
| B2 | Discover vendors | Buyer |
| B3 | Vendor profile (buyer view) | Buyer |
| B3b | Added to managed vendors (confirmation) | Buyer |
| B4 | Bookmarked vendors | Buyer |
| B5 | Manage vendors + raise dispute modal | Buyer |
| B6 | Messages | Buyer |
| B7 | Disputes list | Buyer |
| B8 | Dispute detail | Buyer |
| A0 | Admin sign in | Admin |
| A0b | Admin sign in — 2FA | Admin |
| A1 | Dashboard overview | Admin |
| A2 | Verification queue | Admin |
| A3 | Vendor review detail | Admin |
| A4 | Disputes queue | Admin |
| A5 | Dispute mediation detail | Admin |
| A6 | Team & roles | Admin |
| A7 | Audit log | Admin |
| A8 | Reports | Admin |
| A9 | Settings | Admin |
| MV1 | Sign in (mobile, vendor) | Mobile — vendor |
| MV1b | Business domain (mobile) | Mobile — vendor |
| MV2 | Verification status (mobile) | Mobile — vendor |
| MV3 | Trust profile (mobile) | Mobile — vendor |
| MV4 | Team, trust score & past work (mobile) | Mobile — vendor |
| M1 | Discover (mobile, buyer) | Mobile — buyer |
| M2 | Vendor profile (mobile, buyer) | Mobile — buyer |
| M3 | Manage vendors (mobile, buyer) | Mobile — buyer |
| M4 | Messages (mobile, buyer) | Mobile — buyer |
| M5 | Disputes (mobile, buyer) | Mobile — buyer |

46 screens total (32 desktop + 14 mobile), matching the mockup catalog's stated count.
