import { and, eq } from "drizzle-orm";
import { users } from "@/db/schema";
import type { DbTransaction } from "@/db/client";
import { throwDomainError } from "@/server/trpc";
import { VENDOR_MATRIX, BUYER_MATRIX, type AccountType, type CompanyRole, type VendorAction, type BuyerAction } from "./matrices";

export type Action = VendorAction | BuyerAction;

// ERD-AUTH.md §3: "Enforcement is server-side in tRPC middleware; hiding
// a control in the UI is presentation, never enforcement." This is that
// enforcement — the only place either matrix is consulted.
export function can(accountType: AccountType, role: CompanyRole | null, action: Action): boolean {
  if (!role) return false;
  const matrix = accountType === "vendor" ? VENDOR_MATRIX : BUYER_MATRIX;
  const allowed = (matrix as Record<string, readonly CompanyRole[]>)[action];
  return allowed?.includes(role) ?? false;
}

export function assertCan(accountType: AccountType, role: CompanyRole | null, action: Action): void {
  if (!can(accountType, role, action)) {
    throwDomainError("FORBIDDEN", `Role "${role ?? "none"}" cannot perform "${action}".`);
  }
}

// FR-AUTH-014 AC-1: "GIVEN one owner exists WHEN a request removes or
// demotes them THEN LAST_OWNER is returned." Must hold under
// concurrency — two simultaneous requests demoting two different
// remaining owners must not both succeed and leave zero. The `FOR
// UPDATE` lock is what makes that true: the second transaction's SELECT
// blocks until the first commits, then re-reads the post-commit state.
//
// Takes an existing transaction rather than opening its own — callers
// (the future team-management procedures, T-1.5/T-1.13) must run this
// check and the actual role change/removal in the same transaction, or
// the lock buys nothing.
export async function assertNotLastOwner(
  tx: DbTransaction,
  companyId: string,
  targetUserId: string,
): Promise<void> {
  const owners = await tx
    .select({ id: users.id })
    .from(users)
    .where(and(eq(users.companyId, companyId), eq(users.role, "owner")))
    .for("update");

  if (owners.length === 1 && owners[0]?.id === targetUserId) {
    throwDomainError("LAST_OWNER", "The sole owner cannot be removed or demoted. Transfer ownership first.");
  }
}
