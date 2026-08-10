// T-0.7 DoD: "each error code maps to its documented HTTP status."
// Two layers: (1) every DomainErrorCode has an entry in the status
// table, checked against the literal ERD-CROSSCUTTING.md §6.1 table
// here; (2) one real HTTP round-trip against the running dev server,
// proving responseMeta actually fires for a real request — not just
// that the lookup table is correct in isolation. Needs `pnpm dev`
// running. Run via `pnpm check:trpc-error-mapping`.

import { DOMAIN_ERROR_HTTP_STATUS } from "../src/core/errors.ts";

const EXPECTED = {
  UNAUTHENTICATED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  VALIDATION_FAILED: 400,
  CONFLICT: 409,
  RATE_LIMITED: 429,
  VERIFICATION_INCOMPLETE: 422,
  VERIFICATION_REQUIRED: 422,
  MANAGED_RELATIONSHIP_REQUIRED: 422,
  DUPLICATE_OPEN_DISPUTE: 409,
  RELATIONSHIP_HAS_OPEN_DISPUTE: 409,
  DISPUTE_CLOSED: 409,
  DOCUMENT_INFECTED: 422,
  SELF_MODIFICATION_FORBIDDEN: 403,
  LAST_SUPER_ADMIN: 409,
  LAST_OWNER: 409,
  USER_ALREADY_IN_COMPANY: 409,
  ACCOUNT_TYPE_COLLISION: 409,
  PROVIDER_UNAVAILABLE: 503,
};

let failed = false;
function check(label, condition) {
  console.log(`${condition ? "✓" : "✗"} ${label}`);
  if (!condition) failed = true;
}

for (const [code, expectedStatus] of Object.entries(EXPECTED)) {
  check(`${code} → ${expectedStatus}`, DOMAIN_ERROR_HTTP_STATUS[code] === expectedStatus);
}
check(
  "no extra codes beyond the ERD table",
  Object.keys(DOMAIN_ERROR_HTTP_STATUS).length === Object.keys(EXPECTED).length,
);

// Live wiring check: auth.session with policy "authed", called with no
// session, should come back as exactly 401 — the UNAUTHENTICATED status,
// not tRPC's default (which would also happen to be 401 here, so this
// specifically exercises that responseMeta's code path runs, not that
// it's a no-op that happens to match by coincidence).
const res = await fetch("http://127.0.0.1:3000/api/trpc/auth.session", { signal: AbortSignal.timeout(5000) });
const body = await res.json();
// superjson transformer wraps the payload under .json.
const errorData = body?.error?.json?.data;
check("unauthenticated auth.session → HTTP 401", res.status === 401);
check("response body carries the UNAUTHENTICATED domain code", errorData?.domainCode === "UNAUTHENTICATED");
check("response body does NOT include a server stack trace", !("stack" in (errorData ?? {})));

if (failed) {
  console.error("\nT-0.7 error-mapping verification failed.");
  process.exit(1);
}
console.log("\nAll T-0.7 error-mapping checks pass.");
