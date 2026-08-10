// T-0.8 DoD: "concurrent last-owner demotion test passes." Seeds a
// company with two owners, then fires two concurrent transactions each
// trying to demote a different one of the two to admin. Exactly one
// must succeed (leaving one owner) and the other must be refused with
// LAST_OWNER (it would leave zero) — proving the `SELECT ... FOR UPDATE`
// lock actually serializes the race rather than both reads happening
// before either write. Run via `pnpm check:last-owner` (needs local
// Supabase running).

import { eq } from "drizzle-orm";
import { db } from "../src/db/client.ts";
import { companies } from "../src/db/schema/companies.ts";
import { users } from "../src/db/schema/users.ts";
import { assertNotLastOwner } from "../src/auth/policy.ts";

let failed = false;
function check(label, condition) {
  console.log(`${condition ? "✓" : "✗"} ${label}`);
  if (!condition) failed = true;
}

async function demote(tx, companyId, userId) {
  await assertNotLastOwner(tx, companyId, userId);
  await tx.update(users).set({ role: "admin" }).where(eq(users.id, userId));
}

try {
  await db.delete(users).where(eq(users.email, "owner-a@t08-verify.test"));
  await db.delete(users).where(eq(users.email, "owner-b@t08-verify.test"));
  await db.delete(companies).where(eq(companies.name, "T08 Verify Co"));

  const [company] = await db
    .insert(companies)
    .values({ accountType: "vendor", name: "T08 Verify Co" })
    .returning();
  const [ownerA] = await db
    .insert(users)
    .values({ companyId: company.id, fullName: "Owner A", email: "owner-a@t08-verify.test", role: "owner", status: "active" })
    .returning();
  const [ownerB] = await db
    .insert(users)
    .values({ companyId: company.id, fullName: "Owner B", email: "owner-b@t08-verify.test", role: "owner", status: "active" })
    .returning();

  const results = await Promise.allSettled([
    db.transaction((tx) => demote(tx, company.id, ownerA.id)),
    db.transaction((tx) => demote(tx, company.id, ownerB.id)),
  ]);

  const succeeded = results.filter((r) => r.status === "fulfilled").length;
  const lastOwnerRejections = results.filter(
    (r) => r.status === "rejected" && r.reason?.cause?.code === "LAST_OWNER",
  ).length;

  check("exactly one concurrent demotion succeeds", succeeded === 1);
  check("exactly one is rejected as the last owner", lastOwnerRejections === 1);

  const finalOwners = await db.select().from(users).where(eq(users.companyId, company.id));
  const stillOwners = finalOwners.filter((u) => u.role === "owner");
  check("exactly one owner remains afterward (never zero)", stillOwners.length === 1);

  // Now with exactly one owner left, demoting THEM must also be refused.
  const soleOwner = stillOwners[0];
  let soleOwnerBlocked = false;
  try {
    await db.transaction((tx) => demote(tx, company.id, soleOwner.id));
  } catch (err) {
    soleOwnerBlocked = err?.cause?.code === "LAST_OWNER";
  }
  check("demoting the sole remaining owner is refused (FR-AUTH-014 AC-1)", soleOwnerBlocked);
} finally {
  await db.delete(users).where(eq(users.email, "owner-a@t08-verify.test"));
  await db.delete(users).where(eq(users.email, "owner-b@t08-verify.test"));
  await db.delete(companies).where(eq(companies.name, "T08 Verify Co"));
}

if (failed) {
  console.error("\nT-0.8 last-owner verification failed.");
  process.exit(1);
}
console.log("\nAll T-0.8 last-owner checks pass.");
process.exit(0);
