// Typed domain error codes — ERD-CROSSCUTTING.md §6.1. Framework-free
// (no tRPC/Next imports): the HTTP/tRPC layer maps these, not the other
// way round, so this table stays the single source of truth for what a
// client can ever see instead of raw exception text.

export const DOMAIN_ERROR_HTTP_STATUS = {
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
} as const satisfies Record<string, number>;

export type DomainErrorCode = keyof typeof DOMAIN_ERROR_HTTP_STATUS;

export interface FieldError {
  path: string;
  message: string;
}

export class DomainError extends Error {
  readonly code: DomainErrorCode;
  readonly fieldErrors?: FieldError[];
  // Small extensibility escape hatch — currently used only to carry
  // RATE_LIMITED's retryAfterSeconds out to the HTTP layer (the route
  // handler's responseMeta reads it to set the Retry-After header,
  // since tRPC's errorFormatter shape has no dedicated slot for it).
  readonly meta?: Record<string, unknown>;

  constructor(code: DomainErrorCode, message: string, fieldErrors?: FieldError[], meta?: Record<string, unknown>) {
    super(message);
    this.name = "DomainError";
    this.code = code;
    this.fieldErrors = fieldErrors;
    this.meta = meta;
  }
}
