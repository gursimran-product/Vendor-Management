import { eq } from "drizzle-orm";
import { db } from "@/db/client";
import { writeAudit } from "@/db/audit";
import { verificationCases, verificationChecks, vendorProfiles, companies, disputes } from "@/db/schema";

// Demo Control's data access lives here (src/server), not inline in
// src/app/(demo) — the ESLint boundary rule ("src/app must not import
// src/db directly") applies uniformly, and Demo Control's secret-cookie
// gate (checked by the route's own server actions before any of these
// run) stands in for the tRPC policy middleware these functions
// deliberately bypass. See src/server/middleware/policy.ts's
// "demoControl" branch for why that policy string can never be used to
// reach real logic through the marketplace tRPC chain instead.

export async function listCases() {
  const cases = await db
    .select({
      id: verificationCases.id,
      status: verificationCases.status,
      requiredCheckCount: verificationCases.requiredCheckCount,
      reason: verificationCases.reason,
      companyId: verificationCases.companyId,
      companyName: companies.name,
      city: vendorProfiles.city,
      state: vendorProfiles.state,
    })
    .from(verificationCases)
    .innerJoin(companies, eq(companies.id, verificationCases.companyId))
    .leftJoin(vendorProfiles, eq(vendorProfiles.companyId, verificationCases.companyId));

  const checksByCase = new Map<string, { label: string; status: string }[]>();
  if (cases.length > 0) {
    const rows = await db.select().from(verificationChecks);
    for (const row of rows) {
      const list = checksByCase.get(row.caseId) ?? [];
      list.push({ label: row.documentType, status: row.status });
      checksByCase.set(row.caseId, list);
    }
  }

  return cases.map((c) => ({ ...c, checks: checksByCase.get(c.id) ?? [] }));
}

// The one non-negotiable this MVP session keeps whole (Docs/CLAUDE.md
// §3.2): a case only reaches `approved` via this explicit operator
// action, attributed to `demo_control` — never `system`.
export async function approveCase(caseId: string): Promise<void> {
  const [verificationCase] = await db.select().from(verificationCases).where(eq(verificationCases.id, caseId)).limit(1);
  if (!verificationCase) throw new Error("Case not found.");

  const [company] = await db.select().from(companies).where(eq(companies.id, verificationCase.companyId)).limit(1);
  if (!company) throw new Error("Company not found.");

  await db.transaction(async (tx) => {
    await tx.update(verificationChecks).set({ status: "verified", updatedAt: new Date() }).where(eq(verificationChecks.caseId, caseId));
    await tx
      .update(verificationCases)
      .set({ status: "approved", decidedByActorType: "demo_control", decidedAt: new Date() })
      .where(eq(verificationCases.id, caseId));
    await tx.update(vendorProfiles).set({ publishedAt: new Date() }).where(eq(vendorProfiles.companyId, company.id));

    await writeAudit(
      {
        actorType: "demo_control",
        actorId: null,
        actorLabel: "Demo Control",
        eventType: "verification.approved",
        context: { companyName: company.name },
        subjectType: "verification_case",
        subjectId: caseId,
      },
      tx,
    );
  });
}

export async function rejectCase(caseId: string, reason: string): Promise<void> {
  const trimmed = reason.trim();
  if (trimmed.length < 10 || trimmed.length > 1000) {
    throw new Error("Reason must be 10-1000 characters.");
  }

  const [verificationCase] = await db.select().from(verificationCases).where(eq(verificationCases.id, caseId)).limit(1);
  if (!verificationCase) throw new Error("Case not found.");
  const [company] = await db.select().from(companies).where(eq(companies.id, verificationCase.companyId)).limit(1);
  if (!company) throw new Error("Company not found.");

  await db.transaction(async (tx) => {
    await tx
      .update(verificationCases)
      .set({ status: "rejected", reason: trimmed, decidedByActorType: "demo_control", decidedAt: new Date() })
      .where(eq(verificationCases.id, caseId));

    await writeAudit(
      {
        actorType: "demo_control",
        actorId: null,
        actorLabel: "Demo Control",
        eventType: "verification.rejected",
        context: { companyName: company.name, reason: trimmed },
        subjectType: "verification_case",
        subjectId: caseId,
      },
      tx,
    );
  });
}

export async function listDisputes() {
  const rows = await db.select().from(disputes).where(eq(disputes.status, "ready_for_decision"));
  const withNames = [];
  for (const d of rows) {
    const [buyer] = await db.select({ name: companies.name }).from(companies).where(eq(companies.id, d.buyerCompanyId)).limit(1);
    const [vendor] = await db.select({ name: companies.name }).from(companies).where(eq(companies.id, d.vendorCompanyId)).limit(1);
    withNames.push({ ...d, buyerName: buyer?.name ?? "Unknown", vendorName: vendor?.name ?? "Unknown" });
  }
  return withNames;
}

// T-5.6, demo-minimum: both parties' text side by side is what makes
// the asymmetric-visibility rule demonstrable — the buyer's payload
// hides `response` until exactly this call flips status to `resolved`.
// Reasoning is required by this function, not only by the UI (T-5.6
// DoD: "empty reasoning refused by the procedure, not only the form").
export async function decideDispute(
  disputeId: string,
  outcome: "buyer_favour" | "vendor_favour" | "partial" | "no_action",
  reasoning: string,
): Promise<void> {
  const trimmed = reasoning.trim();
  if (trimmed.length < 10 || trimmed.length > 1000) {
    throw new Error("Reasoning must be 10-1000 characters.");
  }

  const [dispute] = await db.select().from(disputes).where(eq(disputes.id, disputeId)).limit(1);
  if (!dispute) throw new Error("Dispute not found.");
  if (dispute.status !== "ready_for_decision") throw new Error("This dispute is not awaiting a decision.");

  await db.transaction(async (tx) => {
    await tx
      .update(disputes)
      .set({ status: "resolved", outcome, reasoning: trimmed, decidedByActorType: "demo_control", decidedAt: new Date() })
      .where(eq(disputes.id, disputeId));

    await writeAudit(
      {
        actorType: "demo_control",
        actorId: null,
        actorLabel: "Demo Control",
        eventType: "dispute.decided",
        context: { orderReference: dispute.orderReference, outcome },
        subjectType: "dispute",
        subjectId: disputeId,
      },
      tx,
    );
  });
}
