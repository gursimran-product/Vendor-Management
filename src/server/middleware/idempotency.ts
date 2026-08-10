import { and, eq } from "drizzle-orm";
import { middleware } from "../trpc";
import { db } from "@/db/client";
import { idempotencyKeys } from "@/db/schema";

const TTL_MS = 24 * 60 * 60 * 1000;

export interface IdempotencyHandle {
  hit: boolean;
  cachedResult?: unknown;
  save: (result: unknown) => Promise<void>;
}

// FR-XC-004 AC-1: "invoked twice with the same key THEN exactly one
// effect occurs and both calls return the same result." tRPC's
// middleware chain has no public API to short-circuit straight to a
// synthetic success without invoking the resolver (the internal marker
// that would allow it lives only under @trpc/server's "unstable-core-
// do-not-import" subpath — confirmed by reading the compiled source,
// not assumed). So the contract is: middleware resolves the cache
// lookup and hands the resolver an IdempotencyHandle; a resolver that
// wants FR-XC-004 checks `ctx.idempotency?.hit` FIRST, before doing any
// work, and calls `.save()` after. No current procedure needs this
// (T-0.12's uploads.intent/complete don't per ERD-CROSSCUTTING.md
// §6.3) — first real adopter is Phase 1's onboarding.submitForVerification.
export async function checkIdempotency(userId: string, procedurePath: string, key: string): Promise<IdempotencyHandle> {
  const [existing] = await db
    .select({ result: idempotencyKeys.result, expiresAt: idempotencyKeys.expiresAt })
    .from(idempotencyKeys)
    .where(
      and(
        eq(idempotencyKeys.userId, userId),
        eq(idempotencyKeys.procedurePath, procedurePath),
        eq(idempotencyKeys.idempotencyKey, key),
      ),
    )
    .limit(1);

  if (existing && existing.expiresAt.getTime() > Date.now()) {
    return { hit: true, cachedResult: existing.result, save: async () => {} };
  }

  return {
    hit: false,
    save: async (result: unknown) => {
      await recordIdempotency(userId, procedurePath, key, result);
    },
  };
}

export async function recordIdempotency(userId: string, procedurePath: string, key: string, result: unknown): Promise<void> {
  await db
    .insert(idempotencyKeys)
    .values({
      userId,
      procedurePath,
      idempotencyKey: key,
      result: result as object,
      expiresAt: new Date(Date.now() + TTL_MS),
    })
    .onConflictDoNothing();
}

// Stage 4 of auth → policy → rateLimit → idempotency. No-ops unless the
// procedure declares `meta.idempotent` AND the caller actually sent an
// `idempotencyKey` — reads it via getRawInput (before Zod parsing) so a
// procedure doesn't need to add the field to its own input schema.
export const idempotencyMiddleware = middleware(async ({ ctx, meta, path, getRawInput, next }) => {
  if (!meta?.idempotent || !ctx.userId) return next();

  const rawInput = await getRawInput();
  const key = rawInput && typeof rawInput === "object" ? (rawInput as Record<string, unknown>).idempotencyKey : undefined;
  if (typeof key !== "string" || key.length === 0) return next();

  const handle = await checkIdempotency(ctx.userId, path, key);
  return next({ ctx: { idempotency: handle } });
});
