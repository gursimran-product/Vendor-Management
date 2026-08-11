import { describe, it, expect } from "vitest";
import { can } from "./policy";

// A DB-free slice of scripts/verify-rbac-matrices.mjs's 135-cell sweep
// (which also reaches into the live tRPC middleware and needs Supabase
// for other checks) — this file only exercises the pure can() function.
describe("can", () => {
  it("vendor owner may submitForVerification", () => {
    expect(can("vendor", "owner", "submitForVerification")).toBe(true);
  });

  it("vendor viewer may not submitForVerification", () => {
    expect(can("vendor", "viewer", "submitForVerification")).toBe(false);
  });

  it("buyer owner may raiseDispute", () => {
    expect(can("buyer", "owner", "raiseDispute")).toBe(true);
  });

  it("buyer viewer may not raiseDispute", () => {
    expect(can("buyer", "viewer", "raiseDispute")).toBe(false);
  });

  it("a null role is denied for any action", () => {
    expect(can("vendor", null, "viewProfile")).toBe(false);
  });

  it("an unknown action is denied, not thrown", () => {
    expect(can("vendor", "owner", "notARealAction" as never)).toBe(false);
  });
});
