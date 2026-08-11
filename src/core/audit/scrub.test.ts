import { describe, it, expect } from "vitest";
import { assertScrubbed, ForbiddenAuditFieldError } from "./scrub";

// Same seeded corpus scripts/verify-audit-log.mjs runs against the real
// audit writer — this is the pure, DB-free half.
describe("assertScrubbed", () => {
  const forbidden = [
    { password: "hunter2" },
    { passwordHash: "$argon2id$..." },
    { user: { otp: "123456" } },
    { bankAccountNumber: "1234567890" },
    { nested: { deeply: { cardNumber: "4111111111111111" } } },
  ];

  it.each(forbidden)("throws ForbiddenAuditFieldError for %j", (sample) => {
    expect(() => assertScrubbed(sample)).toThrow(ForbiddenAuditFieldError);
  });

  it("does not false-positive on legitimate reference fields", () => {
    expect(() =>
      assertScrubbed({ ip: "203.0.113.4", userAgent: "Mozilla/5.0", documentId: "uuid-here" }),
    ).not.toThrow();
  });

  it("reports the full dotted path of a nested violation", () => {
    try {
      assertScrubbed({ nested: { secret: "x" } });
      expect.unreachable();
    } catch (err) {
      expect(err).toBeInstanceOf(ForbiddenAuditFieldError);
      expect((err as ForbiddenAuditFieldError).path).toBe("nested.secret");
    }
  });
});
