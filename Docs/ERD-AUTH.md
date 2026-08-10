# TrustBridge ERD — Authentication, identity & permissions

**Status:** v3.0 — demo build, vendor + buyer scope
**Parent:** [`ERD.md`](./ERD.md) — scope, canonical enumerations (§2), Definition of Done and release gates (§11), open items (§12)

> Permission matrices (§3) and the AUTH requirement family (§4.1), plus auth field validation (§5.2).
>
> **Load this file when:** building sign-in / sign-up, sessions, team invites, roles, or tenant isolation — T-0.5, T-0.8, T-1.1, T-1.5, T-3.1.
>
> **You almost always also need `ERD.md`** — it holds the enumerations every requirement here references. Do not load the other `ERD-*.md` files unless the task spans them.

---

## 3. Actors & permission matrices

### FR-AUTH-040 — Vendor company permission matrix
**Priority:** Must · **Source:** PRD §4.1 · **Arch:** §7.6

Each cell below is an independently testable authorization rule. Enforcement is server-side in tRPC middleware (§6); hiding a control in the UI is presentation, never enforcement.

| Action | Owner | Admin | Merchandiser | Finance | Viewer |
|---|:---:|:---:|:---:|:---:|:---:|
| View company profile, documents (metadata), verification status | ✓ | ✓ | ✓ | ✓ | ✓ |
| Edit company details (legal name, entity type, address, etc.) | ✓ | ✓ | ✓ | — | — |
| Edit business categories | ✓ | ✓ | — | — | — |
| Invite team member / change role / remove member | ✓ | ✓ | — | — | — |
| Transfer ownership | ✓ | — | — | — | — |
| Upload / replace statutory documents | ✓ | ✓ | — | — | — |
| View or edit bank details | ✓ | — | — | ✓ | — |
| Submit for verification | ✓ | ✓ | — | — | — |
| Edit portfolio, catalogue, work history, links | ✓ | ✓ | ✓ | — | — |
| Change profile sharing / visibility settings | ✓ | ✓ | — | — | — |
| Create / revoke share links | ✓ | ✓ | ✓ | — | — |
| Read and send buyer messages | ✓ | ✓ | ✓ | — | — |
| Respond to a dispute, add evidence | ✓ | ✓ | ✓ | — | — |
| Edit notification preferences (own) | ✓ | ✓ | ✓ | ✓ | ✓ |
| Deactivate / reactivate company account | ✓ | — | — | — | — |

**AC-1** GIVEN a `viewer` session WHEN any mutation in the table above marked `—` for viewer is invoked directly against the API THEN the response is `FORBIDDEN` and no state changes.
**AC-2** GIVEN a `merchandiser` session WHEN the bank details field group is requested THEN the response omits the field entirely (not a masked or null value).
**AC-3** GIVEN a `finance` session WHEN `documents.list` is called THEN statutory document metadata is returned but portfolio mutation procedures return `FORBIDDEN`.

### FR-AUTH-041 — Buyer company permission matrix
**Priority:** Must · **Source:** PRD §4.2 (gap resolved) · **Arch:** §7.6

| Action | Owner | Admin | Viewer |
|---|:---:|:---:|:---:|
| Search and view vendor profiles | ✓ | ✓ | ✓ |
| Bookmark / un-bookmark a vendor | ✓ | ✓ | — |
| Add to / remove from managed vendors | ✓ | ✓ | — |
| Recommend a vendor | ✓ | ✓ | — |
| Read messages | ✓ | ✓ | ✓ |
| Send messages / initiate threads | ✓ | ✓ | — |
| Raise a dispute | ✓ | ✓ | — |
| Add to a dispute record | ✓ | ✓ | — |
| Withdraw a dispute | ✓ | ✓ | — |
| Confirm a vendor's work-history claim | ✓ | ✓ | — |
| Invite team member / change role | ✓ | ✓ | — |
| Deactivate company account | ✓ | — | — |

**AC-1** GIVEN a buyer `viewer` session WHEN `disputes.raise` is invoked THEN `FORBIDDEN` is returned and no dispute row is created.

### FR-AUTH-042 — Platform staff permission matrix
**Priority:** Must · **DEFERRED IN DEMO** (`FR-SCOPE-017`, restored at U-16) · **Source:** PRD §4.3, §9.6 · **Arch:** §7.6

> **Demo behaviour:** there is no staff auth realm and no staff role in v3.0. Every platform-team action is performed from Demo Control behind a shared-secret gate and attributed to the single actor `demo-control` (`FR-DEMO-002`). The `staff_users` table and the four role values remain in the schema (§2.5) so restoration needs no migration, but no row is created and no staff session exists. The matrix below is the production specification.

| Action | Super admin | Verification reviewer | Dispute mediator | Read-only |
|---|:---:|:---:|:---:|:---:|
| View verification queue | ✓ | ✓ | — | — |
| View vendor documents (signed URL) | ✓ | ✓ | — | — |
| Verify / reject / request re-submission (document level) | ✓ | ✓ | — | — |
| Verify vendor / reject vendor (case level) | ✓ | ✓ | — | — |
| Assign / reassign a verification case | ✓ | ✓ | — | — |
| View disputes | ✓ | ✓ (read) | ✓ | — |
| View dispute evidence | ✓ | — | ✓ | — |
| Issue a dispute decision | ✓ | — | ✓ | — |
| Release a dispute back to the pool | ✓ | — | ✓ | — |
| Message a vendor or buyer as the platform | ✓ | ✓ | ✓ | — |
| View reports | ✓ | ✓ | ✓ | ✓ |
| Export report CSV | ✓ | ✓ | ✓ | ✓ |
| Notify vendor of expiring certification | ✓ | ✓ | — | — |
| Invite / edit / disable staff | ✓ | — | — | — |
| Edit platform settings | ✓ | — | — | — |
| View and search audit log | ✓ | — | — | ✓ |
| Export audit log | ✓ | — | — | ✓ |

**AC-1** GIVEN a `read_only` staff session WHEN any mutation procedure on the admin router is invoked THEN `FORBIDDEN` is returned and an audit entry of type `authz.denied` is written.
**AC-2** GIVEN a `dispute_mediator` session WHEN a vendor document signed URL is requested THEN the request is denied at the signing layer and logged as a security event.

### FR-AUTH-043 — Staff self-protection rules
**Priority:** Must · **DEFERRED IN DEMO** (`FR-SCOPE-017`, restored at U-16) · **Source:** Screen A6 · **Arch:** §7.6

> **Demo behaviour:** not applicable — no staff accounts exist. `FR-AUTH-014` (vendor/buyer ownership transfer) is the equivalent rule on the marketplace side and **is** built.

**Behaviour:** A staff member cannot edit their own row, change their own role, or disable their own account. The final active `super_admin` cannot be demoted or disabled. Enforced inside a transaction using `SELECT … FOR UPDATE` on `staff_users` so concurrent attempts cannot both succeed.

**AC-1** GIVEN Ananya is signed in WHEN her own row is rendered in A6 THEN no Edit action is present for that row.
**AC-2** GIVEN Ananya attempts `team.updateRole` targeting her own id WHEN the request is processed THEN `SELF_MODIFICATION_FORBIDDEN` is returned.
**AC-3** GIVEN exactly one active `super_admin` exists WHEN a request demotes or disables that account THEN `LAST_SUPER_ADMIN` is returned and no write occurs.
**AC-4** GIVEN two concurrent requests each demoting one of the two remaining super admins WHEN both are processed THEN exactly one succeeds and the other returns `LAST_SUPER_ADMIN`.

### FR-AUTH-044 — Tenant isolation
**Priority:** Must · **Source:** PRD §10 · **Arch:** §7.7

**Behaviour:** Every marketplace repository function requires an explicit `AuthContext` argument carrying `company_id`; there is no callable overload without one. Postgres RLS is enabled on `documents`, `disputes`, `messages`, `threads`, `evidence` as defence in depth, with `SET LOCAL app.company_id` per transaction.

**AC-1** GIVEN company A's session WHEN any resource id belonging to company B is requested by direct id THEN `NOT_FOUND` is returned (not `FORBIDDEN` — existence is not disclosed).
**AC-2** GIVEN RLS is active WHEN a query is executed without `app.company_id` set THEN zero rows are returned from the protected tables.
**AC-3** A static analysis check fails CI if any repository export omits the `AuthContext` parameter.

---


### 4.1 AUTH — authentication, identity & sessions

#### FR-AUTH-001 — Role fork precedes all authentication
**Priority:** Must · **Source:** PRD §7.1, §8.2 · **Screens:** V1, V1b, B1, MV1 · **Arch:** §7.2

**Behaviour:** The "I am a" Vendor/Buyer selector is the topmost control on sign-in and create-account, rendered above SSO buttons and all form fields. The selection is captured before any auth provider is invoked and carried through the OAuth `state` parameter so it survives the provider round trip. It also determines which visual theme the post-auth destination renders in (§2.7, `NFR-RESP-006`).

**Failure modes:** If `state` is missing or tampered on OAuth callback, the flow restarts at role selection with an explanatory message; it never defaults to a role.

**AC-1** GIVEN the sign-in page loads THEN the role selector appears above the SSO buttons in DOM order.
**AC-2** GIVEN "Buyer" is selected WHEN Google SSO completes THEN the resulting session's intended account type is `buyer` and the user lands on the editorial-themed destination.
**AC-3** GIVEN the OAuth `state` is altered in transit WHEN the callback is processed THEN authentication is rejected and the user restarts at role selection.
**AC-4** GIVEN no role has been selected WHEN "Continue" is pressed THEN a validation message is shown and no request is issued.

#### FR-AUTH-002 — Vendor account creation is thin
**Priority:** Must · **Source:** PRD §7.1 · **Screens:** V1b

**Behaviour:** Vendor sign-up collects exactly: full name, work email or phone number, password. No company details are requested. SSO (Google, Microsoft) substitutes for name/email/password.

**AC-1** GIVEN the vendor create-account screen THEN no field requesting company name, GST, category, or address is present.
**AC-2** GIVEN a successful sign-up THEN a `users` row exists with `company_id = NULL` and the intended account type recorded.

#### FR-AUTH-003 — Buyer account creation
**Priority:** Must · **Source:** PRD §8.2 · **Screens:** B1 · **PROVISIONAL** (see §12 OI-2)

**Behaviour:** Buyer sign-up collects company name, work email, password, and a multi-select "What are you sourcing?" chip picker drawn from §2.1. Google and Microsoft SSO are offered. A password field is included, deviating from the B1 mockup which shows SSO only — restricting buyers to SSO would exclude brands not on Google/Microsoft email.

**AC-1** GIVEN buyer sign-up completes THEN a `companies` row exists with `account_type='buyer'` and one `company_categories` row per selected sourcing chip.
**AC-2** GIVEN zero sourcing chips are selected WHEN submit is pressed THEN validation blocks submission with "Select at least one category".

#### FR-AUTH-004 — Account type is mutually exclusive and immutable
**Priority:** Must · **Source:** PRD §4.5 · **Arch:** §5.2, P4

**Behaviour:** `companies.account_type` is set at creation and can never change. Enforced by a `BEFORE UPDATE` trigger that raises an exception, independent of application code.

**AC-1** GIVEN a company with `account_type='vendor'` WHEN an UPDATE sets it to `'buyer'` via raw SQL under the application role THEN the statement raises an exception and the row is unchanged.
**AC-2** No API procedure accepting an account-type change exists (verified by router inspection test).

#### FR-AUTH-005 — Account-type collision on sign-up
**Priority:** Must · **Source:** PRD §4.5 · **Arch:** §7.2 · **Edge:** EC-024

**Behaviour:** If a verified identity already belongs to a company of the other account type, sign-up is blocked with: *"This email is already registered as a vendor account. Buyer and vendor accounts are separate — use a different email address to create a buyer account."* (roles substituted appropriately). Detection occurs **after** identity verification (post-OAuth or post-email-verification), never on the anonymous form, so the endpoint cannot be used to enumerate registered addresses.

**AC-1** GIVEN `rakesh@example.com` owns a vendor company WHEN the same identity completes buyer sign-up via SSO THEN the collision message is shown and no buyer company is created.
**AC-2** GIVEN an unauthenticated sign-up form submission with an existing email WHEN the response is returned THEN it is indistinguishable from the response for a non-existent email.
**AC-3** GIVEN a collision is detected THEN an audit entry of type `auth.account_type_collision` is written.

#### FR-AUTH-006 — Email verification
**Priority:** Must · **Source:** PRD §12 OQ-1 (gap filled) · **Arch:** §7.3 · **Screen:** *design needed — no mockup*

**Behaviour:** A signed, single-use token valid 24 hours is emailed on sign-up; stored hashed. An unverified vendor may complete onboarding steps 1–2 but **cannot** submit for verification (step 3). An unverified buyer may browse but cannot message or raise disputes. Resend is limited to 3/hour/address with exponential cooldown.

> **Demo behaviour (`FR-SCOPE-018`, restored at U-17):** there is no email channel, so no token can reach anyone. Sign-up sets `email_verified_at` immediately. **The gate itself remains in code and is still evaluated** — `submitForVerification` still calls it and still returns `EMAIL_NOT_VERIFIED` when the flag is unset — so restoring email re-arms the gate without touching the call sites. No screen claims an email was sent, and `/verify-email` is not built (OI-8 is therefore not blocking in v3.0).

**AC-D1** GIVEN sign-up completes in the demo THEN `email_verified_at` is set in the same transaction and no email row, job, or "check your inbox" copy is produced.
**AC-D2** GIVEN `email_verified_at` is cleared by a test fixture WHEN "Submit for verification" is pressed THEN submission is still blocked, proving the gate is live rather than removed.
**AC-1** *(on restoration)* GIVEN an unverified vendor WHEN "Submit for verification" is pressed THEN submission is blocked with a message naming email verification as the reason and offering a resend action.
**AC-2** *(on restoration)* GIVEN a verification token is used once WHEN it is presented again THEN it is rejected as already used.
**AC-3** *(on restoration)* GIVEN a token older than 24h WHEN presented THEN it is rejected with an offer to resend.
**AC-4** *(on restoration)* GIVEN 3 resends within an hour WHEN a 4th is requested THEN `429` with `Retry-After` is returned.

#### FR-AUTH-007 — Phone verification
**Priority:** Should · **DEFERRED IN DEMO** (`FR-SCOPE-010`, restored by U-7) · **Source:** PRD §7.1 · **Arch:** §7.3

**Behaviour (on restoration):** 6-digit OTP via SMS, 10-minute expiry, 5 attempts, then a 15-minute lockout. Required when phone is the primary identifier or when SMS notifications are enabled.

**Demo behaviour:** phone numbers are collected, validated for format (§5.1) and stored, but never verified. `phone_verified_at` remains null. No surface claims the number is verified.

**AC-D1** GIVEN a phone number is saved in the demo THEN `phone_verified_at` is null and no UI displays a verified indicator for it.
**AC-1** *(on restoration)* GIVEN 5 incorrect OTP attempts WHEN a 6th is submitted THEN the account is locked for 15 minutes and the attempt is audit-logged.
**AC-2** *(on restoration)* GIVEN an OTP older than 10 minutes WHEN submitted THEN it is rejected as expired.

#### FR-AUTH-008 — Marketplace session management
**Priority:** Must · **Arch:** §7.1, §7.5

**Behaviour:** `HttpOnly`, `Secure`, `SameSite=Lax`, `__Host-` prefixed cookie; 30-day rolling expiry. Each user row carries `session_version`; incrementing it invalidates all existing sessions at the next request.

**AC-1** GIVEN a password change WHEN any pre-existing session makes a request THEN it is rejected and the user is redirected to sign-in.
**AC-2** GIVEN "sign out everywhere" is invoked THEN all other sessions for that user are invalid on their next request.
**AC-3** Session cookies are inaccessible to JavaScript (verified by asserting `document.cookie` omits them).

#### FR-AUTH-009 — Admin sign-in
**Priority:** Must · **DEFERRED IN DEMO** (`FR-SCOPE-017`, restored at U-16) · **Source:** PRD §9.2 · **Screens:** A0 · **Arch:** §7.5

> **Demo behaviour:** no admin origin, no staff sign-in. Demo Control is reached at `/demo-control` behind a shared-secret gate (`FR-DEMO-002`), which is an operator gate, not an identity — it grants no session, carries no role, and is excluded from production builds. **The rule that a marketplace session must never authorise a platform-team action survives in full:** Demo Control checks the secret and nothing else, and no marketplace procedure can reach a Demo Control mutation.

**Behaviour:** Company OIDC SSO, or email + password when `platform_settings.sso_only = false`. No self-serve sign-up exists on the admin origin. Copy states "Restricted to TrustBridge staff. Access is invite-only." and "All sign-ins require a second factor and are logged to the audit trail."

**AC-1** GIVEN `sso_only = true` WHEN the sign-in page renders THEN the email/password fields are absent, not merely disabled.
**AC-2** No route exists on the admin origin that creates a `staff_users` row from an unauthenticated request (verified by router inspection).
**AC-3** GIVEN a valid marketplace session cookie WHEN it is presented to the admin origin THEN it is not accepted as authentication.

#### FR-AUTH-010 — Admin two-factor authentication
**Priority:** Must · **DEFERRED IN DEMO** (`FR-SCOPE-017`, restored at U-16) · **Source:** PRD §9.2 · **Screens:** A0b · **Arch:** §7.5

> **Demo behaviour:** not applicable — there are no staff accounts to protect. TOTP is not built in v3.0. (This is a change from v2.0, which shipped it; it existed only for the admin realm.)

**Behaviour:** TOTP, 6 digits, ±1 time-step drift tolerance, consumed counters cached to block replay. Mandatory whenever `platform_settings.require_2fa = true` (default). Backup codes issued once at enrolment, stored hashed, single-use. Input is six single-character fields with auto-advance, backspace-to-previous, and paste-splitting of a 6-digit clipboard value. Rate limit: 5 attempts / 10 minutes, then a 15-minute lock.

**AC-1** GIVEN a correct password and no 2FA code WHEN the session is created THEN it is in a `pending_2fa` state with access to no admin procedure other than code submission.
**AC-2** GIVEN a valid TOTP code WHEN it is submitted a second time within its window THEN it is rejected as replayed.
**AC-3** GIVEN a 6-digit string is pasted into the first OTP box THEN one digit populates each of the six boxes.
**AC-4** GIVEN 5 failed code attempts THEN further attempts are locked for 15 minutes and an audit entry is written.
**AC-5** GIVEN a used backup code WHEN re-presented THEN it is rejected.

#### FR-AUTH-011 — Admin session idle timeout
**Priority:** Must · **DEFERRED IN DEMO** (`FR-SCOPE-017`, restored at U-16) · **Source:** PRD §9.9 · **Arch:** §7.5

> **Demo behaviour:** not applicable — no admin session exists. Marketplace session handling (`FR-AUTH-008`) is unchanged and built.

**Behaviour:** Admin sessions expire after `platform_settings.session_idle_timeout_minutes` (default 30) of inactivity, with a hard 12-hour absolute cap regardless of activity. A warning appears 2 minutes before idle expiry with an extend action.

**AC-1** GIVEN no request for `idle_timeout + 1` minutes WHEN a request is made THEN it is rejected and re-authentication is required.
**AC-2** GIVEN continuous activity for 12 hours WHEN the next request is made THEN re-authentication is required regardless.

#### FR-AUTH-012 — Sign-in event logging
**Priority:** Must · **Source:** Screen A7 · **Arch:** §16.2

**Behaviour:** Every authentication attempt — success and failure, marketplace and admin — writes an audit entry capturing actor, IP, coarse geolocation (city/country from IP), user agent, and method. Admin entries render as e.g. "Signed in with SSO + 2FA from Chennai, IN".

> **Demo scope:** marketplace sign-ins only, since no admin realm exists. Entries are written but have no UI to read them (`FR-AUDIT-005` deferred); they are asserted by test and readable by query.

**AC-1** GIVEN a successful vendor or buyer sign-in THEN an `auth.signin` audit entry exists containing method, IP, city and country.
**AC-2** GIVEN a failed sign-in THEN an `auth.signin_failed` entry exists and contains no password material.
**AC-3** *(on restoration)* GIVEN a successful admin sign-in THEN the entry additionally records the second factor used.

#### FR-AUTH-013 — Team invitations
**Priority:** Must · **Source:** PRD §7.2, §7.8, §9.6 · **Screens:** V3, V10, A6

**Behaviour:** Invitations carry a single-use hashed token expiring in 72 hours. An invited user appears in the team list with status `invited` and a Resend action in place of Edit. Resending rotates the token and invalidates the previous one. An invitee whose email already belongs to another company is rejected (EC-010).

> **Demo behaviour (`FR-SCOPE-018`, restored at U-17):** vendor and buyer team invites (V3, V10) are **built**, but with no email channel the invite link cannot be delivered. On creating an invite the UI reveals the single-use link inline with a **Copy link** action and the copy "No email is sent in the demo — share this link directly." Token generation, hashing, 72-hour expiry, rotation-on-resend and single use are all real; only delivery changes. Staff invites (A6, `FR-ADM-006`) are deferred with the console.

**AC-D1** GIVEN an invite is created in the demo THEN the link is displayed once with a copy action and no email row or job is produced.
**AC-D2** GIVEN the displayed link THEN it is subject to every rule below — single use, 72-hour expiry, and invalidation on resend.
**AC-1** GIVEN an invitation is resent WHEN the original link is opened THEN it is rejected as superseded.
**AC-2** GIVEN an invitation older than 72h WHEN opened THEN it is rejected with an offer to request a new one.
**AC-3** GIVEN an invitee accepts THEN their `users.status` becomes `active` and they inherit exactly the role specified in the invitation.
**AC-4** GIVEN an email already attached to another company WHEN invited THEN `USER_ALREADY_IN_COMPANY` is returned and no invitation is sent.

#### FR-AUTH-014 — Ownership transfer
**Priority:** Should · **Source:** Derived from FR-AUTH-040 · **Edge:** EC-009

**Behaviour:** The sole `owner` cannot be removed or demoted. Ownership transfer is a two-step flow: the current owner nominates a member, the nominee accepts, and only then do the roles swap atomically.

**AC-1** GIVEN one owner exists WHEN a request removes or demotes them THEN `LAST_OWNER` is returned.
**AC-2** GIVEN a nomination is pending and unaccepted THEN both users retain their original roles.
**AC-3** GIVEN the nominee accepts THEN in one transaction the nominee becomes `owner` and the previous owner becomes `admin`.

---


### 5.2 V1 / V1b / B1 / MV1 — authentication

| Screen | Field | Type | Required | Constraints | Error copy |
|---|---|---|---|---|---|
| V1 | I am a | toggle | ✓ | `vendor` \| `buyer` | "Select whether you're a vendor or a buyer" |
| V1 | Email or phone number | text | ✓ | email or phone format | "Enter a valid email address or phone number" |
| V1b | Full name | text | ✓ | 2–100 chars | "Enter your full name" |
| V1b | Work email or phone | text | ✓ | email or phone; uniqueness checked post-verification (`FR-AUTH-005`) | "Enter a valid email address or phone number" |
| V1b | Password | password | ✓ | password format | per §5.1 |
| B1 | Company name | text | ✓ | 2–200 chars | "Enter your company name" |
| B1 | Work email | text | ✓ | email format; free-provider domains permitted | "Enter a valid email address" |
| B1 | Password | password | ✓ | password format | per §5.1 |
| B1 | What are you sourcing? | multi-chip | ✓ | ≥1 from §2.1 | "Select at least one category" |
| A0 | Work email | text | ✓ | email; must match a `staff_users` row | "Check your email and password" *(generic — no account enumeration)* |
| A0 | Password | password | ✓ | non-empty | "Check your email and password" |
| A0b | Verification code | 6× digit | ✓ | exactly 6 digits, numeric | "Enter the 6-digit code" / "That code isn't valid" |


