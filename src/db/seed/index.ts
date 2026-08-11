import { db } from "../client";
import { platformSettings } from "../schema/settings";

// T-0.16 "seed skeleton" — IMPLEMENTATION_PLAN.md's Files line names
// this exact path. Deliberately a skeleton, not real demo fixture data:
// there are no companies, vendors, verification cases, or disputes to
// seed yet (those are Phase 1+ work), and platform_settings/category_
// document_rules (T-0.14) are already seeded by their own migration —
// reference/config data, not demo fixtures, so this script doesn't
// duplicate that seeding. What this proves today: the script runs
// clean against a fresh `supabase db reset` and confirms the migration-
// seeded config landed. Phase 1+ tasks extend `main()` below with real
// fixtures (a handful of vendors/buyers spanning every verification
// outcome, per ARCHITECTURE.md's demo script) rather than replacing it.
async function main() {
  const [settings] = await db.select().from(platformSettings);
  if (!settings) {
    throw new Error("platform_settings has no seeded row — has the T-0.14 migration been applied?");
  }
  console.log(`Seed check: platform_settings present (review target ${settings.reviewTargetHours}h). No demo fixtures yet — Phase 1+ extends this script.`);
}

main()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error(err);
    process.exit(1);
  });
