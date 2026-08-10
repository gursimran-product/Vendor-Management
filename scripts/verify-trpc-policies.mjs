// T-0.7 DoD: "a policy-less procedure fails lint." Implemented as a
// runtime router-inspection check rather than an ESLint AST rule — this
// inspects the actual, fully-resolved router (including whatever T-2.5
// mounts under Demo Control), which an AST rule matching `.query(`/
// `.mutation(` call sites could miss depending on how a procedure is
// constructed. Wired into CI's lint step at T-0.16. Run via
// `pnpm check:trpc-policies`.

import { appRouter } from "../src/server/routers/index.ts";

const procedures = appRouter._def.procedures;
const names = Object.keys(procedures);

let failed = false;
if (names.length === 0) {
  console.error("✗ No procedures found on appRouter — nothing to check (is the router wired up?)");
  process.exit(1);
}

for (const name of names) {
  const meta = procedures[name]._def.meta;
  const hasPolicy = typeof meta?.policy === "string" && meta.policy.length > 0;
  console.log(`${hasPolicy ? "✓" : "✗"} ${name} — policy: ${meta?.policy ?? "(none)"}`);
  if (!hasPolicy) failed = true;
}

if (failed) {
  console.error(`\n${names.length} procedure(s) checked — at least one has no .meta({ policy }).`);
  process.exit(1);
}
console.log(`\nAll ${names.length} procedure(s) declare a policy.`);
