import type { InferSelectModel } from "drizzle-orm";
import type { companies } from "@/db/schema";

// Copied verbatim from ERD-AUTH.md §3 (FR-AUTH-040, FR-AUTH-041). A cell
// here that disagrees with that table is a defect — not the other way
// round.

export type CompanyRole = "owner" | "admin" | "merchandiser" | "finance" | "viewer";
export type AccountType = InferSelectModel<typeof companies>["accountType"];

export type VendorAction =
  | "viewProfile"
  | "editCompanyDetails"
  | "editCategories"
  | "manageTeam"
  | "transferOwnership"
  | "manageStatutoryDocuments"
  | "viewOrEditBankDetails"
  | "submitForVerification"
  | "editPortfolio"
  | "editSharingSettings"
  | "manageShareLinks"
  | "messaging"
  | "respondToDispute"
  | "editOwnNotificationPreferences"
  | "deactivateAccount";

export const VENDOR_MATRIX: Record<VendorAction, readonly CompanyRole[]> = {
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

export type BuyerAction =
  | "searchAndViewVendors"
  | "bookmarkVendor"
  | "manageManagedVendors"
  | "recommendVendor"
  | "readMessages"
  | "sendMessages"
  | "raiseDispute"
  | "addDisputeRecord"
  | "withdrawDispute"
  | "confirmWorkHistory"
  | "manageTeam"
  | "deactivateAccount";

// Buyers only ever use owner/admin/viewer of the shared 5-value
// companyRoleEnum (ERD.md §2.5 "3 of the same enum in use") —
// merchandiser/finance never appear as an allowed role for any buyer
// action, so they're simply absent from every row below rather than
// listed with a permanent "—".
export const BUYER_MATRIX: Record<BuyerAction, readonly CompanyRole[]> = {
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
