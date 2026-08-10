import { baseProcedure } from "./trpc";
import { authMiddleware } from "./middleware/auth";
import { policyMiddleware } from "./middleware/policy";
import { rateLimitMiddleware } from "./middleware/rate-limit";
import { idempotencyMiddleware } from "./middleware/idempotency";

// auth → policy → rateLimit → idempotency, in that order, for every
// procedure in the app (ERD-CROSSCUTTING.md §6.2). Every router should
// build from this, never from trpc.ts's baseProcedure directly.
export const procedure = baseProcedure
  .use(authMiddleware)
  .use(policyMiddleware)
  .use(rateLimitMiddleware)
  .use(idempotencyMiddleware);
