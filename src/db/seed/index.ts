import { eq } from "drizzle-orm";
import { db } from "../client";
import { platformSettings, categoryDocumentRules } from "../schema/settings";
import { companies, vendorProfiles, companyCategories, documents, uploads, users, portfolioItems, workHistory } from "../schema";
import { verificationCases, verificationChecks } from "../schema/verification";
import { bookmarks, managedRelationships } from "../schema/relationships";
import { threads, messages } from "../schema/messaging";
import { disputes } from "../schema/disputes";
import { hashPassword } from "@/auth/password";
import { requiredDocuments, type VendorCategory, type DocumentType } from "@/core/verification/requirements";
import { approveCase, rejectCase } from "@/server/demo-control";
import { storageAdmin } from "@/integrations/storage/client";

interface OperationalProfile {
  aboutText: string;
  foundedYear: number;
  employeeRangeLabel: string;
  monthlyCapacityQty: number;
  monthlyCapacityUnit: "pcs" | "yds" | "units" | "kg" | "sets";
  moqQty: number;
  moqUnit: "pcs" | "yds" | "units" | "kg" | "sets";
  leadTimeMinDays: number;
  leadTimeMaxDays: number;
}

// T-6.6, demo-light: a handful of fixtures spanning every verification
// outcome and the messaging/dispute loops, so the app is explorable the
// moment `pnpm seed` finishes rather than only after manually walking
// the whole flow once. Not the full §11 dataset (16-category coverage,
// every edge case) — three vendors, two buyers, one open dispute and
// one resolved one, which is what the demo script in Docs/CLAUDE.md §11
// actually walks.

const DEMO_PASSWORD = "Demo1234!";

async function makeUser(fullName: string, email: string) {
  const passwordHash = await hashPassword(DEMO_PASSWORD);
  const [user] = await db
    .insert(users)
    .values({ fullName, email, passwordHash, status: "active", emailVerifiedAt: new Date() })
    .returning();
  if (!user) throw new Error(`Failed to seed user ${email}`);
  return user;
}

async function makeVendor(opts: {
  name: string;
  city: string;
  state: string;
  categories: VendorCategory[];
  ownerEmail: string;
  ownerName: string;
  operational?: OperationalProfile;
}) {
  const owner = await makeUser(opts.ownerName, opts.ownerEmail);
  const [company] = await db.insert(companies).values({ accountType: "vendor", name: opts.name }).returning();
  if (!company) throw new Error(`Failed to seed vendor company ${opts.name}`);
  await db.insert(vendorProfiles).values({
    companyId: company.id,
    city: opts.city,
    state: opts.state,
    bankAccountHolder: opts.name,
    bankIfsc: "HDFC0001234",
    bankAccountNumber: "123456789012",
    ...opts.operational,
  });
  await db.insert(companyCategories).values(opts.categories.map((category) => ({ companyId: company.id, category })));
  await db.update(users).set({ companyId: company.id, role: "owner" }).where(eq(users.id, owner.id));
  return { company, owner };
}

async function makeBuyer(opts: { name: string; ownerEmail: string; ownerName: string }) {
  const owner = await makeUser(opts.ownerName, opts.ownerEmail);
  const [company] = await db.insert(companies).values({ accountType: "buyer", name: opts.name }).returning();
  if (!company) throw new Error(`Failed to seed buyer company ${opts.name}`);
  await db.update(users).set({ companyId: company.id, role: "owner" }).where(eq(users.id, owner.id));
  return { company, owner };
}

// A minimal but genuinely valid single-page PDF — small enough to
// inline, real enough that a browser's built-in PDF viewer opens it
// instead of showing a "can't display" error. Used only for seed
// fixtures; a real upload's bytes come from the vendor's own file.
const PLACEHOLDER_PDF = Buffer.from(
  "%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj\n" +
    "3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 300 150]/Resources<</Font<</F1 4 0 R>>>>/Contents 5 0 R>>endobj\n" +
    "4 0 obj<</Type/Font/Subtype/Type1/BaseFont/Helvetica>>endobj\n" +
    "5 0 obj<</Length 74>>stream\nBT /F1 14 Tf 20 100 Td (TrustBridge demo document — synthetic data only) Tj ET\nendstream endobj\n" +
    "trailer<</Root 1 0 R>>",
  "utf-8",
);

// A genuinely valid 1×1 PNG (well-known minimal-PNG byte sequence) —
// same "small but real" reasoning as PLACEHOLDER_PDF, so a browser's
// <img> actually renders it instead of showing a broken-image icon.
const PLACEHOLDER_PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=",
  "base64",
);

async function seedPortfolioPhoto(companyId: string, uploadedBy: string, label: string) {
  const storageKey = `${companyId}/seed-portfolio-${label.toLowerCase().replace(/\s+/g, "-")}.png`;
  const { error } = await storageAdmin.from("portfolio").upload(storageKey, PLACEHOLDER_PNG, { contentType: "image/png", upsert: true });
  if (error) throw new Error(`Failed to seed portfolio photo for ${companyId}: ${error.message}`);
  const [upload] = await db
    .insert(uploads)
    .values({
      companyId,
      bucket: "portfolio",
      storageKey,
      originalFilename: `${label}.png`,
      mimeType: "image/png",
      byteSize: PLACEHOLDER_PNG.byteLength,
      status: "completed",
      uploadedBy,
      intentExpiresAt: new Date(Date.now() + 5 * 60_000),
      completedAt: new Date(),
    })
    .returning();
  if (!upload) throw new Error("Failed to seed portfolio upload");
  await db.insert(portfolioItems).values({ companyId, kind: "photo", uploadId: upload.id, label });
}

async function seedCertDocument(companyId: string, uploadedBy: string, documentType: "sedex_smeta" | "iso_9001", expiresAt: Date) {
  const storageKey = `${companyId}/seed-${documentType}.pdf`;
  const { error } = await storageAdmin.from("documents").upload(storageKey, PLACEHOLDER_PDF, { contentType: "application/pdf", upsert: true });
  if (error) throw new Error(`Failed to seed cert document for ${companyId}: ${error.message}`);
  const [upload] = await db
    .insert(uploads)
    .values({
      companyId,
      bucket: "documents",
      storageKey,
      originalFilename: `${documentType}.pdf`,
      mimeType: "application/pdf",
      byteSize: PLACEHOLDER_PDF.byteLength,
      status: "completed",
      uploadedBy,
      intentExpiresAt: new Date(Date.now() + 5 * 60_000),
      completedAt: new Date(),
    })
    .returning();
  if (!upload) throw new Error("Failed to seed cert upload");
  await db.insert(documents).values({ companyId, documentType, uploadId: upload.id, status: "uploaded", expiresAt });
}

async function submitVendorForVerification(companyId: string, categories: VendorCategory[]) {
  const rules = await db.select().from(categoryDocumentRules);
  const required = requiredDocuments(categories, rules);

  for (const documentType of required) {
    const storageKey = `${companyId}/seed-${documentType}.pdf`;
    const { error: uploadErr } = await storageAdmin
      .from("documents")
      .upload(storageKey, PLACEHOLDER_PDF, { contentType: "application/pdf", upsert: true });
    if (uploadErr) throw new Error(`Failed to seed storage object for ${documentType}: ${uploadErr.message}`);

    const [upload] = await db
      .insert(uploads)
      .values({
        companyId,
        bucket: "documents",
        storageKey,
        originalFilename: `${documentType}.pdf`,
        mimeType: "application/pdf",
        byteSize: PLACEHOLDER_PDF.byteLength,
        status: "completed",
        uploadedBy: (await firstUserFor(companyId)).id,
        intentExpiresAt: new Date(Date.now() + 5 * 60_000),
        completedAt: new Date(),
      })
      .returning();
    if (!upload) throw new Error("Failed to seed upload");
    await db.insert(documents).values({ companyId, documentType, uploadId: upload.id, status: "uploaded" });
  }

  const [verificationCase] = await db.insert(verificationCases).values({ companyId, requiredCheckCount: required.length }).returning();
  if (!verificationCase) throw new Error("Failed to seed verification case");
  await db.insert(verificationChecks).values(required.map((documentType: DocumentType) => ({ caseId: verificationCase.id, documentType })));
  return verificationCase.id;
}

async function firstUserFor(companyId: string) {
  const [user] = await db.select().from(users).where(eq(users.companyId, companyId)).limit(1);
  if (!user) throw new Error(`No user found for company ${companyId}`);
  return user;
}

async function main() {
  const [settings] = await db.select().from(platformSettings);
  if (!settings) {
    throw new Error("platform_settings has no seeded row — has the T-0.14 migration been applied?");
  }

  // ── Vendors, spanning every verification outcome ──────────────────
  const { company: meridian, owner: meridianOwner } = await makeVendor({
    name: "Meridian Apparel",
    city: "Mumbai",
    state: "MH",
    categories: ["full_package", "exporter"],
    ownerEmail: "owner@meridianapparel.demo",
    ownerName: "Asha Rao",
    operational: {
      aboutText:
        "Meridian Apparel is a full-package knitwear manufacturer specializing in casualwear and activewear for mid-to-premium retail brands, with in-house printing and embroidery lines.",
      foundedYear: 2011,
      employeeRangeLabel: "120–250 employees",
      monthlyCapacityQty: 180000,
      monthlyCapacityUnit: "pcs",
      moqQty: 500,
      moqUnit: "pcs",
      leadTimeMinDays: 28,
      leadTimeMaxDays: 35,
    },
  });
  const meridianCaseId = await submitVendorForVerification(meridian.id, ["full_package", "exporter"]);
  await approveCase(meridianCaseId); // published — discoverable by buyers

  await seedCertDocument(meridian.id, meridianOwner.id, "sedex_smeta", new Date("2026-09-02"));
  await seedCertDocument(meridian.id, meridianOwner.id, "iso_9001", new Date("2027-01-30"));
  for (const label of ["Factory floor", "Finished garments", "Fabric swatches", "Packing line"]) {
    await seedPortfolioPhoto(meridian.id, meridianOwner.id, label);
  }
  await db.insert(portfolioItems).values([
    { companyId: meridian.id, kind: "link", label: "Website", url: "https://meridianapparel.example.com" },
    { companyId: meridian.id, kind: "link", label: "Instagram", url: "https://instagram.com/meridianapparel" },
  ]);
  await db.insert(workHistory).values([
    {
      companyId: meridian.id,
      clientName: "Northfield Retail Co.",
      description: "Delivered a 12,000-pc activewear capsule — cutting, sewing, printing and finishing in-house.",
      periodLabel: "Feb–Apr 2026",
      status: "completed",
    },
    {
      companyId: meridian.id,
      clientName: "Loomstate D2C",
      description: "Running production of a 40,000-pc knit basics programme, replenished monthly.",
      periodLabel: "Since Jun 2026",
      status: "in_progress",
    },
    {
      companyId: meridian.id,
      clientName: "Coastal Apparel Group",
      description: "Value-added embroidery and screen printing on 25,000 pcs of buyer-supplied garments.",
      periodLabel: "Sep–Dec 2025",
      status: "completed",
    },
  ]);

  const { company: sundaram } = await makeVendor({
    name: "Sundaram Fabric Mills",
    city: "Coimbatore",
    state: "TN",
    categories: ["fabric_mill"],
    ownerEmail: "owner@sundarammills.demo",
    ownerName: "Meena Krishnan",
    operational: {
      aboutText: "Sundaram Fabric Mills weaves and knits cotton and cotton-blend fabric for apparel manufacturers across South India.",
      foundedYear: 1998,
      employeeRangeLabel: "80–120 employees",
      monthlyCapacityQty: 90000,
      monthlyCapacityUnit: "yds",
      moqQty: 500,
      moqUnit: "yds",
      leadTimeMinDays: 10,
      leadTimeMaxDays: 15,
    },
  });
  const sundaramCaseId = await submitVendorForVerification(sundaram.id, ["fabric_mill"]);
  await approveCase(sundaramCaseId);

  const { company: coastal } = await makeVendor({
    name: "Coastal Textiles Ltd",
    city: "Ahmedabad",
    state: "GJ",
    categories: ["trims_packaging"],
    ownerEmail: "owner@coastaltextiles.demo",
    ownerName: "Farhan Sheikh",
    operational: {
      aboutText: "Coastal Textiles supplies trims, labels and packaging materials to apparel exporters across Gujarat.",
      foundedYear: 2005,
      employeeRangeLabel: "40–70 employees",
      monthlyCapacityQty: 500000,
      monthlyCapacityUnit: "units",
      moqQty: 1000,
      moqUnit: "units",
      leadTimeMinDays: 7,
      leadTimeMaxDays: 12,
    },
  });
  const coastalCaseId = await submitVendorForVerification(coastal.id, ["trims_packaging"]);
  await approveCase(coastalCaseId);

  const { company: sunrise } = await makeVendor({
    name: "Sunrise Textiles",
    city: "Ludhiana",
    state: "PB",
    categories: ["fabric_mill"],
    ownerEmail: "owner@sunrisetextiles.demo",
    ownerName: "Karan Mehta",
  });
  const sunriseCaseId = await submitVendorForVerification(sunrise.id, ["fabric_mill"]);
  await rejectCase(sunriseCaseId, "The GST certificate photo is blurry — please re-upload a clear scan."); // left open: the reject → re-upload loop, live

  const { company: everest } = await makeVendor({
    name: "Everest CMT",
    city: "Tiruppur",
    state: "TN",
    categories: ["cmt_jobwork"],
    ownerEmail: "owner@everestcmt.demo",
    ownerName: "Priya Nair",
  });
  await submitVendorForVerification(everest.id, ["cmt_jobwork"]); // left in_review: something for Demo Control to approve/reject live

  // ── Buyers, relationships, a message thread, two disputes ─────────
  const { company: bloom, owner: bloomOwner } = await makeBuyer({
    name: "Bloom Retail Co",
    ownerEmail: "owner@bloomretail.demo",
    ownerName: "Nina Desai",
  });
  await db.insert(bookmarks).values({ buyerCompanyId: bloom.id, vendorCompanyId: meridian.id });
  await db.insert(managedRelationships).values({ buyerCompanyId: bloom.id, vendorCompanyId: meridian.id });

  const [thread] = await db.insert(threads).values({ buyerCompanyId: bloom.id, vendorCompanyId: meridian.id }).returning();
  if (thread) {
    const meridianOwner = await firstUserFor(meridian.id);
    await db.insert(messages).values([
      { threadId: thread.id, senderCompanyId: bloom.id, senderUserId: bloomOwner.id, body: "Hi, can you do 2,000 units of the SS26 jacket by March?" },
      { threadId: thread.id, senderCompanyId: meridian.id, senderUserId: meridianOwner.id, body: "Yes — 4-week lead time from PO confirmation." },
    ]);
  }

  // Resolved dispute — buyer and vendor detail pages both have
  // something to show already decided.
  const [resolvedDispute] = await db
    .insert(disputes)
    .values({
      buyerCompanyId: bloom.id,
      vendorCompanyId: meridian.id,
      orderReference: "PO-1001",
      category: "quality",
      description: "40 of the 500 units in this shipment had mismatched stitching colour.",
      status: "resolved",
      response: "Confirmed a dye-lot mismatch on a sub-batch; replacements shipped for the 40 units at no charge.",
      outcome: "partial",
      reasoning: "Vendor's account matches the buyer's photos; a partial credit is fair given the prompt replacement offer.",
      decidedByActorType: "demo_control",
      respondedAt: new Date(),
      decidedAt: new Date(),
    })
    .returning();

  // A second buyer with a dispute left `ready_for_decision` — Demo
  // Control has a real decision to make live, side by side.
  const { company: trailhead } = await makeBuyer({
    name: "Trailhead Sourcing",
    ownerEmail: "owner@trailheadsourcing.demo",
    ownerName: "Ravi Kulkarni",
  });
  await db.insert(managedRelationships).values({ buyerCompanyId: trailhead.id, vendorCompanyId: meridian.id });
  await db.insert(disputes).values({
    buyerCompanyId: trailhead.id,
    vendorCompanyId: meridian.id,
    orderReference: "PO-2002",
    category: "delivery",
    description: "Shipment arrived 9 days after the confirmed lead time with no prior notice.",
    status: "ready_for_decision",
    response: "A port congestion delay affected this shipment; we notified the buyer's ops contact by phone on day 3.",
    respondedAt: new Date(),
  });

  console.log("Seed complete.");
  console.log(
    `  Vendors: Meridian Apparel, Sundaram Fabric Mills, Coastal Textiles Ltd (all approved+published), Sunrise Textiles (rejected, open), Everest CMT (in_review, open)`,
  );
  console.log(`  Buyers: Bloom Retail Co (managed+bookmarked+messaged+1 resolved dispute), Trailhead Sourcing (1 dispute ready_for_decision)`);
  console.log(`  All seed users share the password: ${DEMO_PASSWORD}`);
  console.log(`  Resolved dispute id: ${resolvedDispute?.id ?? "(not created)"}`);
}

main()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error(err);
    process.exit(1);
  });
