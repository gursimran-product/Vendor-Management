import type { VendorAction, BuyerAction } from "@/auth/matrices";

// "public" — no session required.
// "authed" — any signed-in user, no role/company check.
// "demoControl" — T-2.5's gate, never a marketplace session (ERD-
//   VERIFICATION.md FR-DEMO-002).
// "vendor:<action>" / "buyer:<action>" — checked against the matrices
//   in src/auth/matrices.ts by src/server/middleware/policy.ts; the
//   action must belong to the matching account type, or it's refused
//   as a configuration error, not silently allowed.
export type Policy = "public" | "authed" | "demoControl" | `vendor:${VendorAction}` | `buyer:${BuyerAction}`;

// ERD-CROSSCUTTING.md §6.3's per-procedure "Limits" column, declared at
// the call site (same convention as `policy`) rather than in a separate
// lookup map — a future task adding a router procedure copies its own
// §6.3 row straight into `.meta({ rateLimit: {...} })` with nothing else
// to touch. `subject` is deliberately a closed set of what's resolvable
// from AuthContext today; "ip"/"email" (needed by public procedures
// like auth.signup) is added once the first such procedure exists and
// context.ts captures the request IP.
export interface RateLimitConfig {
  limit: number;
  windowMs: number;
  subject: "company" | "user";
}

// FR-XC-004: procedures whose input MAY carry `idempotencyKey` (read via
// tRPC's getRawInput, not the Zod-parsed input — so this works whether
// or not a given procedure's own schema declares the field). No current
// procedure needs it (T-0.12's uploads.intent/complete don't per their
// §6.3 row); this flag is ready for T-1.x's onboarding.submitForVerification
// and T-5.x's disputes.raise, both of which list it explicitly.
export interface ProcedureMeta {
  policy: Policy;
  rateLimit?: RateLimitConfig;
  idempotent?: boolean;
}
