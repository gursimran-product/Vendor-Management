import { middleware, throwDomainError } from "../trpc";

// Stage 2: "may THIS session do THIS action" (403). T-0.8 replaces the
// body of this check with the real RBAC matrices (ERD-AUTH.md §3) —
// today it only recognises the two policies actually in use ("public",
// which stage 1 already let through, and "authed", which needs nothing
// beyond stage 1's session check). Any other policy string is refused
// rather than silently allowed, since "unrecognised policy" must never
// fail open.
export const policyMiddleware = middleware(({ meta, next }) => {
  const policy = meta?.policy;

  if (policy === "public" || policy === "authed") {
    return next();
  }

  throwDomainError(
    "FORBIDDEN",
    `Policy "${String(policy)}" has no authorization rule yet (T-0.8 implements role/company matrices).`,
  );
});
