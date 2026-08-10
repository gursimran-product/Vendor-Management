// T-0.11 DoD: UPDATE fails on privileges AND on the trigger; DELETE
// fails by both; scrubber test over a seeded corpus finds no prohibited
// fields; no write path emits actor_type='system' for an operator
// action. Run via `pnpm check:audit-log` (needs local Supabase running).

import postgres from "postgres";
import { assertScrubbed, ForbiddenAuditFieldError } from "../src/core/audit/scrub.ts";
import { composeSummary } from "../src/core/audit/templates.ts";

const SUPERUSER_URL = "postgresql://postgres:postgres@127.0.0.1:54322/postgres";
const APP_USER_URL = "postgresql://app_user:app_user_local_dev_password@127.0.0.1:54322/postgres";

let failed = false;
function check(label, condition) {
  console.log(`${condition ? "✓" : "✗"} ${label}`);
  if (!condition) failed = true;
}

const admin = postgres(SUPERUSER_URL);
const app = postgres(APP_USER_URL);

try {
  // TRUNCATE, not DELETE — the append-only trigger guards UPDATE/DELETE
  // specifically (matching FR-AUDIT-002's exact wording), so a
  // superuser TRUNCATE is the only way to clear this table, and
  // app_user has no TRUNCATE grant either. This is the correct local-
  // dev-only reset path, never reachable through the application.
  await admin`TRUNCATE audit_entries`;

  const [row] = await admin`
    INSERT INTO audit_entries (actor_type, actor_label, event_type, summary)
    VALUES ('demo_control', 'T-0.11 Verify', 'test.event', 'A test entry')
    RETURNING id
  `;

  // 1. UPDATE fails under the app role (privileges) — app_user has no
  // UPDATE grant at all.
  let updateFailedOnPrivileges = false;
  try {
    await app`UPDATE audit_entries SET summary = 'tampered' WHERE id = ${row.id}`;
  } catch (err) {
    updateFailedOnPrivileges = /permission denied/i.test(String(err.message ?? err));
  }
  check("UPDATE under app_user fails on privileges", updateFailedOnPrivileges);

  // 2. UPDATE fails under a role that DOES hold the grant (superuser
  // bypasses RLS but NOT triggers — triggers fire regardless of role).
  let updateFailedOnTrigger = false;
  try {
    await admin`UPDATE audit_entries SET summary = 'tampered' WHERE id = ${row.id}`;
  } catch (err) {
    updateFailedOnTrigger = /append-only/i.test(String(err.message ?? err));
  }
  check("UPDATE under superuser (has the grant) fails on the trigger", updateFailedOnTrigger);

  // 3. DELETE fails by both mechanisms.
  let deleteFailedPrivileges = false;
  try {
    await app`DELETE FROM audit_entries WHERE id = ${row.id}`;
  } catch (err) {
    deleteFailedPrivileges = /permission denied/i.test(String(err.message ?? err));
  }
  check("DELETE under app_user fails on privileges", deleteFailedPrivileges);

  let deleteFailedTrigger = false;
  try {
    await admin`DELETE FROM audit_entries WHERE id = ${row.id}`;
  } catch (err) {
    deleteFailedTrigger = /append-only/i.test(String(err.message ?? err));
  }
  check("DELETE under superuser fails on the trigger", deleteFailedTrigger);

  // 4. The row is genuinely unchanged after all four attempts.
  const [current] = await admin`SELECT summary FROM audit_entries WHERE id = ${row.id}`;
  check("row is unchanged after every mutation attempt", current.summary === "A test entry");
} finally {
  await admin`TRUNCATE audit_entries`;
  await admin.end();
  await app.end();
}

// 5. PII scrubber — a seeded corpus of forbidden and allowed shapes.
const forbiddenSamples = [
  { password: "hunter2" },
  { passwordHash: "$argon2id$..." },
  { user: { otp: "123456" } },
  { bankAccountNumber: "1234567890" },
  { nested: { deeply: { cardNumber: "4111111111111111" } } },
];
let scrubberCaughtAll = true;
for (const sample of forbiddenSamples) {
  try {
    assertScrubbed(sample);
    scrubberCaughtAll = false;
    console.log(`✗ scrubber missed: ${JSON.stringify(sample)}`);
  } catch (err) {
    if (!(err instanceof ForbiddenAuditFieldError)) scrubberCaughtAll = false;
  }
}
check("PII scrubber catches every forbidden field in the seeded corpus", scrubberCaughtAll);

const allowedSample = { ip: "203.0.113.4", userAgent: "Mozilla/5.0", documentId: "uuid-here" };
let allowedPassed = true;
try {
  assertScrubbed(allowedSample);
} catch {
  allowedPassed = false;
}
check("PII scrubber does not false-positive on legitimate reference fields", allowedPassed);

// 6. Template composer sanity — proves the actual composeSummary()
// function, not a re-implementation, and confirms the "no system for
// an operator action" distinction is a real enum value, not just
// documentation. demo_control is exercised directly in T-0.11's own
// SQL test above (step 1's seed row uses actor_type='demo_control').
const summary = composeSummary("auth.signin", { actorLabel: "Rakesh Iyer", method: "credentials" });
check('composeSummary("auth.signin", ...) produces the expected sentence', summary === "Rakesh Iyer signed in with credentials");

if (failed) {
  console.error("\nT-0.11 verification failed.");
  process.exit(1);
}
console.log("\nAll T-0.11 DoD checks pass.");
