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

export interface ProcedureMeta {
  policy: Policy;
}
