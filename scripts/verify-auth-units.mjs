// T-0.5 DoD, part 1: the pure modules (password hashing, role-fork
// signing) verified directly, in isolation from Auth.js's HTTP surface.
// Run via `pnpm auth:verify:units`.
//
// Imports the TypeScript sources directly via Node's native TS support
// (Node 24, no --loader needed) so this exercises the real code, not a
// re-implementation of it.

import { hashPassword, verifyPassword, verifyAgainstDummyHash } from "../src/auth/password.ts";
import { signIntendedRole, verifyIntendedRole } from "../src/auth/role-fork.ts";

let failed = false;
function check(label, condition) {
  console.log(`${condition ? "✓" : "✗"} ${label}`);
  if (!condition) failed = true;
}

// --- password.ts ---
const hash1 = await hashPassword("correct horse battery staple");
check("hash is argon2id-formatted", hash1.startsWith("$argon2id$"));
check("verifyPassword accepts the correct password", await verifyPassword(hash1, "correct horse battery staple"));
check("verifyPassword rejects a wrong password", !(await verifyPassword(hash1, "wrong password")));

const t0 = performance.now();
await hashPassword("timing-sample");
const realMs = performance.now() - t0;
check(`hash takes roughly the ~250ms target band (got ${realMs.toFixed(0)}ms)`, realMs > 100 && realMs < 600);

const t1 = performance.now();
await verifyAgainstDummyHash("some-guessed-password");
const dummyMs = performance.now() - t1;
check(
  `dummy-hash verify (non-existent user path) costs comparable time (${dummyMs.toFixed(0)}ms) to a real verify (${realMs.toFixed(0)}ms)`,
  Math.abs(dummyMs - realMs) < realMs * 0.6,
);

// --- role-fork.ts ---
const vendorToken = signIntendedRole("vendor");
check("a freshly signed vendor token verifies as vendor", verifyIntendedRole(vendorToken) === "vendor");

const buyerToken = signIntendedRole("buyer");
check("a freshly signed buyer token verifies as buyer", verifyIntendedRole(buyerToken) === "buyer");

const [role, expiry] = vendorToken.split(".");
const tampered = `${role}.${expiry}.${"a".repeat(43)}`;
check(
  "a tampered signature is rejected (FR-AUTH-001 AC-3: restarts at role selection)",
  verifyIntendedRole(tampered) === null,
);

const tamperedRole = vendorToken.replace("vendor", "buyer!");
check("a tampered role value is rejected", verifyIntendedRole(tamperedRole) === null);

check("a missing token is rejected", verifyIntendedRole(undefined) === null);

if (failed) {
  console.error("\nT-0.5 unit verification failed.");
  process.exit(1);
}
console.log("\nAll T-0.5 pure-module checks pass.");
