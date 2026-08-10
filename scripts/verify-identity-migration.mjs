// T-0.4 DoD verification: migration applies clean (already proven by
// `supabase db reset` succeeding); a raw SQL UPDATE of account_type
// raises; RLS blocks cross-tenant reads. Run via `pnpm db:verify`.
//
// Standalone script rather than a Vitest suite — no test runner exists
// yet in this repo (see IMPLEMENTATION_PLAN.md's CI task, T-0.16, which
// is where one gets introduced). Convert to a real integration test then
// if this logic needs to be re-run as part of CI.

import postgres from "postgres";

const SUPERUSER_URL = "postgresql://postgres:postgres@127.0.0.1:54322/postgres";
const APP_USER_URL = "postgresql://app_user:app_user_local_dev_password@127.0.0.1:54322/postgres";

let failed = false;
function check(label, condition) {
  console.log(`${condition ? "✓" : "✗"} ${label}`);
  if (!condition) failed = true;
}

const admin = postgres(SUPERUSER_URL);

try {
  // Fresh fixtures, cleaned up at the end regardless of outcome.
  await admin`DELETE FROM users WHERE email LIKE '%@t04-verify.test'`;
  await admin`DELETE FROM companies WHERE name LIKE 'T04 Verify %'`;

  const [companyA] = await admin`
    INSERT INTO companies (account_type, name) VALUES ('vendor', 'T04 Verify Co A') RETURNING id
  `;
  const [companyB] = await admin`
    INSERT INTO companies (account_type, name) VALUES ('buyer', 'T04 Verify Co B') RETURNING id
  `;
  await admin`
    INSERT INTO users (company_id, full_name, email, role)
    VALUES (${companyA.id}, 'User A', 'user-a@t04-verify.test', 'owner')
  `;
  await admin`
    INSERT INTO users (company_id, full_name, email, role)
    VALUES (${companyB.id}, 'User B', 'user-b@t04-verify.test', 'owner')
  `;

  // 1. account_type immutability trigger — fires regardless of role,
  // since triggers (unlike RLS) are not bypassed by superuser status.
  let triggerRaised = false;
  try {
    await admin`UPDATE companies SET account_type = 'buyer' WHERE id = ${companyA.id}`;
  } catch (err) {
    triggerRaised = /immutable/i.test(String(err.message ?? err));
  }
  check("account_type UPDATE raises via the immutability trigger", triggerRaised);

  // 2. RLS — connect as the non-superuser app_user role, since RLS is
  // bypassed for superusers/BYPASSRLS roles by design.
  const app = postgres(APP_USER_URL);

  const noSessionRows = await app`SELECT * FROM users WHERE email LIKE '%@t04-verify.test'`;
  check("no app.company_id set → zero rows returned", noSessionRows.length === 0);

  const scopedRows = await app.begin(async (tx) => {
    await tx`SELECT set_config('app.company_id', ${companyA.id}, true)`;
    return tx`SELECT * FROM users WHERE email LIKE '%@t04-verify.test'`;
  });
  check(
    "app.company_id = Company A → only Company A's user returned",
    scopedRows.length === 1 && scopedRows[0].email === "user-a@t04-verify.test",
  );

  const crossTenantUpdate = await app.begin(async (tx) => {
    await tx`SELECT set_config('app.company_id', ${companyA.id}, true)`;
    return tx`UPDATE users SET full_name = 'hacked' WHERE company_id = ${companyB.id}`;
  });
  check("Company A session cannot UPDATE Company B's rows", crossTenantUpdate.count === 0);

  await app.end();
} finally {
  await admin`DELETE FROM users WHERE email LIKE '%@t04-verify.test'`;
  await admin`DELETE FROM companies WHERE name LIKE 'T04 Verify %'`;
  await admin.end();
}

if (failed) {
  console.error("\nT-0.4 verification failed.");
  process.exit(1);
}
console.log("\nAll T-0.4 DoD checks pass.");
