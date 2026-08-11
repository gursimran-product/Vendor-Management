// T-0.14 DoD: "settings readable through a typed accessor; rules cover
// all 16 categories; a rule referencing an unknown doc type is rejected
// at seed time; changing a seeded value changes the rendered behaviour
// with no code edit." Run via `pnpm check:settings` (needs local
// Supabase running).

import postgres from "postgres";
import { eq } from "drizzle-orm";
import { db } from "../src/db/client.ts";
import { platformSettings } from "../src/db/schema/settings.ts";
import { getPlatformSettings, getCategoryConditionalDocuments } from "../src/db/settings.ts";

const ALL_16_CATEGORIES = [
  "full_package",
  "cmt_jobwork",
  "fabric_mill",
  "printing_dyeing",
  "trims_packaging",
  "design_odm",
  "exporter",
  "ladies_apparel",
  "menswear",
  "kidswear",
  "ethnicwear",
  "sportswear",
  "winterwear",
  "leather_goods",
  "home_textiles",
  "industrial_safety",
];

let failed = false;
function check(label, condition) {
  console.log(`${condition ? "✓" : "✗"} ${label}`);
  if (!condition) failed = true;
}

const admin = postgres("postgresql://postgres:postgres@127.0.0.1:54322/postgres");

try {
  // 1. Typed accessor reads the seeded singleton with the ERD's exact defaults.
  const settings = await getPlatformSettings();
  check("reviewTargetHours default is 8 (AC-D1)", settings.reviewTargetHours === 8);
  check("disputeResolutionTargetDays default is 5 (AC-D1)", settings.disputeResolutionTargetDays === 5);
  check("certExpiryReminderDays default is 60 (AC-D1)", settings.certExpiryReminderDays === 60);
  check("reuploadGracePeriodDays default is 14 (AC-D1)", settings.reuploadGracePeriodDays === 14);

  // 2. Only one row can ever exist — the CHECK constraint, not just app discipline.
  let secondRowRejected = false;
  try {
    await admin`INSERT INTO platform_settings (id) VALUES ('another-row')`;
  } catch (err) {
    secondRowRejected = /platform_settings_is_singleton/.test(String(err.message ?? err));
  }
  check("a second platform_settings row is rejected by the singleton CHECK constraint", secondRowRejected);

  // 3. Rules "cover all 16 categories" — the accessor resolves every one
  // without error, including the ones with zero conditional documents.
  let allSixteenResolved = true;
  for (const category of ALL_16_CATEGORIES) {
    try {
      await getCategoryConditionalDocuments([category]);
    } catch {
      allSixteenResolved = false;
    }
  }
  check("all 16 categories resolve through the accessor without error", allSixteenResolved);

  // 4. The three concrete cases FR-VER-001's own ACs and PRD's worked
  // examples specify.
  const designOdmDocs = await getCategoryConditionalDocuments(["design_odm"]);
  check(
    "design_odm excludes factory_license and iec_code (FR-VER-001 AC-1)",
    !designOdmDocs.includes("factory_license") && !designOdmDocs.includes("iec_code"),
  );

  const exporterDocs = await getCategoryConditionalDocuments(["exporter"]);
  check("exporter includes iec_code (FR-VER-001 AC-2)", exporterDocs.includes("iec_code"));

  const unionDocs = await getCategoryConditionalDocuments(["full_package", "exporter"]);
  const unionSet = new Set(unionDocs);
  check(
    "full_package + exporter unions with no duplicates (FR-VER-001 AC-3)",
    unionSet.has("coi_mca") &&
      unionSet.has("factory_license") &&
      unionSet.has("iec_code") &&
      unionDocs.length === unionSet.size,
  );

  // 5. A rule referencing an unknown document type is rejected at seed
  // time — enforced by the document_type enum itself, not app code.
  let unknownDocTypeRejected = false;
  try {
    await admin`INSERT INTO category_document_rules (category, document_type) VALUES ('design_odm', 'not_a_real_doc_type')`;
  } catch (err) {
    unknownDocTypeRejected = /invalid input value for enum/.test(String(err.message ?? err));
  }
  check("a rule with an unknown document type is rejected at insert time (AC-3)", unknownDocTypeRejected);

  // 6. AC-D2 shape: changing a seeded value changes read behaviour with
  // no code edit — the accessor re-reads the row, it doesn't cache a
  // hardcoded constant.
  await db.update(platformSettings).set({ certExpiryReminderDays: 30 }).where(eq(platformSettings.id, "singleton"));
  const afterChange = await getPlatformSettings();
  check(
    "changing the seeded cert-expiry-reminder value is reflected on the next read (AC-D2)",
    afterChange.certExpiryReminderDays === 30,
  );
  await db.update(platformSettings).set({ certExpiryReminderDays: 60 }).where(eq(platformSettings.id, "singleton"));

  // 7. app_user has no write grant — "seeded, not editable" in v3.0 is
  // enforced at the database layer, not just by absent UI.
  const appUserSql = postgres("postgresql://app_user:app_user_local_dev_password@127.0.0.1:54322/postgres");
  let appUserWriteDenied = false;
  try {
    await appUserSql`UPDATE platform_settings SET review_target_hours = 99 WHERE id = 'singleton'`;
  } catch (err) {
    appUserWriteDenied = /permission denied/i.test(String(err.message ?? err));
  } finally {
    await appUserSql.end();
  }
  check("app_user cannot write to platform_settings (grants, not just missing UI)", appUserWriteDenied);
} finally {
  await admin.end();
}

if (failed) {
  console.error("\nT-0.14 verification failed.");
  process.exit(1);
}
console.log("\nAll T-0.14 DoD checks pass.");
process.exit(0);
