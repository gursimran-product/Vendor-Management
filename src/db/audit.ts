import { db } from "./client";
import { auditEntries } from "./schema/audit";
import { composeSummary, assertScrubbed, type AuditEventType, AUDIT_TEMPLATES } from "@/core/audit";
import type { DbTransaction } from "./client";

// The Files line in IMPLEMENTATION_PLAN.md's T-0.11 names src/core/audit/*
// for this, but writeAudit() necessarily performs a database insert —
// src/core has zero framework imports by rule (T-0.1's ESLint boundary),
// so the actual writer lives here instead, calling into the pure
// template/scrub helpers that DO belong in src/core. A deliberate, minor
// deviation from the file path, not from the requirement.

export type ActorType = "user" | "staff" | "system" | "demo_control";

export interface WriteAuditInput<T extends AuditEventType> {
  actorType: ActorType;
  actorId: string | null;
  actorLabel: string;
  eventType: T;
  context: Parameters<(typeof AUDIT_TEMPLATES)[T]>[0];
  subjectType?: string;
  subjectId?: string;
  metadata?: Record<string, unknown>;
}

// Accepts an optional transaction so callers that need the audit entry
// and its triggering state change to commit atomically can pass one
// in — same pattern as src/auth/policy.ts's assertNotLastOwner.
export async function writeAudit<T extends AuditEventType>(
  input: WriteAuditInput<T>,
  tx: DbTransaction | typeof db = db,
): Promise<void> {
  const metadata = input.metadata ?? {};
  assertScrubbed(metadata);

  const summary = composeSummary(input.eventType, input.context);

  await tx.insert(auditEntries).values({
    actorType: input.actorType,
    actorId: input.actorId,
    actorLabel: input.actorLabel,
    eventType: input.eventType,
    summary,
    subjectType: input.subjectType,
    subjectId: input.subjectId,
    metadata,
  });
}
