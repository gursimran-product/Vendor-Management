import { middleware } from "../trpc";

// Stage 3 — pass-through until T-0.13 builds rate_limit_counters and the
// real sliding-window check. The pipeline position exists now so T-0.13
// is additive (fill in the body) rather than a rewire of every router.
export const rateLimitMiddleware = middleware(({ next }) => next());
