// T-0.12 DoD: "buyer context cannot obtain a documents signed URL — at
// the signing layer and at the storage-policy layer, tested
// independently." Plus FR-DOC-001's intent/complete lifecycle (5-minute
// TTL, AC-3 ownership check) and NFR-SEC-007's Content-Disposition
// header. Run via `pnpm check:storage` (needs local Supabase running).

import { createClient } from "@supabase/supabase-js";
import { eq } from "drizzle-orm";
import { db } from "../src/db/client.ts";
import { companies } from "../src/db/schema/companies.ts";
import { users } from "../src/db/schema/users.ts";
import { uploads } from "../src/db/schema/uploads.ts";
import { auditEntries } from "../src/db/schema/audit.ts";
import { createCallerFactory } from "../src/server/trpc.ts";
import { uploadsRouter } from "../src/server/routers/uploads.ts";
import { signDownloadUrl, StorageSigningDeniedError } from "../src/integrations/storage/index.ts";
import { storageAdmin } from "../src/integrations/storage/client.ts";
import { clientEnv } from "../src/env.ts";

let failed = false;
function check(label, condition) {
  console.log(`${condition ? "✓" : "✗"} ${label}`);
  if (!condition) failed = true;
}

let seededObjectKey = null;

const createCaller = createCallerFactory(uploadsRouter);
function ctxFor(user, company) {
  return {
    userId: user.id,
    companyId: company.id,
    role: user.role,
    accountType: company.accountType,
    email: user.email,
  };
}

const EMAIL_PREFIX = "t012-verify";

async function cleanup() {
  // Companies first: users.company_id and uploads.company_id both
  // cascade-delete, which clears the uploads.uploaded_by → users FK
  // (no ON DELETE there) before it could otherwise block a user delete.
  for (const name of ["T012 Verify Vendor", "T012 Verify Vendor 2", "T012 Verify Buyer"]) {
    await db.delete(companies).where(eq(companies.name, name));
  }
  for (const email of [
    `${EMAIL_PREFIX}-vendor-owner@test`,
    `${EMAIL_PREFIX}-vendor2-owner@test`,
    `${EMAIL_PREFIX}-buyer-owner@test`,
  ]) {
    await db.delete(users).where(eq(users.email, email));
  }
}

try {
  await cleanup();

  const [vendorCo] = await db.insert(companies).values({ accountType: "vendor", name: "T012 Verify Vendor" }).returning();
  const [vendorUser] = await db
    .insert(users)
    .values({
      companyId: vendorCo.id,
      fullName: "Vendor Owner",
      email: `${EMAIL_PREFIX}-vendor-owner@test`,
      role: "owner",
      status: "active",
    })
    .returning();

  const [vendorCo2] = await db.insert(companies).values({ accountType: "vendor", name: "T012 Verify Vendor 2" }).returning();
  const [vendorUser2] = await db
    .insert(users)
    .values({
      companyId: vendorCo2.id,
      fullName: "Vendor 2 Owner",
      email: `${EMAIL_PREFIX}-vendor2-owner@test`,
      role: "owner",
      status: "active",
    })
    .returning();

  const [buyerCo] = await db.insert(companies).values({ accountType: "buyer", name: "T012 Verify Buyer" }).returning();
  const [buyerUser] = await db
    .insert(users)
    .values({
      companyId: buyerCo.id,
      fullName: "Buyer Owner",
      email: `${EMAIL_PREFIX}-buyer-owner@test`,
      role: "owner",
      status: "active",
    })
    .returning();

  // ── Bucket layout (ARCHITECTURE.md §8.1) ──────────────────────────
  const { data: buckets } = await storageAdmin.listBuckets();
  for (const id of ["documents", "portfolio", "evidence"]) {
    const bucket = buckets?.find((b) => b.id === id);
    check(`bucket "${id}" exists and is private`, bucket !== undefined && bucket.public === false);
  }

  // Seed a real object into the documents bucket so the layer-4 test
  // attempts to read something that genuinely exists (not just "empty").
  const probeKey = `${vendorCo.id}/probe.txt`;
  seededObjectKey = probeKey;
  const { error: seedErr } = await storageAdmin.from("documents").upload(probeKey, new Blob(["synthetic"]), {
    contentType: "text/plain",
    upsert: true,
  });
  check("seed object uploaded to documents bucket via service role", !seedErr);

  // ── Layer 3: signing-layer refusal (NFR-PRIV-003) ─────────────────
  await db.delete(auditEntries).where(eq(auditEntries.actorId, buyerUser.id));

  let buyerSigningThrew = false;
  try {
    await signDownloadUrl(
      { userId: buyerUser.id, accountType: "buyer", email: buyerUser.email },
      "documents",
      probeKey,
      "probe.txt",
    );
  } catch (err) {
    buyerSigningThrew = err instanceof StorageSigningDeniedError;
  }
  check("signDownloadUrl throws StorageSigningDeniedError for a buyer + documents bucket", buyerSigningThrew);

  const [securityEntry] = await db
    .select()
    .from(auditEntries)
    .where(eq(auditEntries.actorId, buyerUser.id))
    .limit(1);
  check(
    "the refusal is logged as a security event (security.signing_denied)",
    securityEntry?.eventType === "security.signing_denied",
  );

  const vendorSigned = await signDownloadUrl(
    { userId: vendorUser.id, accountType: "vendor", email: vendorUser.email },
    "documents",
    probeKey,
    "probe.txt",
  );
  check("signDownloadUrl succeeds for a vendor + documents bucket", typeof vendorSigned.url === "string");
  check(
    "signed URL requests Content-Disposition: attachment (NFR-SEC-007)",
    vendorSigned.url.includes("download="),
  );
  const ttlMs = vendorSigned.expiresAt.getTime() - Date.now();
  check("documents bucket TTL is ~120s (§8.1)", ttlMs > 100_000 && ttlMs <= 121_000);

  // ── Layer 4: storage-policy layer (NFR-PRIV-004) ──────────────────
  // Independent of the signing service above — a client holding only
  // the anon key, attempting the platform API directly.
  const anonClient = createClient(clientEnv.NEXT_PUBLIC_SUPABASE_URL, clientEnv.NEXT_PUBLIC_SUPABASE_ANON_KEY, {
    auth: { persistSession: false },
  });
  const { data: anonDownload, error: anonErr } = await anonClient.storage.from("documents").download(probeKey);
  check("anon-key client is denied direct download of a documents object (storage RLS)", !anonDownload && !!anonErr);

  const { data: serviceDownload } = await storageAdmin.from("documents").download(probeKey);
  check("service-role client (bypasses RLS) can read the same object — proves it truly exists", !!serviceDownload);

  // ── FR-DOC-001: uploads.intent → PUT → uploads.complete ───────────
  const vendorCaller = createCaller(ctxFor(vendorUser, vendorCo));
  const intent = await vendorCaller.intentDocument({
    fileName: "statutory.pdf",
    mimeType: "application/pdf",
    byteSize: 1234,
  });
  check("uploads.intentDocument returns an uploadUrl, token, and uploadId", !!intent.uploadUrl && !!intent.token && !!intent.uploadId);

  const putRes = await fetch(intent.uploadUrl, {
    method: "PUT",
    headers: { "content-type": "application/pdf" },
    body: new Blob(["%PDF-1.4 synthetic"]),
  });
  check("client PUT to the presigned URL succeeds (bytes never transit the app server)", putRes.ok);

  const completed = await vendorCaller.complete({ uploadId: intent.uploadId });
  check("uploads.complete succeeds for the issuing company", completed.bucket === "documents");

  const [completedRow] = await db.select().from(uploads).where(eq(uploads.id, intent.uploadId)).limit(1);
  check("upload row transitions to status=completed", completedRow?.status === "completed");

  let doubleCompleteConflict = false;
  try {
    await vendorCaller.complete({ uploadId: intent.uploadId });
  } catch (err) {
    doubleCompleteConflict = err?.cause?.code === "CONFLICT";
  }
  check("completing an already-completed upload is rejected as CONFLICT", doubleCompleteConflict);

  // AC-3: a key never issued to this company is FORBIDDEN.
  const intent2 = await vendorCaller.intentDocument({
    fileName: "other.pdf",
    mimeType: "application/pdf",
    byteSize: 500,
  });
  const foreignCaller = createCaller(ctxFor(vendorUser2, vendorCo2));
  let foreignCompleteForbidden = false;
  try {
    await foreignCaller.complete({ uploadId: intent2.uploadId });
  } catch (err) {
    foreignCompleteForbidden = err?.cause?.code === "FORBIDDEN";
  }
  check("uploads.complete for a key issued to a different company is FORBIDDEN (AC-3)", foreignCompleteForbidden);

  // AC-1: expired intent is rejected.
  const intent3 = await vendorCaller.intentDocument({
    fileName: "expired.pdf",
    mimeType: "application/pdf",
    byteSize: 500,
  });
  await db.update(uploads).set({ intentExpiresAt: new Date(Date.now() - 1000) }).where(eq(uploads.id, intent3.uploadId));
  let expiredRejected = false;
  try {
    await vendorCaller.complete({ uploadId: intent3.uploadId });
  } catch (err) {
    expiredRejected = err?.cause?.code === "FORBIDDEN";
  }
  check("uploads.complete rejects an intent past its 5-minute TTL (AC-1)", expiredRejected);

  // Buyer session cannot even reach intentDocument — RBAC layer, not the
  // privacy boundary itself, but confirms the two never overlap wrongly.
  const buyerCaller = createCaller(ctxFor(buyerUser, buyerCo));
  let buyerIntentForbidden = false;
  try {
    await buyerCaller.intentDocument({ fileName: "x.pdf", mimeType: "application/pdf", byteSize: 10 });
  } catch (err) {
    buyerIntentForbidden = err?.cause?.code === "FORBIDDEN";
  }
  check("a buyer session cannot call uploads.intentDocument (policy vendor:manageStatutoryDocuments)", buyerIntentForbidden);
} finally {
  if (seededObjectKey) {
    await storageAdmin.from("documents").remove([seededObjectKey]).catch(() => {});
  }
  await cleanup();
}

if (failed) {
  console.error("\nT-0.12 verification failed.");
  process.exit(1);
}
console.log("\nAll T-0.12 DoD checks pass.");
process.exit(0);
