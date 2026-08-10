import { middleware } from "../trpc";

// Stage 4 — pass-through until T-0.13 builds idempotency_keys and the
// real 24h-cached replay check. Same additive-not-rewire reasoning as
// rate-limit.ts.
export const idempotencyMiddleware = middleware(({ next }) => next());
