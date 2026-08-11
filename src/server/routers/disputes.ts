import { z } from "zod";
import { eq, and, or, inArray } from "drizzle-orm";
import { router, throwDomainError } from "../trpc";
import { procedure } from "../procedure";
import { db } from "@/db/client";
import { disputes, managedRelationships, companies } from "@/db/schema";
import { assertCan } from "@/auth/policy";

// Phase 5 (T-5.1-T-5.4), demo-light: same two-sided "authed + manual
// assertCan" shape as messaging.ts. The asymmetric-visibility rule
// (§7.9.3/OI-3 — a buyer must never see the vendor's response text
// before resolution) is enforced once, in `shapeForBuyer` below, not
// scattered per-field across every query that touches a dispute.

async function requireCompany(ctx: { companyId: string | null }): Promise<string> {
  if (!ctx.companyId) throwDomainError("FORBIDDEN", "No company context.");
  return ctx.companyId;
}

async function disputeFor(disputeId: string, companyId: string) {
  const [dispute] = await db
    .select()
    .from(disputes)
    .where(and(eq(disputes.id, disputeId), or(eq(disputes.buyerCompanyId, companyId), eq(disputes.vendorCompanyId, companyId))))
    .limit(1);
  if (!dispute) throwDomainError("NOT_FOUND", "Dispute not found.");
  return dispute;
}

function shapeForBuyer(d: typeof disputes.$inferSelect) {
  const resolved = d.status === "resolved";
  return {
    id: d.id,
    vendorCompanyId: d.vendorCompanyId,
    orderReference: d.orderReference,
    category: d.category,
    description: d.description,
    status: d.status,
    // The rule, enforced by omission: pre-resolution, no substring of
    // the vendor's response reaches a buyer payload at all.
    response: resolved ? d.response : null,
    outcome: resolved ? d.outcome : null,
    reasoning: resolved ? d.reasoning : null,
    createdAt: d.createdAt,
    respondedAt: d.respondedAt,
    decidedAt: d.decidedAt,
  };
}

function shapeForVendor(d: typeof disputes.$inferSelect) {
  return {
    id: d.id,
    buyerCompanyId: d.buyerCompanyId,
    orderReference: d.orderReference,
    category: d.category,
    description: d.description,
    status: d.status,
    response: d.response,
    outcome: d.outcome,
    reasoning: d.reasoning,
    createdAt: d.createdAt,
    respondedAt: d.respondedAt,
    decidedAt: d.decidedAt,
  };
}

const OPEN_STATUSES = ["awaiting_vendor_response", "ready_for_decision"] as const;

export const disputesRouter = router({
  raise: procedure
    .meta({ policy: "authed" })
    .input(
      z.object({
        vendorCompanyId: z.uuid(),
        orderReference: z.string().min(1).max(100),
        category: z.string().min(1).max(100),
        description: z.string().min(20).max(5000),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const buyerCompanyId = await requireCompany(ctx);
      if (ctx.accountType !== "buyer") throwDomainError("FORBIDDEN", "Only a buyer may raise a dispute.");
      assertCan("buyer", ctx.role, "raiseDispute");

      const [managed] = await db
        .select({ id: managedRelationships.id })
        .from(managedRelationships)
        .where(and(eq(managedRelationships.buyerCompanyId, buyerCompanyId), eq(managedRelationships.vendorCompanyId, input.vendorCompanyId)))
        .limit(1);
      if (!managed) throwDomainError("MANAGED_RELATIONSHIP_REQUIRED", "Start working with this vendor before raising a dispute.");

      const openDuplicate = await db
        .select({ id: disputes.id })
        .from(disputes)
        .where(
          and(
            eq(disputes.buyerCompanyId, buyerCompanyId),
            eq(disputes.vendorCompanyId, input.vendorCompanyId),
            eq(disputes.orderReference, input.orderReference),
            inArray(disputes.status, OPEN_STATUSES),
          ),
        )
        .limit(1);
      if (openDuplicate.length > 0) throwDomainError("DUPLICATE_OPEN_DISPUTE", "There is already an open dispute for this order reference.");

      const [created] = await db
        .insert(disputes)
        .values({
          buyerCompanyId,
          vendorCompanyId: input.vendorCompanyId,
          orderReference: input.orderReference,
          category: input.category,
          description: input.description,
        })
        .returning();
      if (!created) throwDomainError("VALIDATION_FAILED", "Could not raise dispute.");
      return shapeForBuyer(created);
    }),

  listMine: procedure.meta({ policy: "authed" }).query(async ({ ctx }) => {
    const companyId = await requireCompany(ctx);
    const rows = await db
      .select()
      .from(disputes)
      .where(ctx.accountType === "vendor" ? eq(disputes.vendorCompanyId, companyId) : eq(disputes.buyerCompanyId, companyId));

    const withNames = [];
    for (const d of rows) {
      const counterpartyId = ctx.accountType === "vendor" ? d.buyerCompanyId : d.vendorCompanyId;
      const [counterparty] = await db.select({ name: companies.name }).from(companies).where(eq(companies.id, counterpartyId)).limit(1);
      const shaped = ctx.accountType === "vendor" ? shapeForVendor(d) : shapeForBuyer(d);
      withNames.push({ ...shaped, counterpartyName: counterparty?.name ?? "Unknown" });
    }
    return withNames;
  }),

  getDispute: procedure
    .meta({ policy: "authed" })
    .input(z.object({ disputeId: z.uuid() }))
    .query(async ({ ctx, input }) => {
      const companyId = await requireCompany(ctx);
      const dispute = await disputeFor(input.disputeId, companyId);
      return ctx.accountType === "vendor" ? shapeForVendor(dispute) : shapeForBuyer(dispute);
    }),

  respond: procedure
    .meta({ policy: "authed" })
    .input(z.object({ disputeId: z.uuid(), response: z.string().min(20).max(5000) }))
    .mutation(async ({ ctx, input }) => {
      const companyId = await requireCompany(ctx);
      if (ctx.accountType !== "vendor") throwDomainError("FORBIDDEN", "Only a vendor may respond to a dispute.");
      assertCan("vendor", ctx.role, "respondToDispute");

      const dispute = await disputeFor(input.disputeId, companyId);
      if (dispute.vendorCompanyId !== companyId) throwDomainError("FORBIDDEN", "This dispute was not raised against your company.");
      if (dispute.status !== "awaiting_vendor_response") {
        throwDomainError("CONFLICT", "A response has already been submitted for this dispute.");
      }

      const [updated] = await db
        .update(disputes)
        .set({ response: input.response, status: "ready_for_decision", respondedAt: new Date() })
        .where(eq(disputes.id, dispute.id))
        .returning();
      return shapeForVendor(updated!);
    }),

  withdraw: procedure
    .meta({ policy: "authed" })
    .input(z.object({ disputeId: z.uuid() }))
    .mutation(async ({ ctx, input }) => {
      const companyId = await requireCompany(ctx);
      if (ctx.accountType !== "buyer") throwDomainError("FORBIDDEN", "Only a buyer may withdraw a dispute.");
      assertCan("buyer", ctx.role, "withdrawDispute");

      const dispute = await disputeFor(input.disputeId, companyId);
      if (dispute.buyerCompanyId !== companyId) throwDomainError("FORBIDDEN", "This is not your dispute.");
      if (dispute.status !== "awaiting_vendor_response") {
        throwDomainError("DISPUTE_CLOSED", "This dispute can no longer be withdrawn.");
      }

      const [updated] = await db.update(disputes).set({ status: "withdrawn" }).where(eq(disputes.id, dispute.id)).returning();
      return shapeForBuyer(updated!);
    }),
});
