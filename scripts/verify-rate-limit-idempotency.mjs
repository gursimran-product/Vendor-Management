// T-0.13 DoD: "every limit in ERD §6.3 enforced and tested; duplicate
// idempotency key returns the original result without a second effect."
// Scoped to the limits/idempotent-flags that actually exist on a real
// procedure today (uploads.intentDocument/intentPortfolio, 20/h/company
// per §6.3's `uploads.intent` row) — every future task that adds a
// router procedure from §6.3 declares its own `.meta({ rateLimit })` /
// `.meta({ idempotent })` using this same tested mechanism (see
// src/server/policy-types.ts). Needs `pnpm dev` running on :3000 for
// the live Retry-After header check; everything else needs only local
// Supabase. Run via `pnpm check:rate-limit`.

import { eq } from "drizzle-orm";
import { db } from "../src/db/client.ts";
import { companies } from "../src/db/schema/companies.ts";
import { users } from "../src/db/schema/users.ts";
import { idempotencyKeys } from "../src/db/schema/idempotency.ts";
import { hashPassword } from "../src/auth/password.ts";
import { createCallerFactory } from "../src/server/trpc.ts";
import { appRouter } from "../src/server/routers/index.ts";
import { checkIdempotency, recordIdempotency, idempotencyMiddleware } from "../src/server/middleware/idempotency.ts";

const BASE = "http://localhost:3000";
const EMAIL_PREFIX = "t013-verify";

let failed = false;
function check(label, condition) {
  console.log(`${condition ? "✓" : "✗"} ${label}`);
  if (!condition) failed = true;
}

// Built on appRouter (not uploadsRouter directly) so tRPC's internal
// `path` matches what a real HTTP request resolves to ("uploads.
// intentDocument", not just "intentDocument") — the rate-limit key is
// keyed by that path, so a caller built on the sub-router alone would
// silently write to a different counter than real traffic uses.
const createCaller = createCallerFactory(appRouter);
function ctxFor(user, company) {
  return { userId: user.id, companyId: company.id, role: user.role, accountType: company.accountType, email: user.email };
}

async function cleanup() {
  for (const name of ["T013 Verify Vendor A", "T013 Verify Vendor B"]) {
    await db.delete(companies).where(eq(companies.name, name));
  }
  for (const email of [`${EMAIL_PREFIX}-a@test`, `${EMAIL_PREFIX}-b@test`]) {
    await db.delete(users).where(eq(users.email, email));
  }
}

try {
  await cleanup();

  const [companyA] = await db.insert(companies).values({ accountType: "vendor", name: "T013 Verify Vendor A" }).returning();
  const [userA] = await db
    .insert(users)
    .values({ companyId: companyA.id, fullName: "Verify A", email: `${EMAIL_PREFIX}-a@test`, role: "owner", status: "active" })
    .returning();
  const [companyB] = await db.insert(companies).values({ accountType: "vendor", name: "T013 Verify Vendor B" }).returning();
  const [userB] = await db
    .insert(users)
    .values({ companyId: companyB.id, fullName: "Verify B", email: `${EMAIL_PREFIX}-b@test`, role: "owner", status: "active" })
    .returning();

  // ── Rate limiting: 20/h/company on uploads.intentDocument ─────────
  const callerA = createCaller(ctxFor(userA, companyA));
  const callerB = createCaller(ctxFor(userB, companyB));

  let allowedCount = 0;
  let rateLimitedError = null;
  for (let i = 0; i < 21; i++) {
    try {
      await callerA.uploads.intentDocument({ fileName: `f${i}.pdf`, mimeType: "application/pdf", byteSize: 100 });
      allowedCount++;
    } catch (err) {
      rateLimitedError = err;
      break;
    }
  }
  check("the 21st call within the window is rejected (limit is 20)", allowedCount === 20 && rateLimitedError !== null);
  check("rejection is RATE_LIMITED", rateLimitedError?.cause?.code === "RATE_LIMITED");
  check(
    "RATE_LIMITED carries a positive retryAfterSeconds",
    typeof rateLimitedError?.cause?.meta?.retryAfterSeconds === "number" && rateLimitedError.cause.meta.retryAfterSeconds > 0,
  );

  const stillAllowedForB = await callerB.uploads.intentDocument({ fileName: "other.pdf", mimeType: "application/pdf", byteSize: 100 });
  check("a different company's counter is independent (not blocked by company A's limit)", !!stillAllowedForB.uploadId);

  // ── Live HTTP round trip: the real Retry-After header ─────────────
  const passwordHash = await hashPassword("correct horse battery staple 42");
  await db.update(users).set({ passwordHash, emailVerifiedAt: new Date() }).where(eq(users.id, userA.id));

  const jar = new Map();
  function mergeCookies(headers) {
    for (const raw of headers) {
      const pair = raw.split(";")[0];
      const i = pair.indexOf("=");
      jar.set(pair.slice(0, i), pair.slice(i + 1));
    }
  }
  function cookieHeader() {
    return [...jar.entries()].map(([k, v]) => `${k}=${v}`).join("; ");
  }

  let httpChecked = false;
  try {
    const csrfRes = await fetch(`${BASE}/api/auth/csrf`, { signal: AbortSignal.timeout(5000) });
    mergeCookies(csrfRes.headers.getSetCookie());
    const { csrfToken } = await csrfRes.json();

    const signInRes = await fetch(`${BASE}/api/auth/callback/credentials?json=true`, {
      method: "POST",
      redirect: "manual",
      headers: { "Content-Type": "application/x-www-form-urlencoded", Cookie: cookieHeader() },
      body: new URLSearchParams({
        email: `${EMAIL_PREFIX}-a@test`,
        password: "correct horse battery staple 42",
        intendedRole: "vendor",
        csrfToken,
      }),
    });
    mergeCookies(signInRes.headers.getSetCookie());

    // Company A is already at its limit from the caller-based loop
    // above — the very next call over real HTTP should 429.
    const res = await fetch(`${BASE}/api/trpc/uploads.intentDocument`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: cookieHeader() },
      body: JSON.stringify({ json: { fileName: "http.pdf", mimeType: "application/pdf", byteSize: 100 } }),
      signal: AbortSignal.timeout(5000),
    });
    check("real HTTP call past the limit returns 429", res.status === 429);
    check("real HTTP 429 response carries a Retry-After header", /^\d+$/.test(res.headers.get("retry-after") ?? ""));
    httpChecked = true;
  } catch (err) {
    console.log(`  (skipped live HTTP check — is \`pnpm dev\` running on :3000? ${err?.message ?? err})`);
  }
  if (!httpChecked) check("live HTTP Retry-After check ran", false);

  // ── Idempotency ─────────────────────────────────────────────────
  const path = "t013.verifyProcedure";
  const key = "idem-key-1";

  const firstCheck = await checkIdempotency(userA.id, path, key);
  check("first check for a fresh key is a miss", firstCheck.hit === false);

  const fakeResult = { orderId: "abc-123", createdAt: "2026-08-11T00:00:00.000Z" };
  await firstCheck.save(fakeResult);

  const secondCheck = await checkIdempotency(userA.id, path, key);
  check("replaying the same key is a hit", secondCheck.hit === true);
  check(
    "the hit returns the exact original result, not a recomputed one",
    JSON.stringify(secondCheck.cachedResult) === JSON.stringify(fakeResult),
  );

  const differentKeyCheck = await checkIdempotency(userA.id, path, "a-different-key");
  check("a different key for the same user+procedure is a miss", differentKeyCheck.hit === false);

  const differentUserCheck = await checkIdempotency(userB.id, path, key);
  check("the same key under a different user is a miss (keyed by user, procedure, key)", differentUserCheck.hit === false);

  // Concurrent double-save of the same key must not violate the unique
  // constraint or throw — onConflictDoNothing keeps "first write wins".
  await recordIdempotency(userA.id, path, "concurrent-key", { a: 1 });
  let secondSaveThrew = false;
  try {
    await recordIdempotency(userA.id, path, "concurrent-key", { a: 2 });
  } catch {
    secondSaveThrew = true;
  }
  check("a duplicate save for the same key does not throw (first write wins)", !secondSaveThrew);
  const [concurrentRow] = await db
    .select({ result: idempotencyKeys.result })
    .from(idempotencyKeys)
    .where(eq(idempotencyKeys.idempotencyKey, "concurrent-key"));
  check("the first save's result is the one that sticks", concurrentRow?.result?.a === 1);

  // 24h TTL: a manually-expired row is treated as a miss, not a hit.
  await db
    .update(idempotencyKeys)
    .set({ expiresAt: new Date(Date.now() - 1000) })
    .where(eq(idempotencyKeys.idempotencyKey, key));
  const expiredCheck = await checkIdempotency(userA.id, path, key);
  check("an expired idempotency row is treated as a miss", expiredCheck.hit === false);

  // ── The real wired middleware, not a re-implementation ────────────
  const [rawIdempotencyMiddleware] = idempotencyMiddleware._middlewares;
  let sawIdempotencyOnCtx = null;
  await rawIdempotencyMiddleware({
    ctx: { userId: userA.id },
    meta: { idempotent: true },
    path: "t013.wiredCheck",
    getRawInput: async () => ({ idempotencyKey: "wired-check-key" }),
    next: (opts) => {
      sawIdempotencyOnCtx = opts?.ctx?.idempotency ?? null;
      return "NEXT_CALLED";
    },
  });
  check(
    "the real idempotencyMiddleware populates ctx.idempotency for a meta.idempotent procedure",
    sawIdempotencyOnCtx !== null && sawIdempotencyOnCtx.hit === false,
  );

  let nextCalledWithoutMeta = false;
  await rawIdempotencyMiddleware({
    ctx: { userId: userA.id },
    meta: { idempotent: false },
    path: "t013.noop",
    getRawInput: async () => ({ idempotencyKey: "should-be-ignored" }),
    next: () => {
      nextCalledWithoutMeta = true;
      return "NEXT_CALLED";
    },
  });
  check("the middleware is a no-op for a procedure without meta.idempotent", nextCalledWithoutMeta);
} finally {
  await cleanup();
}

if (failed) {
  console.error("\nT-0.13 verification failed.");
  process.exit(1);
}
console.log("\nAll T-0.13 DoD checks pass.");
process.exit(0);
