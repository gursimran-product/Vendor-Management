// FR-AUDIT-007: "Audit metadata never contains document contents,
// message bodies, OTPs, passwords, or bank numbers — references only."
// Fails loudly rather than silently stripping — a caller that tries to
// log a forbidden field has a bug worth surfacing immediately, not
// hiding behind a scrubber that quietly drops it.

const FORBIDDEN_KEY_PATTERN =
  /password|passwordhash|otp|secret|banknumber|accountnumber|documentcontent|messagebody|cardnumber|ifsc/i;

export class ForbiddenAuditFieldError extends Error {
  constructor(public readonly path: string) {
    super(`Audit metadata contains a forbidden field: "${path}" (FR-AUDIT-007)`);
    this.name = "ForbiddenAuditFieldError";
  }
}

export function assertScrubbed(metadata: Record<string, unknown>, path = ""): void {
  for (const [key, value] of Object.entries(metadata)) {
    const currentPath = path ? `${path}.${key}` : key;
    if (FORBIDDEN_KEY_PATTERN.test(key)) {
      throw new ForbiddenAuditFieldError(currentPath);
    }
    if (value && typeof value === "object" && !Array.isArray(value)) {
      assertScrubbed(value as Record<string, unknown>, currentPath);
    }
  }
}
