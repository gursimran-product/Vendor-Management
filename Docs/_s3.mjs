import fs from 'node:fs';
const edit = (p, subs) => {
  let s = fs.readFileSync(p, 'utf8'); let n = 0; const miss = [];
  for (const [a, b] of subs) { if (s.includes(a)) { s = s.split(a).join(b); n++; } else miss.push(a.slice(0, 65).replace(/\n/g, '\\n')); }
  fs.writeFileSync(p, s);
  console.log(`${p}: applied ${n}/${subs.length}`); miss.forEach(m => console.log('   MISS:', m));
};

edit('ERD.md', [
["**Status:** v2.0 — **demo build**", "**Status:** v3.0 — **demo build, vendor + buyer scope**"],

// --- Authoritative v3.0 scope section, appended to §1.7 ---
["**Hard constraint:** the demo processes **synthetic data only**. Every deferral above is justified by that and by nothing else. `NFR-COMP-005` makes it testable.",
`**Hard constraint:** the demo processes **synthetic data only**. Every deferral above is justified by that and by nothing else. \`NFR-COMP-005\` makes it testable.

### 1.8 v3.0 scope reduction — vendor + buyer only

**Decision (2026-08-10):** the demo builds the **vendor and buyer flows in full**. The admin console and the notification system are not built.

**39 screens** (was 46 + 4 unmocked): 35 of the 46 mockups, plus 3 unmocked vendor/buyer screens, plus **Demo Control**.

#### Deferred in v3.0 — requirement status

Requirements below keep their IDs and their specifications. They are **deferred, not withdrawn** — restored at U-16 (admin console) or U-17 (notifications) per ARCHITECTURE.md §30.

| Requirements | Area | Restored by |
|---|---|---|
| \`FR-ADM-001\`…\`FR-ADM-007\` | Admin console — separate origin, nav, dashboard, attention feed, team activity, team & roles, desktop guard | U-16 |
| \`FR-AUTH-009\`…\`FR-AUTH-012\` | Admin sign-in, TOTP 2FA, idle timeout, sign-in logging | U-16 |
| \`FR-AUTH-042\`, \`FR-AUTH-043\` | Staff permission matrix, staff self-protection | U-16 |
| \`FR-VER-011\`, \`FR-VER-012\` | Verification queue, case assignment | U-16 |
| \`FR-DSP-007\`, \`FR-DSP-008\`, \`FR-DSP-014\` | Admin dispute queue, mediation detail, mediator release | U-16 |
| \`FR-AUDIT-003\`, \`FR-AUDIT-004\`, \`FR-AUDIT-005\`, \`FR-AUDIT-006\` | Hash chain, WORM/export, audit UI, export | U-16 |
| \`FR-RPT-001\`…\`FR-RPT-006\` | All reporting | U-16 |
| \`FR-SET-003\`…\`FR-SET-007\` | Platform settings UI, data-deletion workflow — **values become seeded configuration** | U-16 |
| \`FR-NOTIF-001\`…\`FR-NOTIF-008\` | Entire notification system — email, in-app centre, batching, dedupe, preferences enforcement | U-17 |
| \`FR-AUTH-006\` | Email verification — **cannot function without an email channel; sign-up marks the address verified immediately** and the submission gate always passes | U-17 |
| \`NFR-SEC-008\` | Admin invite-only + 2FA posture | U-16 |
| \`FR-SCOPE-011\` | Email sink + viewer (v2.0 mechanism, now unnecessary) | U-17 |

#### Re-homed to Demo Control — behaviour preserved

These requirements are **built**, but the actor is a demo operator on \`/demo-control\` rather than a staff member in A3/A5. **Their invariants are unchanged.**

| Requirement | Preserved behaviour |
|---|---|
| \`FR-VER-013\` | Per-document Verify / Reject / Request re-submission, **reason required and shown verbatim to the vendor** |
| \`FR-VER-014\` | **Approve vendor is disabled until every required check is \`verified\` or \`skipped\`** — the no-auto-approve invariant, enforced identically |
| \`FR-VER-015\` | Reject vendor with a reason; resubmission path |
| \`FR-DSP-010\` | Dispute decision requires an outcome **and** non-empty reasoning; reasoning published to both parties; trust score recomputed |

**Audit attribution:** every Demo Control action writes an audit entry with actor \`demo-control\` — never \`system\`, so a simulated human decision is never mistaken for an automatic one.

#### Still built in full

Vendor flow (\`FR-ONB-*\`, \`FR-DOC-*\`, \`FR-VPROF-*\`, \`FR-SET-001/002\`) · Buyer flow (\`FR-DISC-*\`, \`FR-REL-*\`, \`FR-VPROF-010\`) · Messaging both directions (\`FR-MSG-001\`…\`FR-MSG-009\`) · Disputes both sides (\`FR-DSP-001\`…\`FR-DSP-006\`, \`009\`, \`011\`, \`012\`, \`013\`) · Trust score (\`FR-TRUST-*\`) · Verification engine (\`FR-VER-001\`…\`FR-VER-010\`, \`016\`, \`017\`) · **The complete privacy boundary** (\`NFR-PRIV-001\`…\`006\`).

> **The three invariants survive this cut intact:** the buyer-privacy boundary, the no-auto-approve rule, and synthetic-data-only. A demo that broke any of them would misrepresent the product.`],

// --- FR-VER-014: re-home ---
["#### FR-VER-014 — Case-level decision: Verify vendor\n**Priority:** Must · **Source:** PRD §9.4 · **Screens:** A3 · **Arch:** §9.5",
 "#### FR-VER-014 — Case-level decision: Verify vendor\n**Priority:** Must · **Source:** PRD §9.4 · **Screens:** ~~A3~~ → **Demo Control** (§1.8) · **Arch:** §17.0\n\n> **v3.0:** performed from `/demo-control`. **Every AC below applies unchanged** — this is the no-auto-approve invariant and it is not relaxed for the demo."],

// --- FR-VER-013 re-home ---
["#### FR-VER-013 — Per-document review actions\n**Priority:** Must · **Source:** PRD §9.4 · **Screens:** A3",
 "#### FR-VER-013 — Per-document review actions\n**Priority:** Must · **Source:** PRD §9.4 · **Screens:** ~~A3~~ → **Demo Control** (§1.8)\n\n> **v3.0:** the Verify / Reject / Request re-submission controls and the mandatory reason field live on `/demo-control`. The reason is still surfaced verbatim to the vendor on V5 and V8 — that loop is the demo's most important moment."],

// --- FR-VER-015 ---
["#### FR-VER-015 — Case-level decision: Reject vendor\n**Priority:** Must · **Source:** PRD §9.4 · **Screens:** A3",
 "#### FR-VER-015 — Case-level decision: Reject vendor\n**Priority:** Must · **Source:** PRD §9.4 · **Screens:** ~~A3~~ → **Demo Control** (§1.8)"],

// --- FR-DSP-010 ---
["#### FR-DSP-010 — Issuing a decision\n**Priority:** Must · **Source:** PRD §9.5 · **Screens:** A5",
 "#### FR-DSP-010 — Issuing a decision\n**Priority:** Must · **Source:** PRD §9.5 · **Screens:** ~~A5~~ → **Demo Control** (§1.8)\n\n> **v3.0:** issued from `/demo-control`. Outcome + non-empty reasoning remain schema-validated, and the reasoning is still published to both parties."],

// --- FR-ADM-001 header ---
["#### FR-ADM-001 — Admin console is a separate origin\n**Priority:** Must · **Source:** PRD §9.2 · **Arch:** §3.1",
 "#### FR-ADM-001 — Admin console is a separate origin\n**Priority:** Must · **DEFERRED IN v3.0** (§1.8, restored by U-16) · **Source:** PRD §9.2 · **Arch:** §3.1\n\n> No admin console exists in the demo. `/demo-control` sits behind a shared-secret gate and is excluded from production builds by a build-time flag."],

// --- FR-NOTIF-001 header ---
["#### FR-NOTIF-001 — Notification matrix\n**Priority:** Must · **Source:** PRD §7.8, §9.9 · **Arch:** §15.1",
 "#### FR-NOTIF-001 — Notification matrix\n**Priority:** Must · **DEFERRED IN v3.0** (§1.8, restored by U-17) · **Source:** PRD §7.8, §9.9 · **Arch:** §15.1\n\n> **No notification is produced in the demo.** The `notifications` and `notification_preferences` tables exist so V10's toggles are real product surface and no migration is needed later, but nothing is sent. **Unread message badges (`FR-MSG-007`) are unaffected** — they are part of messaging, not notifications."],

// --- FR-AUTH-006 email verification ---
["#### FR-AUTH-006 — Email verification\n**Priority:** Must · **Source:** PRD §12 OQ-1 (gap filled) · **Arch:** §7.3 · **Screen:** *design needed — no mockup*",
 "#### FR-AUTH-006 — Email verification\n**Priority:** Must · **DEFERRED IN v3.0** (§1.8, restored by U-17) · **Source:** PRD §12 OQ-1 · **Arch:** §7.3\n\n> Without an email channel this cannot function. **In the demo, sign-up marks the address verified immediately.** The gate it protected (unverified vendors cannot submit for verification) stays in code and always passes, so restoring it is a one-line change plus the screen."],

// --- Release gates: adjust ---
["| **Audit integrity** | Hash chain verifies end to end; WORM export delete-attempt fails. |",
 "| **Audit integrity** | *v3.0:* append-only trigger blocks UPDATE and DELETE. Hash chain and export deferred to U-16. |"],
]);
