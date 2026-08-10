import { middleware, throwDomainError } from "../trpc";
import { can, type Action } from "@/auth/policy";

// Stage 2: "may THIS session do THIS action" (403). Stage 1 (auth.ts)
// already rejected an unauthenticated caller for anything but "public".
export const policyMiddleware = middleware(({ ctx, meta, next }) => {
  const policy = meta?.policy;

  if (policy === "public" || policy === "authed") {
    return next();
  }

  if (policy === "demoControl") {
    // Never reachable from a marketplace session — Demo Control (T-2.5)
    // is gated entirely outside this router by NEXT_PUBLIC_DEMO_CONTROL
    // and its own shared-secret check, never by a role.
    throwDomainError("FORBIDDEN", "Demo Control is not reachable from a marketplace session.");
  }

  const [scope, action] = policy?.split(":") ?? [];
  if ((scope === "vendor" || scope === "buyer") && action) {
    if (ctx.accountType !== scope) {
      // A vendor session hitting a buyer-scoped procedure (or vice
      // versa) is a policy mismatch, not a role problem — same 403
      // either way, since which is true is not the caller's business.
      throwDomainError("FORBIDDEN", `This action requires a ${scope} account.`);
    }
    if (can(ctx.accountType, ctx.role, action as Action)) {
      return next();
    }
    throwDomainError("FORBIDDEN", `Role "${ctx.role ?? "none"}" cannot perform "${action}".`);
  }

  throwDomainError("FORBIDDEN", `Policy "${String(policy)}" is not a recognised policy string.`);
});
