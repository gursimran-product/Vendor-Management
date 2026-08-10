// ERD-DEFERRED.md FR-AUDIT-001: "Each carries a human-readable summary
// composed at write time from a template registry, since A7 renders it
// directly." A7 itself is deferred to U-16, but the discipline of
// composing at write time (not read time) is kept — retrofitting a
// summary format onto years of historical rows is exactly the kind of
// thing an append-only log can't do later.
//
// Framework-free (src/core) — every template is a pure string function,
// unit-testable without a database.

export type AuditEventType = keyof typeof AUDIT_TEMPLATES;

export const AUDIT_TEMPLATES = {
  "auth.signin": (ctx: { actorLabel: string; method: string }) => `${ctx.actorLabel} signed in with ${ctx.method}`,
  "auth.signin_failed": (ctx: { email: string }) => `Failed sign-in attempt for ${ctx.email}`,
  "auth.account_type_collision": (ctx: { email: string; attemptedRole: string; existingRole: string }) =>
    `${ctx.email} attempted to sign up as a ${ctx.attemptedRole} but is already registered as a ${ctx.existingRole}`,
  // NFR-PRIV-003 / ARCHITECTURE.md §8.2 layer 3: the signing-layer
  // refusal itself is a security event, not just a thrown error.
  "security.signing_denied": (ctx: { bucket: string; accountType: string; storageKey: string }) =>
    `Refused to sign a ${ctx.bucket} URL for a ${ctx.accountType} actor (key: ${ctx.storageKey})`,
} satisfies Record<string, (ctx: never) => string>;

export function composeSummary<T extends AuditEventType>(
  eventType: T,
  ctx: Parameters<(typeof AUDIT_TEMPLATES)[T]>[0],
): string {
  const template = AUDIT_TEMPLATES[eventType] as (ctx: unknown) => string;
  return template(ctx);
}
