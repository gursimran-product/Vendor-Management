// T-6.1, demo-light: a small slice of the full deferral-integrity sweep
// — the invariants that are cheap to assert mechanically and that this
// MVP-light build actually depends on holding. Not the full six-check
// suite from IMPLEMENTATION_PLAN.md §10 (no notifications table exists
// in this build to assert empty, no production-build-output inspection
// here) — the two checks below are the ones this session's Demo Control
// design leans on. Run via `pnpm check:deferral-integrity`.

import postgres from "postgres";

const sql = postgres("postgresql://postgres:postgres@127.0.0.1:54322/postgres");

let failed = false;
function check(label, condition, extra) {
  console.log(`${condition ? "✓" : "✗"} ${label}${extra ? " — " + extra : ""}`);
  if (!condition) failed = true;
}

// Docs/CLAUDE.md §3.2: an operator's decision on Demo Control must
// never read back as an automatic one ('system'). Every event type
// this build's Demo Control writes is listed explicitly, so a future
// event type added without updating this list fails loudly rather than
// silently passing.
const DEMO_CONTROL_EVENT_TYPES = ["verification.approved", "verification.rejected", "dispute.decided"];

const badRows = await sql`
  select event_type, actor_type, count(*) as n
  from audit_entries
  where event_type = any(${DEMO_CONTROL_EVENT_TYPES})
    and actor_type != 'demo_control'
  group by event_type, actor_type
`;
check("no Demo Control event carries actor_type != 'demo_control'", badRows.length === 0, JSON.stringify(badRows));

const systemRows = await sql`select count(*)::int as n from audit_entries where actor_type = 'system'`;
check("no audit entry anywhere carries actor_type = 'system' (this build never writes one)", systemRows[0].n === 0);

console.log(failed ? "\n✗ Deferral integrity check FAILED" : "\n✓ Deferral integrity check passed");
await sql.end();
process.exit(failed ? 1 : 0);
