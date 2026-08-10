import { fetchRequestHandler } from "@trpc/server/adapters/fetch";
import { appRouter } from "@/server/routers";
import { createTRPCContext } from "@/server/context";
import { DOMAIN_ERROR_HTTP_STATUS } from "@/server/trpc";
import { DomainError } from "@/core/errors";

// responseMeta reads the *raw* TRPCError.cause here (not the formatted
// client-facing shape errorFormatter produces) — DOMAIN_ERROR_HTTP_STATUS
// is the single source of truth for the HTTP status, since tRPC's own
// error-code set has no 503 and doesn't cover every distinction ERD-
// CROSSCUTTING.md §6.1's table makes.
function handler(req: Request) {
  return fetchRequestHandler({
    endpoint: "/api/trpc",
    req,
    router: appRouter,
    createContext: createTRPCContext,
    responseMeta({ errors }) {
      const [first] = errors;
      if (first?.cause instanceof DomainError) {
        const status = DOMAIN_ERROR_HTTP_STATUS[first.cause.code];
        // NFR-SEC-012: every RATE_LIMITED response carries Retry-After.
        const retryAfterSeconds = first.cause.meta?.retryAfterSeconds;
        if (first.cause.code === "RATE_LIMITED" && typeof retryAfterSeconds === "number") {
          return { status, headers: { "Retry-After": String(retryAfterSeconds) } };
        }
        return { status };
      }
      return {};
    },
  });
}

export { handler as GET, handler as POST };
