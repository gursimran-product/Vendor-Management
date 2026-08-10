import { middleware, throwDomainError } from "../trpc";

// Stage 1 of auth → policy → rateLimit → idempotency (ERD-CROSSCUTTING.md
// §6.2). This stage only answers "is there a session, if the procedure
// requires one" (401). *Which* session may do *what* is stage 2's job.
export const authMiddleware = middleware(({ ctx, meta, next }) => {
  if (meta?.policy !== "public" && !ctx.userId) {
    throwDomainError("UNAUTHENTICATED", "Sign in to continue.");
  }
  return next();
});
