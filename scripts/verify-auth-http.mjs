// T-0.5 DoD, part 2: hits the real running Auth.js endpoints so this
// exercises the actual wired authorize()/session() callbacks — not a
// re-implementation. Requires `pnpm dev` running on :3000 and the local
// Supabase stack up. Run via `pnpm auth:verify:http`.
//
// Google's DoD claim ("sign-up/sign-in work for both providers") is NOT
// covered here — there is no live Google OAuth client (P-4, user-
// blocked) and no browser tool this session to drive a real consent
// screen. The provider is wired per the Auth.js v5 API and will work
// once P-4 unblocks; that is a documented gap, not a false pass.

import postgres from "postgres";
import { hashPassword } from "../src/auth/password.ts";

const BASE = "http://localhost:3000";
const sql = postgres("postgresql://postgres:postgres@127.0.0.1:54322/postgres");

let failed = false;
function check(label, condition) {
  console.log(`${condition ? "✓" : "✗"} ${label}`);
  if (!condition) failed = true;
}

function mergeCookies(jar, setCookieHeaders) {
  for (const raw of setCookieHeaders) {
    const pair = raw.split(";")[0];
    const eq = pair.indexOf("=");
    jar.set(pair.slice(0, eq), pair.slice(eq + 1));
  }
}
function cookieHeader(jar) {
  return [...jar.entries()].map(([k, v]) => `${k}=${v}`).join("; ");
}

async function getCsrf(jar) {
  const res = await fetch(`${BASE}/api/auth/csrf`);
  mergeCookies(jar, res.headers.getSetCookie());
  const { csrfToken } = await res.json();
  return csrfToken;
}

async function attemptCredentialsSignIn({ email, password, intendedRole }) {
  const jar = new Map();
  const csrfToken = await getCsrf(jar);
  const res = await fetch(`${BASE}/api/auth/callback/credentials?json=true`, {
    method: "POST",
    redirect: "manual",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
      Cookie: cookieHeader(jar),
    },
    body: new URLSearchParams({ email, password, intendedRole, csrfToken }),
  });
  mergeCookies(jar, res.headers.getSetCookie());
  const sessionCookieName = [...jar.keys()].find((k) => k.includes("session-token"));
  return { jar, gotSessionCookie: Boolean(sessionCookieName), sessionCookieName, status: res.status };
}

async function getSession(jar) {
  const res = await fetch(`${BASE}/api/auth/session`, { headers: { Cookie: cookieHeader(jar) } });
  return res.json();
}

try {
  await sql`DELETE FROM users WHERE email LIKE '%@t05-verify.test'`;
  await sql`DELETE FROM companies WHERE name LIKE 'T05 Verify %'`;

  const password = "correct horse battery staple 42";
  const passwordHash = await hashPassword(password);
  const [vendorUser] = await sql`
    INSERT INTO users (full_name, email, password_hash, status, email_verified_at)
    VALUES ('T05 Vendor User', 'vendor@t05-verify.test', ${passwordHash}, 'active', now())
    RETURNING id
  `;

  // 1. Correct credentials, matching role → session issued.
  const good = await attemptCredentialsSignIn({
    email: "vendor@t05-verify.test",
    password,
    intendedRole: "vendor",
  });
  check("correct credentials + matching role → session cookie issued", good.gotSessionCookie);

  // 2. Wrong password → rejected.
  const wrongPw = await attemptCredentialsSignIn({
    email: "vendor@t05-verify.test",
    password: "not the password",
    intendedRole: "vendor",
  });
  check("wrong password → no session cookie", !wrongPw.gotSessionCookie);

  // 3. Non-existent email → rejected, same shape as wrong password
  // (NFR-SEC-006 / FR-AUTH-005 AC-2).
  const noSuchUser = await attemptCredentialsSignIn({
    email: "nobody@t05-verify.test",
    password: "irrelevant",
    intendedRole: "vendor",
  });
  check("non-existent email → no session cookie", !noSuchUser.gotSessionCookie);
  check(
    "non-existent-email response status matches wrong-password response status (no enumeration signal)",
    noSuchUser.status === wrongPw.status,
  );

  // 4. Account-type collision: same user, wrong intended role.
  const [companyA] = await sql`
    INSERT INTO companies (account_type, name) VALUES ('vendor', 'T05 Verify Co') RETURNING id
  `;
  await sql`UPDATE users SET company_id = ${companyA.id}, role = 'owner' WHERE id = ${vendorUser.id}`;
  const collision = await attemptCredentialsSignIn({
    email: "vendor@t05-verify.test",
    password,
    intendedRole: "buyer",
  });
  check("vendor user signing in as buyer (role collision) → no session cookie", !collision.gotSessionCookie);

  // 5. session_version revocation — FR-AUTH-008 AC-1: takes effect at
  // the *next request*, without a new sign-in.
  const before = await getSession(good.jar);
  check("session is present before revocation", before?.user?.id === vendorUser.id);

  await sql`UPDATE users SET session_version = session_version + 1 WHERE id = ${vendorUser.id}`;

  const after = await getSession(good.jar);
  check("same cookie is rejected on the next request after session_version bumps", after === null || after?.user === undefined);
} finally {
  await sql`DELETE FROM users WHERE email LIKE '%@t05-verify.test'`;
  await sql`DELETE FROM companies WHERE name LIKE 'T05 Verify %'`;
  await sql.end();
}

if (failed) {
  console.error("\nT-0.5 HTTP verification failed.");
  process.exit(1);
}
console.log("\nAll T-0.5 HTTP checks pass (credentials provider only — see header note on Google).");
