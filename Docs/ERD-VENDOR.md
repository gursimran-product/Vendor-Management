# TrustBridge ERD — Vendor onboarding, documents & profile

**Status:** v3.0 — demo build, vendor + buyer scope
**Parent:** [`ERD.md`](./ERD.md) — scope, canonical enumerations (§2), Definition of Done and release gates (§11), open items (§12)

> ONB (§4.2), DOC (§4.3) and VPROF (§4.5) requirement families, plus their field validation (§5.3-5.5).
>
> **Load this file when:** building the onboarding wizard, the upload pipeline, the documents list, or the trust profile / portfolio — T-1.3 through T-1.12, T-1.15.
>
> **You almost always also need `ERD.md`** — it holds the enumerations every requirement here references. Do not load the other `ERD-*.md` files unless the task spans them.

---

### 4.2 ONB — vendor onboarding

#### FR-ONB-001 — Three-step wizard with persistent progress
**Priority:** Must · **Source:** PRD §7.2 · **Screens:** V2, V3, V4

**Behaviour:** Steps are: 1. Business domain, 2. Company profile, 3. Documents & financials. A progress indicator shows all three at every step with completed steps marked. "Save & exit" is available at every step. Steps must be completed in order on first pass; completed steps are freely revisitable thereafter.

**AC-1** GIVEN step 1 is incomplete WHEN `/onboarding/documents` is requested directly THEN the user is redirected to the furthest incomplete step.
**AC-2** GIVEN step 2 is complete WHEN the user navigates back to step 1 THEN previously entered values are populated and editable.
**AC-3** The progress indicator marks exactly the completed steps at each of the three steps.

#### FR-ONB-002 — Autosave and resume
**Priority:** Must · **Source:** PRD §7.2 · **Edge:** EC-001

**Behaviour:** Every field autosaves to a draft on blur. "Save & exit" persists and returns to a holding page. On next sign-in the vendor resumes at the furthest incomplete step with all prior input intact. Reminder emails fire at 24h and 72h after abandonment, then stop.

**AC-1** GIVEN a value is entered and the field blurred WHEN the browser is closed without pressing Continue THEN the value is present on next load.
**AC-2** GIVEN abandonment at 24h and 72h THEN exactly two reminder emails are sent and no more.
**AC-3** GIVEN the vendor returns after abandonment THEN they land on the furthest incomplete step, not step 1.

#### FR-ONB-003 — Step 1: business domain selection
**Priority:** Must · **Source:** PRD §7.2 · **Screens:** V2, MV1b

**Behaviour:** A multi-select grid of all 16 categories (§2.1), each showing its descriptor subtitle. Copy: "Select all that apply — this shapes which documents, checks and buyer searches you show up in." City and State are also collected. At least one category is required.

**AC-1** GIVEN zero categories selected WHEN Continue is pressed THEN validation blocks with "Select at least one category".
**AC-2** GIVEN three categories are selected THEN exactly three `company_categories` rows exist.
**AC-3** All 16 categories from §2.1 render, each with its descriptor subtitle.

#### FR-ONB-004 — Step 2: company profile
**Priority:** Must · **Source:** PRD §7.2 · **Screens:** V3

**Behaviour:** Three field groups — Company details, Team members & roles, Social & web presence (optional). Field specifications in §5.3. Team invitations issued here follow `FR-AUTH-013`. The role legend is displayed: "Owner (full control) · Admin (manage team & docs) · Merchandiser (profile & buyer messages) · Finance (bank & billing) · Viewer (read-only)".

**AC-1** GIVEN all required company fields are valid WHEN Continue is pressed THEN a `companies` row exists with `account_type='vendor'` and the wizard advances.
**AC-2** GIVEN a teammate is invited during step 2 THEN they appear immediately in the table with status `invited` and an invitation email is queued.
**AC-3** The account creator appears in the team table as `owner` and their row offers no Edit action.

#### FR-ONB-005 — Step 3: documents & financials
**Priority:** Must · **Source:** PRD §7.2 · **Screens:** V4

**Behaviour:** Three groups — Statutory documents (upload tiles resolved per `FR-VER-001`), Bank account (holder name, IFSC, account number, cancelled cheque), Financials (optional: turnover band, ITR acknowledgements). Copy states "PDF or image, up to 10MB each. Most of these verify automatically." and, for bank, "Confirmed with a ₹1 penny-drop deposit — no action needed from you." Financials are labelled "optional, unlocks larger buyer engagements". Primary action: **Submit for verification**.

**AC-1** GIVEN a required document is not uploaded WHEN Submit is pressed THEN submission is blocked and each missing required document is named.
**AC-2** GIVEN the vendor selected `exporter` in step 1 THEN an IEC code tile is rendered as required, not optional.
**AC-3** GIVEN the vendor selected only `design_odm` THEN no factory-license tile is rendered as required.
**AC-4** GIVEN an account number is entered and saved THEN it renders masked showing only the last four digits.
**AC-5** GIVEN financials are left empty WHEN Submit is pressed THEN submission proceeds.

#### FR-ONB-006 — Submission confirmation
**Priority:** Must · **Source:** PRD §7.2 · **Screens:** V4b

**Behaviour:** On submission the vendor sees a confirmation stating which checks are already automated versus queued for manual review, with the 24–48 hour expectation and the promise of email updates. Copy explicitly releases the vendor from waiting: "You don't need to wait here — your dashboard and profile builder are open now." Primary action: "Go to your dashboard".

**AC-1** GIVEN submission completes THEN the confirmation lists automated checks and manual checks in separate rows with distinct statuses.
**AC-2** GIVEN the vendor navigates away immediately THEN the verification case remains `new_submission` and all enqueued check jobs still execute.

#### FR-ONB-007 — Step 3 is desktop-only with a graceful fallback
**Priority:** Must · **Source:** PRD §11, ARCH P7 · **Arch:** §20.4

**Behaviour:** Below 768px, step 3 renders a purpose-built interstitial: *"Uploading your documents works best on a larger screen. We've saved your progress and emailed you a link to continue on a computer."* A "Continue anyway" escape hatch renders a functional single-column version. Steps 1 and 2 are fully mobile-supported. The interstitial is server-rendered from a client hint with a CSS fallback so no broken layout flashes before JS loads.

**AC-1** GIVEN a 390px viewport WHEN step 3 is reached THEN the interstitial renders and a continuation email is sent once.
**AC-2** GIVEN "Continue anyway" is pressed at 390px THEN a functional single-column upload UI renders and uploads succeed.
**AC-3** GIVEN a 390px viewport with JavaScript disabled THEN the interstitial still renders (CSS fallback) and no desktop-width layout is shown.
**AC-4** The continuation email is sent at most once per 24 hours regardless of repeat visits.

#### FR-ONB-008 — Changing categories after submission
**Priority:** Must · **Source:** PRD §5 · **Edge:** EC-002

**Behaviour:** Editing categories after submission recomputes the required document set. Newly required documents appear as `not_uploaded`, the case returns to `manual_review`, and the vendor is shown exactly which documents the change added. No silent denominator change is permitted.

**AC-1** GIVEN an approved vendor adds `exporter` THEN an IEC requirement appears, the case returns to `manual_review`, and a message names IEC as newly required.
**AC-2** GIVEN a category is removed THEN documents required only by that category move to `skipped`, not deleted, and remain viewable in history.
**AC-3** GIVEN a category change WHEN the vendor views V5 THEN the "N of M" denominator reflects the new requirement set.

---

### 4.3 DOC — documents

#### FR-DOC-001 — Presigned direct-to-storage upload
**Priority:** Must · **Arch:** §8.3

**Behaviour:** Upload is a three-call sequence: `uploads.intent` returns a presigned PUT URL (5-minute TTL) and a storage key; the client PUTs directly to object storage; `uploads.complete` attaches it. File bytes never transit application servers. Multipart/resumable upload is used above 8MB.

**AC-1** GIVEN an upload intent is issued THEN the returned URL expires 5 minutes after issue and is rejected thereafter.
**AC-2** GIVEN a 20MB catalogue upload on a connection interrupted mid-transfer THEN the upload resumes without restarting from zero.
**AC-3** GIVEN `uploads.complete` is called with a key that was never issued to this company THEN `FORBIDDEN` is returned.

#### FR-DOC-002 — Server-side file validation
**Priority:** Must · **Arch:** §8.3 · **Edge:** EC-004

**Behaviour:** On completion the server validates: MIME sniffed from magic bytes (not the declared header or extension), size against the applicable cap (10MB statutory, 25MB catalogue, 10MB evidence), PDF structure parseable, and rejects password-protected/encrypted PDFs. Validation failures produce a specific message naming the cause.

**AC-1** GIVEN a `.pdf` file whose magic bytes are `MZ` (executable) THEN the upload is rejected with a type-mismatch message and the object is deleted.
**AC-2** GIVEN an 11MB statutory document THEN it is rejected server-side even if the client permitted selection.
**AC-3** GIVEN a password-protected PDF THEN it is rejected with "This PDF is password protected — upload an unlocked copy."
**AC-4** GIVEN a zero-byte file THEN it is rejected.

#### FR-DOC-003 — Antivirus scanning gate
**Priority:** Must · **Arch:** §8.3

**Behaviour:** Every uploaded object passes through the scanner interface before becoming retrievable or reviewable. `scan_status` transitions `pending → clean | infected | error`. Infected objects are quarantined, never served, the uploader is notified, and a security alert is raised. `error` triggers one rescan, then routes to manual staff attention.

> **Demo (`FR-SCOPE-012`, restored by U-11):** the scanner is a **stub that marks every file `clean`**. The gate, the state machine, the quarantine path and the infected-file handling are all fully implemented and tested with an injected fake result — only the detection engine is absent. **This is a genuine security gap; untrusted uploads must not be accepted until U-11 lands.**

**AC-1** GIVEN a document with `scan_status='pending'` WHEN a signed URL is requested by anyone including staff THEN the request is denied.
**AC-2** GIVEN the scanner reports infected (injected in the demo) THEN the file is never retrievable, the uploader is notified, and a security alert is emitted.
**AC-3** GIVEN a message attachment pending scan THEN the recipient sees a "Scanning…" state and no download control.

#### FR-DOC-004 — Image normalisation
**Priority:** Must · **Arch:** §8.3 · **Edge:** EC-003

**Behaviour:** HEIC/HEIF uploads are converted server-side to JPEG. EXIF orientation is applied, then all EXIF metadata (including GPS) is stripped before storage. Derivatives are generated for portfolio images (3 widths, AVIF + WebP) and catalogue PDFs (first-page preview).

**AC-1** GIVEN an iPhone HEIC upload THEN a JPEG is stored and renders in all browsers.
**AC-2** GIVEN a photo containing GPS EXIF data THEN the stored object and every derivative contain no GPS data.
**AC-3** GIVEN a portrait photo with EXIF rotation THEN it displays upright after processing.

#### FR-DOC-005 — Documents are versioned, never overwritten
**Priority:** Must · **Source:** PRD §7.6 · **Screens:** V8 · **Arch:** §5.2

**Behaviour:** "Replace" creates a new `documents` row and sets `superseded_by` on the prior row. No document is hard-deleted. The audit trail can always resolve the exact file a reviewer approved.

**AC-1** GIVEN a verified document is replaced THEN both rows persist, the old row has `superseded_by` set, and the old file remains retrievable by staff.
**AC-2** GIVEN a document is replaced three times THEN four rows exist forming an unbroken chain.
**AC-3** No API procedure performs a hard delete of a `documents` row (verified by router inspection).

#### FR-DOC-006 — Replacing a document re-queues verification
**Priority:** Must · **Source:** PRD §7.6 · **Screens:** V8 · **Arch:** §6.2

**Behaviour:** Replacing a file automatically returns its check to `in_review`. If the vendor's case was `approved`, a re-verification case opens **and the profile remains published** — a valid GST certificate does not become invalid because a clearer scan was uploaded. Staff see the case flagged.

**AC-1** GIVEN an approved vendor replaces their GST certificate THEN the check becomes `in_review`, a re-verification case opens, and `vendor_profiles.published_at` is unchanged.
**AC-2** GIVEN the replacement is rejected THEN the profile remains published and the case is flagged for an explicit delist decision (on Demo Control in v3.0, in A3 from U-16) — delisting is never automatic.

#### FR-DOC-007 — Documents list view
**Priority:** Must · **Source:** PRD §7.6 · **Screens:** V8

**Behaviour:** A flat list of every document in the vendor's effective requirement set plus any optional documents uploaded. Each row shows label, file name and size (or the optional/conditional annotation when absent), a status chip (§2.4), and actions: View, Replace, or Upload as applicable. A link navigates to the verification status page. Copy: "Everything you've submitted. Replace a file any time — it goes back to our verification team automatically."

**AC-1** GIVEN a document with status `awaiting_reupload` THEN the row shows the rejection reason verbatim and a "Replace now" action.
**AC-2** GIVEN an optional document never uploaded THEN the row shows "Not uploaded" with an Upload action and its optional annotation.
**AC-3** GIVEN a `viewer` role session THEN View is available and Replace/Upload are absent.

#### FR-DOC-008 — Document viewing is time-limited and logged
**Priority:** Must · **Arch:** §8.1, §9.5 · **Privacy:** NFR-PRIV-003

**Behaviour:** Viewing issues a signed URL with a 120-second TTL, rendered in a sandboxed viewer (`<iframe sandbox>` for PDF, `<img>` for images). Every issuance writes an audit entry identifying actor, document, and time.

**AC-1** GIVEN a signed document URL WHEN it is requested 121 seconds after issue THEN access is denied.
**AC-2** GIVEN a document is viewed from Demo Control THEN an audit entry of type `document.viewed` exists naming the actor (`demo-control` in v3.0, a named staff member from U-16) and the document.
**AC-3** GIVEN a signed URL is copied and opened in a different session within its TTL THEN it succeeds — the URL is the credential, which is why the TTL is short and issuance is logged.

#### FR-DOC-009 — Certification expiry tracking
**Priority:** Must · **Source:** PRD §6.2 · **Arch:** §9.6

**Behaviour:** Documents flagged as expiring (§2.2) require an `expires_on` date at upload. A nightly job (03:00 IST) transitions documents past their expiry to `expired` and reverts the corresponding check to `pending`. **An expired certification does not delist the vendor** — it reduces the trust score and displays as lapsed; delisting is a manual staff decision.

**AC-1** GIVEN a SEDEX document with `expires_on` = yesterday WHEN the nightly job runs THEN its status becomes `expired` and the check becomes `pending`.
**AC-2** GIVEN a certification expires THEN `vendor_profiles.published_at` is unchanged and the vendor remains discoverable.
**AC-3** GIVEN a certification expires THEN the trust score is recomputed with the `FR-TRUST-002` penalty applied.
**AC-4** GIVEN a certificate whose `expires_on` is already in the past is uploaded THEN it is rejected immediately with "This certificate expired on <date> — upload a current one."

#### FR-DOC-010 — Duplicate file detection
**Priority:** Should · **Edge:** EC-005

**Behaviour:** A SHA-256 hash is computed per upload. If the same hash is already attached to a different document type for the same company, the reviewer sees an advisory flag ("this file was also submitted as PAN card"). Upload is permitted — this is usually a genuine mistake, occasionally a fraud signal, and never an automatic rejection.

**AC-1** GIVEN the same file is uploaded as both PAN and address proof THEN both uploads succeed and A3 shows a duplicate advisory on both rows.
**AC-2** GIVEN a duplicate is detected THEN no notification is sent to the vendor.

#### FR-DOC-011 — Re-upload grace period
**Priority:** Must · **Source:** PRD §9.9 · **Arch:** §6.2

**Behaviour:** Entering `awaiting_reupload` starts a timer of `platform_settings.reupload_grace_days` (default 14). Reminders are sent at 7, 3 and 1 days remaining. On expiry the vendor is notified and the case is flagged for staff attention. **It never auto-rejects** — an unreachable vendor is a support problem, not a fraud determination.

**AC-1** GIVEN a document enters `awaiting_reupload` THEN `grace_expires_at` = now + configured days, computed against the business calendar.
**AC-2** GIVEN the grace period elapses with no re-upload THEN the case appears in the admin attention feed and the vendor status is unchanged.
**AC-3** GIVEN the grace period elapses THEN no automatic rejection or delisting occurs.

---


### 4.5 VPROF — vendor profile, portfolio & sharing

#### FR-VPROF-001 — Trust profile management view
**Priority:** Must · **Source:** PRD §7.4 · **Screens:** V6

**Behaviour:** The vendor's own view of their buyer-facing profile: header card (name, category chips, location/founding/employees, verification badge, "Preview as buyer" and "Share profile" actions), About, Operational capabilities (monthly capacity, MOQ, lead time, certifications), Client portfolio with a manage link, and Past companies & work history. Sidebar: trust score with component breakdown, verified-documents checklist, sharing & permissions.

**AC-1** GIVEN an unapproved vendor THEN a non-dismissible banner states buyers cannot see the profile yet and links to verification status.
**AC-2** GIVEN "Preview as buyer" THEN the profile renders exactly as `FR-VPROF-010` specifies, including the editorial theme, with an exit control.
**AC-3** GIVEN a `merchandiser` session THEN profile content is editable but sharing/visibility toggles are not.

#### FR-VPROF-002 — Operational capabilities
**Priority:** Must · **Source:** PRD §7.4 · **Screens:** V6, B3

**Behaviour:** Monthly capacity (value + unit), MOQ (value + unit), lead time (min–max days), certifications (derived from verified certification documents — not free text). MOQ and capacity units vary by category (§2.6).

**AC-1** GIVEN a fabric mill THEN the MOQ unit selector defaults to `yds` and offers all units in §2.6.
**AC-2** GIVEN certifications THEN they are derived from verified `sedex_smeta` / `iso_9001` documents; no free-text entry exists.
**AC-3** GIVEN lead time min > max WHEN saved THEN validation blocks with "Minimum lead time cannot exceed maximum".

#### FR-VPROF-003 — Sharing & visibility controls
**Priority:** Must · **Source:** PRD §7.4 · **Screens:** V6 · **Privacy:** NFR-PRIV-004

**Behaviour:** Per-field toggles govern the buyer-facing profile: Contact info (default on), Financial summary (default off). **Bank details are not a toggle** — they render as a fixed "Never shared" row with no control. A usage line reports "Shared with N buyers this month", derived from share-link access logs.

**AC-1** GIVEN Financial summary is off THEN B3 renders no turnover data and the API payload contains no turnover field.
**AC-2** No API procedure exists that could set a bank-details visibility flag (verified by router inspection).
**AC-3** GIVEN Contact info is off THEN key contacts are absent from B3 and from the API payload.

#### FR-VPROF-004 — Portfolio photos
**Priority:** Must · **Source:** PRD §7.5 · **Screens:** V7

**Behaviour:** Drag-and-drop or click-to-upload image grid with reordering. Images pass the §4.3 pipeline. Copy: "Finished garments, factory floor, fabric swatches".

**AC-1** GIVEN a photo is dropped on a tile THEN it uploads with visible progress and renders on completion.
**AC-2** GIVEN photos are reordered THEN the order persists and matches on the buyer-facing profile.
**AC-3** GIVEN a keyboard-only user THEN each drop zone is reachable and actionable via keyboard (`NFR-A11Y-003`).

#### FR-VPROF-005 — Catalogue files
**Priority:** Must · **Source:** PRD §7.5 · **Screens:** V7

**Behaviour:** PDF lookbooks/catalogues up to 25MB each, shown with name, size, and a Replace action. Buyers can download them from the published profile.

**AC-1** GIVEN a 26MB PDF THEN it is rejected client- and server-side with the limit stated.
**AC-2** GIVEN a catalogue is replaced THEN the prior version is superseded, not deleted.
**AC-3** GIVEN a catalogue pending virus scan THEN it is not downloadable from the buyer profile.

#### FR-VPROF-006 — Work history
**Priority:** Must · **Source:** PRD §7.4, §7.5 · **Screens:** V6, V7

**Behaviour:** Editable rows of Company, What you delivered, Duration (start, optional end). `status` derives as `in_progress` when no end date, else `completed`. Rows are addable and removable inline and appear on the buyer-facing profile.

**AC-1** GIVEN no end date THEN the entry renders "In progress" and "Since <start>".
**AC-2** GIVEN an end date before the start date THEN validation blocks.
**AC-3** GIVEN a work-history entry naming a company present on the platform THEN `FR-TRUST-004`'s confirmation request is triggered.

#### FR-VPROF-007 — External links
**Priority:** Should · **Source:** PRD §7.5 · **Screens:** V7

**Behaviour:** Labelled URL rows for website, Instagram, LinkedIn, Behance, WhatsApp, or a custom label/URL pair. Each removable. URLs are validated for scheme (`https` only) and rendered with `rel="noopener noreferrer nofollow"`.

**AC-1** GIVEN a `javascript:` URL THEN it is rejected at validation.
**AC-2** GIVEN an `http://` URL THEN it is rejected with a message requiring HTTPS.
**AC-3** GIVEN a rendered external link THEN it carries `rel="noopener noreferrer nofollow"` and `target="_blank"`.

#### FR-VPROF-008 — Portfolio publication is gated on verification
**Priority:** Must · **Source:** PRD §7.5

**Behaviour:** Portfolio, catalogue and work history are editable at any time but appear on the buyer-facing profile only once the vendor is approved.

**AC-1** GIVEN an unapproved vendor with portfolio content THEN no buyer-facing surface exposes it.
**AC-2** GIVEN approval occurs THEN existing portfolio content becomes visible without further vendor action.

#### FR-VPROF-009 — Profile completeness
**Priority:** Should · **Arch:** §10.2 · **Edge:** EC-030

**Behaviour:** Completeness is computed from: About present, ≥3 portfolio photos, all capability fields set, ≥1 work-history entry. It contributes to discovery ranking and is surfaced to the vendor as a prompt, never as a punitive score.

**AC-1** GIVEN a profile missing About THEN the vendor sees a specific prompt naming the missing element.
**AC-2** GIVEN every profile section is empty THEN each renders its defined empty state and no page error occurs.

#### FR-VPROF-010 — Buyer-facing vendor profile
**Priority:** Must · **Source:** PRD §8.4 · **Screens:** B3, M2

**Behaviour:** Editorial-themed profile: hero (logo, name, verification badge, category chips, meta, actions), About, Operational capabilities, Client portfolio, Key contacts (subject to `FR-VPROF-003`), and a sidebar of Trust score, Verification audit, Past companies, Catalogue & links. The verification audit shows check name, verified status, and date, plus a Certifications & expiry sub-list — and carries the copy "Checked by TrustBridge — document contents stay private to the vendor."

**AC-1** GIVEN any buyer session THEN the response payload contains no document storage key, file name, or provider response (`NFR-PRIV-001`).
**AC-2** GIVEN a certification within the expiry reminder window THEN it renders with the "soon" emphasis.
**AC-3** GIVEN an unapproved vendor's profile URL is requested by a buyer THEN `NOT_FOUND` is returned.
**AC-4** The verification-privacy copy is present verbatim.

#### FR-VPROF-011 — Vendor slug stability
**Priority:** Must · **Arch:** §5.2 · **Edge:** EC-029

**Behaviour:** `slug` is generated from the trade name, collision-suffixed, and becomes immutable once the profile is published so external links do not rot. Non-Latin names are transliterated; if transliteration yields an empty string, a numeric slug is used.

**AC-1** GIVEN two vendors named "Meridian Apparel" THEN the second receives a distinct suffixed slug.
**AC-2** GIVEN a published vendor renames their trade name THEN the slug is unchanged.
**AC-3** GIVEN a company name entirely in Devanagari THEN a non-empty valid slug is produced.

#### FR-VPROF-012 — Share links
**Priority:** Should · **Source:** PRD §7.4 · **Screens:** V6 · **Edge:** EC-025

**Behaviour:** "Share profile" creates a per-recipient, revocable, expiring token granting unauthenticated read of the profile under the same visibility rules as a buyer view. Every access is logged; the "Shared with N buyers this month" figure derives from that log. Revocation is immediate.

**AC-1** GIVEN a share token is revoked THEN the next request using it returns `NOT_FOUND`.
**AC-2** GIVEN a share link is accessed THEN an access log row records timestamp, token, and coarse IP geo.
**AC-3** GIVEN a share-link view THEN the payload obeys `FR-VPROF-003` visibility and `NFR-PRIV-001` exactly as a buyer view does.
**AC-4** GIVEN an expired share token THEN access is refused.

---


### 5.3 V2 / V3 / MV1b — onboarding steps 1 & 2

| Screen | Field | Type | Required | Constraints | Error copy |
|---|---|---|---|---|---|
| V2 | Business categories | multi-select | ✓ | ≥1 of the 16 | "Select at least one category" |
| V2 | City | text | ✓ | 2–100 chars | "Enter your city" |
| V2 | State | select | ✓ | ISO 3166-2:IN subdivision | "Select your state" |
| V3 | Legal entity name | text | ✓ | 2–200 chars | "Enter your registered legal entity name" |
| V3 | Trade / brand name | text | ✓ | 2–200 chars; seeds the slug | "Enter your trade or brand name" |
| V3 | Entity type | select | ✓ | §2.6 | "Select your entity type" |
| V3 | Year established | number | ✓ | 1800 ≤ y ≤ current IST year | "Enter a year between 1800 and <current>" |
| V3 | Employees | select | ✓ | §2.6 bands | "Select your employee count" |
| V3 | Registered address | textarea | ✓ | 10–500 chars | "Enter your registered address" |
| V3 | Invite by email | text | — | email; not already in another company | "Enter a valid email address" / "This person already belongs to another company" |
| V3 | Invite role | select | ✓ if email present | §2.5 vendor roles | "Select a role" |
| V3 | Website | url | — | https URL | "Enter a valid https:// URL" |
| V3 | Instagram | text | — | handle or URL; normalised to a URL | "Enter a valid Instagram handle or URL" |
| V3 | LinkedIn | text | — | URL or `/company/<slug>` path | "Enter a valid LinkedIn URL" |
| V3 | WhatsApp Business | phone | — | E.164 | "Enter a valid phone number" |

### 5.4 V4 — onboarding step 3

| Field | Type | Required | Constraints | Error copy |
|---|---|---|---|---|
| Statutory document tiles | file | per `FR-VER-001` | PDF/JPEG/PNG/HEIC; ≤10MB; magic-byte checked; scanned | "Upload a PDF or image up to 10MB" / "This file type isn't supported" / "This PDF is password protected — upload an unlocked copy" |
| Certification expiry date | date | ✓ when the document expires (§2.2) | must be in the future | "This certificate expired on <date> — upload a current one" |
| Account holder name | text | ✓ | 2–200 chars; compared to legal name at penny-drop | "Enter the account holder's name" |
| IFSC | text | ✓ | IFSC format; bank/branch resolved and displayed for confirmation | "Enter a valid 11-character IFSC code" |
| Account number | text | ✓ | 9–18 digits; re-entry confirmation field must match | "Enter a valid account number" / "Account numbers don't match" |
| Cancelled cheque | file | ✓ | as statutory documents | as above |
| Annual turnover | select | — | §2.6 bands | — |
| ITR acknowledgements | file[] | — | ≤2 files; PDF; ≤10MB each | "Upload up to 2 PDF files, 10MB each" |

### 5.5 V6 / V7 — profile, portfolio & sharing

| Field | Type | Required | Constraints | Error copy |
|---|---|---|---|---|
| About | textarea | — | ≤2000 chars | "Must be 2,000 characters or fewer" |
| Monthly capacity value | number | — | 1–100,000,000 integer | "Enter a number greater than 0" |
| Monthly capacity unit | select | ✓ if value set | §2.6 | "Select a unit" |
| MOQ value | number | — | 1–1,000,000 integer | "Enter a number greater than 0" |
| MOQ unit | select | ✓ if value set | §2.6 | "Select a unit" |
| Lead time min / max | number | — | 1–365; min ≤ max | "Minimum lead time cannot exceed maximum" |
| Portfolio photo | file | — | JPEG/PNG/HEIC/WebP; ≤10MB; ≤20 per company | "Upload an image up to 10MB" / "You can upload up to 20 photos" |
| Catalogue file | file | — | PDF only; ≤25MB; ≤10 per company | "Upload a PDF up to 25MB" |
| Work history — company | text | ✓ | 2–200 chars | "Enter the company name" |
| Work history — delivered | text | ✓ | 2–500 chars | "Describe what you delivered" |
| Work history — start | date | ✓ | not in the future | "Start date cannot be in the future" |
| Work history — end | date | — | ≥ start; blank means ongoing | "End date must be after the start date" |
| Link label | text | ✓ if URL set | 2–60 chars | "Enter a label for this link" |
| Link URL | url | ✓ if label set | https only | "Enter a valid https:// URL" |
| Visibility — contact info | toggle | — | default on | — |
| Visibility — financial summary | toggle | — | default off | — |


