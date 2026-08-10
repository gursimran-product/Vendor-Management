import { initTRPC, TRPCError } from "@trpc/server";
import superjson from "superjson";
import { ZodError } from "zod";
import { DomainError, DOMAIN_ERROR_HTTP_STATUS, type DomainErrorCode } from "@/core/errors";
import type { AuthContext } from "./context";
import type { ProcedureMeta } from "./policy-types";

const t = initTRPC
  .context<AuthContext>()
  .meta<ProcedureMeta>()
  .create({
    transformer: superjson,
    errorFormatter({ shape, error }) {
      const { cause } = error;
      // Built explicitly, never spread from tRPC's default shape.data —
      // that object includes a full server-side stack trace (file paths,
      // internal structure) by default, which is exactly the "raw
      // exception text" ERD-CROSSCUTTING.md §6 says a client must never
      // see. This was caught live by scripts/verify-trpc-error-mapping.mjs,
      // not assumed safe from reading tRPC's docs.
      const base = { code: shape.data.code, httpStatus: shape.data.httpStatus, path: shape.data.path };

      if (cause instanceof DomainError) {
        return {
          ...shape,
          message: cause.message,
          data: { ...base, domainCode: cause.code, fieldErrors: cause.fieldErrors ?? null },
        };
      }

      if (cause instanceof ZodError) {
        return {
          ...shape,
          message: "Validation failed",
          data: {
            ...base,
            domainCode: "VALIDATION_FAILED" satisfies DomainErrorCode,
            fieldErrors: cause.issues.map((issue) => ({ path: issue.path.join("."), message: issue.message })),
          },
        };
      }

      // Anything not already a typed domain error is an unexpected bug —
      // the client only ever sees a generic message and code for it.
      return {
        ...shape,
        message: "Something went wrong. Please try again.",
        data: { ...base, domainCode: null, fieldErrors: null },
      };
    },
  });

// Nearest tRPC transport code per domain code — used only to pick a
// TRPCError constructor; the *actual* HTTP status returned to the client
// comes from DOMAIN_ERROR_HTTP_STATUS via responseMeta in the fetch
// route, since tRPC's own code set has no 503 and its codes don't cover
// every distinction our domain table makes.
const DOMAIN_TO_TRPC_CODE: Record<DomainErrorCode, TRPCError["code"]> = {
  UNAUTHENTICATED: "UNAUTHORIZED",
  FORBIDDEN: "FORBIDDEN",
  NOT_FOUND: "NOT_FOUND",
  VALIDATION_FAILED: "BAD_REQUEST",
  CONFLICT: "CONFLICT",
  RATE_LIMITED: "TOO_MANY_REQUESTS",
  VERIFICATION_INCOMPLETE: "UNPROCESSABLE_CONTENT",
  VERIFICATION_REQUIRED: "UNPROCESSABLE_CONTENT",
  MANAGED_RELATIONSHIP_REQUIRED: "UNPROCESSABLE_CONTENT",
  DUPLICATE_OPEN_DISPUTE: "CONFLICT",
  RELATIONSHIP_HAS_OPEN_DISPUTE: "CONFLICT",
  DISPUTE_CLOSED: "CONFLICT",
  DOCUMENT_INFECTED: "UNPROCESSABLE_CONTENT",
  SELF_MODIFICATION_FORBIDDEN: "FORBIDDEN",
  LAST_SUPER_ADMIN: "CONFLICT",
  LAST_OWNER: "CONFLICT",
  USER_ALREADY_IN_COMPANY: "CONFLICT",
  ACCOUNT_TYPE_COLLISION: "CONFLICT",
  PROVIDER_UNAVAILABLE: "INTERNAL_SERVER_ERROR",
};

export function throwDomainError(
  code: DomainErrorCode,
  message: string,
  fieldErrors?: { path: string; message: string }[],
  meta?: Record<string, unknown>,
): never {
  throw new TRPCError({
    code: DOMAIN_TO_TRPC_CODE[code],
    cause: new DomainError(code, message, fieldErrors, meta),
  });
}

export { DOMAIN_ERROR_HTTP_STATUS };
export const router = t.router;
export const middleware = t.middleware;
export const createCallerFactory = t.createCallerFactory;

// The base builder every router should use. Deliberately not exported
// alongside a raw `t.procedure` escape hatch — a procedure built from
// anything other than this chain skips the auth/policy stages, and
// scripts/verify-trpc-policies.mjs would have no way to tell it apart
// from one that legitimately declared meta.policy.
export const baseProcedure = t.procedure;
