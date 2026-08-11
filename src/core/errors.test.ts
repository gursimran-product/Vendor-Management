import { describe, it, expect } from "vitest";
import { DomainError, DOMAIN_ERROR_HTTP_STATUS } from "./errors";

// Same 18-code list scripts/verify-trpc-error-mapping.mjs asserts
// against a live HTTP round trip — this is the DB-free half, safe to
// run in CI without Docker/Supabase.
const EXPECTED: Record<string, number> = {
  UNAUTHENTICATED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  VALIDATION_FAILED: 400,
  CONFLICT: 409,
  RATE_LIMITED: 429,
  VERIFICATION_INCOMPLETE: 422,
  VERIFICATION_REQUIRED: 422,
  MANAGED_RELATIONSHIP_REQUIRED: 422,
  DUPLICATE_OPEN_DISPUTE: 409,
  RELATIONSHIP_HAS_OPEN_DISPUTE: 409,
  DISPUTE_CLOSED: 409,
  DOCUMENT_INFECTED: 422,
  SELF_MODIFICATION_FORBIDDEN: 403,
  LAST_SUPER_ADMIN: 409,
  LAST_OWNER: 409,
  USER_ALREADY_IN_COMPANY: 409,
  ACCOUNT_TYPE_COLLISION: 409,
  PROVIDER_UNAVAILABLE: 503,
};

describe("DOMAIN_ERROR_HTTP_STATUS", () => {
  it.each(Object.entries(EXPECTED))("%s maps to %i", (code, status) => {
    expect(DOMAIN_ERROR_HTTP_STATUS[code as keyof typeof DOMAIN_ERROR_HTTP_STATUS]).toBe(status);
  });

  it("has no extra codes beyond the ERD table", () => {
    expect(Object.keys(DOMAIN_ERROR_HTTP_STATUS)).toHaveLength(Object.keys(EXPECTED).length);
  });
});

describe("DomainError", () => {
  it("carries code, message, fieldErrors, and meta", () => {
    const err = new DomainError("VALIDATION_FAILED", "bad input", [{ path: "email", message: "invalid" }], {
      retryAfterSeconds: 5,
    });
    expect(err.code).toBe("VALIDATION_FAILED");
    expect(err.message).toBe("bad input");
    expect(err.fieldErrors).toEqual([{ path: "email", message: "invalid" }]);
    expect(err.meta).toEqual({ retryAfterSeconds: 5 });
    expect(err.name).toBe("DomainError");
  });
});
