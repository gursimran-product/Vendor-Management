import { describe, it, expect } from "vitest";
import { composeSummary } from "./templates";

describe("composeSummary", () => {
  it("auth.signin", () => {
    expect(composeSummary("auth.signin", { actorLabel: "Rakesh Iyer", method: "credentials" })).toBe(
      "Rakesh Iyer signed in with credentials",
    );
  });

  it("auth.signin_failed", () => {
    expect(composeSummary("auth.signin_failed", { email: "nobody@example.com" })).toBe(
      "Failed sign-in attempt for nobody@example.com",
    );
  });

  it("auth.account_type_collision", () => {
    expect(
      composeSummary("auth.account_type_collision", {
        email: "a@b.com",
        attemptedRole: "buyer",
        existingRole: "vendor",
      }),
    ).toBe("a@b.com attempted to sign up as a buyer but is already registered as a vendor");
  });

  it("security.signing_denied", () => {
    expect(
      composeSummary("security.signing_denied", {
        bucket: "documents",
        accountType: "buyer",
        storageKey: "co-1/file.pdf",
      }),
    ).toBe('Refused to sign a documents URL for a buyer actor (key: co-1/file.pdf)');
  });
});
