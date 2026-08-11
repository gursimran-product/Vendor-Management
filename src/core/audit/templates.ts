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
  "auth.signup": (ctx: { actorLabel: string; intendedRole: string }) =>
    `${ctx.actorLabel} created an account as a ${ctx.intendedRole}`,
  "onboarding.company_created": (ctx: { companyName: string; accountType: string }) =>
    `${ctx.companyName} was created as a ${ctx.accountType} company`,
  "onboarding.submitted": (ctx: { companyName: string; requiredCheckCount: number }) =>
    `${ctx.companyName} submitted for verification (${ctx.requiredCheckCount} checks)`,
  "verification.approved": (ctx: { companyName: string }) => `${ctx.companyName} was approved and published`,
  "verification.rejected": (ctx: { companyName: string; reason: string }) =>
    `${ctx.companyName} was rejected: ${ctx.reason}`,
  "dispute.decided": (ctx: { orderReference: string; outcome: string }) =>
    `Dispute for order ${ctx.orderReference} decided: ${ctx.outcome}`,
  // eslint-disable-next-line @typescript-eslint/no-unused-vars -- signature shape must match every other template's (ctx) => string
  "profile.share_link_created": (ctx: Record<string, never>) => `A public share link was created for this profile`,
  // eslint-disable-next-line @typescript-eslint/no-unused-vars -- see above
  "auth.password_changed": (ctx: Record<string, never>) => `Password was changed`,
  // eslint-disable-next-line @typescript-eslint/no-unused-vars -- see above
  "profile.account_deactivated": (ctx: Record<string, never>) => `Account was deactivated`,
} satisfies Record<string, (ctx: never) => string>;

export function composeSummary<T extends AuditEventType>(
  eventType: T,
  ctx: Parameters<(typeof AUDIT_TEMPLATES)[T]>[0],
): string {
  const template = AUDIT_TEMPLATES[eventType] as (ctx: unknown) => string;
  return template(ctx);
}
