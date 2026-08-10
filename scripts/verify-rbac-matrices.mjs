// T-0.8 DoD: "a table-driven test asserts every cell of both matrices."
// Checks every (action, role) cell of VENDOR_MATRIX and BUYER_MATRIX
// against ERD-AUTH.md §3's tables, copied here as literal expected data
// — then separately proves the *wired* policyMiddleware (not a copy of
// its logic) makes the same call for a real vendor: and buyer: policy
// string, by invoking the actual exported middleware function directly
// (tRPC's middleware() stores the raw function at ._middlewares[0]).
// Run via `pnpm check:rbac-matrices`.

import { can } from "../src/auth/policy.ts";
import { policyMiddleware } from "../src/server/middleware/policy.ts";

let failed = false;
function check(label, condition) {
  console.log(`${condition ? "✓" : "✗"} ${label}`);
  if (!condition) failed = true;
}

const ALL_ROLES = ["owner", "admin", "merchandiser", "finance", "viewer"];

// ERD-AUTH.md §3 FR-AUTH-040, copied verbatim.
const VENDOR_EXPECTED = {
  viewProfile: ["owner", "admin", "merchandiser", "finance", "viewer"],
  editCompanyDetails: ["owner", "admin", "merchandiser"],
  editCategories: ["owner", "admin"],
  manageTeam: ["owner", "admin"],
  transferOwnership: ["owner"],
  manageStatutoryDocuments: ["owner", "admin"],
  viewOrEditBankDetails: ["owner", "finance"],
  submitForVerification: ["owner", "admin"],
  editPortfolio: ["owner", "admin", "merchandiser"],
  editSharingSettings: ["owner", "admin"],
  manageShareLinks: ["owner", "admin", "merchandiser"],
  messaging: ["owner", "admin", "merchandiser"],
  respondToDispute: ["owner", "admin", "merchandiser"],
  editOwnNotificationPreferences: ["owner", "admin", "merchandiser", "finance", "viewer"],
  deactivateAccount: ["owner"],
};

// ERD-AUTH.md §3 FR-AUTH-041, copied verbatim.
const BUYER_EXPECTED = {
  searchAndViewVendors: ["owner", "admin", "viewer"],
  bookmarkVendor: ["owner", "admin"],
  manageManagedVendors: ["owner", "admin"],
  recommendVendor: ["owner", "admin"],
  readMessages: ["owner", "admin", "viewer"],
  sendMessages: ["owner", "admin"],
  raiseDispute: ["owner", "admin"],
  addDisputeRecord: ["owner", "admin"],
  withdrawDispute: ["owner", "admin"],
  confirmWorkHistory: ["owner", "admin"],
  manageTeam: ["owner", "admin"],
  deactivateAccount: ["owner"],
};

let cellCount = 0;
for (const [accountType, expected] of [
  ["vendor", VENDOR_EXPECTED],
  ["buyer", BUYER_EXPECTED],
]) {
  for (const [action, allowedRoles] of Object.entries(expected)) {
    for (const role of ALL_ROLES) {
      cellCount += 1;
      const shouldAllow = allowedRoles.includes(role);
      const actual = can(accountType, role, action);
      if (actual !== shouldAllow) {
        check(`${accountType}.${action} / ${role} → expected ${shouldAllow}, got ${actual}`, false);
      }
    }
  }
}
console.log(`Checked ${cellCount} cells across both matrices (only mismatches are printed above).`);
check("every cell matches ERD-AUTH.md §3", !failed);

// null role and no-such-action must both deny, never throw.
check("null role is denied", can("vendor", null, "viewProfile") === false);
check("unknown action is denied, not thrown", can("vendor", "owner", "notARealAction") === false);

// --- Now the real, wired middleware — not a re-implementation ---
const [rawPolicyMiddleware] = policyMiddleware._middlewares;

async function runMiddleware(ctx, policy) {
  try {
    await rawPolicyMiddleware({ ctx, meta: { policy }, next: () => "NEXT_CALLED", path: "test", type: "query" });
    return "ALLOWED";
  } catch (err) {
    return err?.cause?.code ?? err?.code ?? "THREW";
  }
}

const vendorOwnerCtx = { accountType: "vendor", role: "owner", userId: "u1", companyId: "c1", email: "a@b.com" };
const vendorViewerCtx = { ...vendorOwnerCtx, role: "viewer" };
const buyerOwnerCtx = { accountType: "buyer", role: "owner", userId: "u2", companyId: "c2", email: "a@b.com" };

check(
  "wired middleware: vendor owner may submitForVerification",
  (await runMiddleware(vendorOwnerCtx, "vendor:submitForVerification")) === "ALLOWED",
);
check(
  "wired middleware: vendor viewer may NOT submitForVerification",
  (await runMiddleware(vendorViewerCtx, "vendor:submitForVerification")) === "FORBIDDEN",
);
check(
  "wired middleware: a buyer session hitting a vendor: policy is refused",
  (await runMiddleware(buyerOwnerCtx, "vendor:submitForVerification")) === "FORBIDDEN",
);
check(
  "wired middleware: demoControl policy is never allowed from a marketplace session",
  (await runMiddleware(vendorOwnerCtx, "demoControl")) === "FORBIDDEN",
);

if (failed) {
  console.error("\nT-0.8 matrix verification failed.");
  process.exit(1);
}
console.log("\nAll T-0.8 RBAC matrix checks pass.");
