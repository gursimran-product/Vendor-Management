import { and, eq, sql } from "drizzle-orm";
import { middleware, throwDomainError } from "../trpc";
import { db } from "@/db/client";
import { rateLimitCounters } from "@/db/schema";

function windowStart(now: Date, windowMs: number): Date {
  return new Date(Math.floor(now.getTime() / windowMs) * windowMs);
}

// Sliding-window-counter algorithm: weight the *previous* fixed-window
// bucket's count by how much of it still overlaps the trailing
// `windowMs` from `now`, and add the current bucket's count. Standard
// approximation of a true sliding window using two counters instead of
// a per-request event log — see src/db/schema/rate-limit.ts.
async function checkAndIncrement(
  key: string,
  limit: number,
  windowMs: number,
): Promise<{ allowed: boolean; retryAfterSeconds: number }> {
  const now = new Date();
  const curStart = windowStart(now, windowMs);
  const prevStart = new Date(curStart.getTime() - windowMs);

  const [curRow] = await db
    .insert(rateLimitCounters)
    .values({ key, windowStart: curStart, count: 1 })
    .onConflictDoUpdate({
      target: [rateLimitCounters.key, rateLimitCounters.windowStart],
      set: { count: sql`${rateLimitCounters.count} + 1` },
    })
    .returning({ count: rateLimitCounters.count });

  const [prevRow] = await db
    .select({ count: rateLimitCounters.count })
    .from(rateLimitCounters)
    .where(and(eq(rateLimitCounters.key, key), eq(rateLimitCounters.windowStart, prevStart)))
    .limit(1);

  const elapsedInCurrent = now.getTime() - curStart.getTime();
  const weight = Math.max(0, (windowMs - elapsedInCurrent) / windowMs);
  const estimate = (prevRow?.count ?? 0) * weight + (curRow?.count ?? 1);

  const allowed = estimate <= limit;
  const retryAfterSeconds = allowed ? 0 : Math.ceil((windowMs - elapsedInCurrent) / 1000);
  return { allowed, retryAfterSeconds };
}

function resolveSubjectKey(subject: "company" | "user", ctx: { companyId: string | null; userId: string | null }): string | null {
  if (subject === "company") return ctx.companyId;
  return ctx.userId;
}

// Stage 3 of auth → policy → rateLimit → idempotency. No-ops for a
// procedure with no `meta.rateLimit` declared — see policy-types.ts for
// why this is call-site config rather than a separate lookup map.
export const rateLimitMiddleware = middleware(async ({ ctx, meta, path, next }) => {
  const config = meta?.rateLimit;
  if (!config) return next();

  const subjectKey = resolveSubjectKey(config.subject, ctx);
  // No resolvable subject (e.g. no company yet) — the procedure's own
  // authorization already guards this case more specifically; rate
  // limiting has nothing meaningful to key on, so it steps aside rather
  // than blocking on an impossible key.
  if (!subjectKey) return next();

  const key = `${path}:${config.subject}:${subjectKey}`;
  const { allowed, retryAfterSeconds } = await checkAndIncrement(key, config.limit, config.windowMs);

  if (!allowed) {
    throwDomainError(
      "RATE_LIMITED",
      `Too many requests. Try again in ${retryAfterSeconds}s.`,
      undefined,
      { retryAfterSeconds },
    );
  }
  return next();
});
