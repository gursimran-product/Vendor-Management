import { storageAdmin } from "./client";
import { writeAudit } from "@/db/audit";
import { SIGNED_URL_TTL_SECONDS, UPLOAD_INTENT_TTL_SECONDS, type StorageBucket } from "./buckets";

// Deliberately local rather than importing @/server's AuthContext —
// this module is a dependency OF the server layer (src/server/routers),
// not the other way round, so it only needs the three fields the
// privacy check actually reads.
export interface SigningActor {
  userId: string | null;
  accountType: "vendor" | "buyer" | null;
  email: string | null;
}

// NFR-PRIV-003 / ARCHITECTURE.md §8.2 layer 3: thrown, never returned as
// a null/undefined URL — a caller cannot accidentally treat a refusal as
// "no document yet".
export class StorageSigningDeniedError extends Error {
  constructor(bucket: StorageBucket) {
    super(`Refused to sign a "${bucket}" URL for this actor.`);
    this.name = "StorageSigningDeniedError";
  }
}

async function logSigningDenied(actor: SigningActor, bucket: StorageBucket, storageKey: string): Promise<void> {
  await writeAudit({
    actorType: "user",
    actorId: actor.userId,
    actorLabel: actor.email ?? "unknown",
    eventType: "security.signing_denied",
    context: { bucket, accountType: actor.accountType ?? "unknown", storageKey },
    metadata: {},
  });
}

// Layer 3 of the four-layer buyer-privacy boundary. Every retrieval
// (signed GET) path in the app must go through this function — there is
// no other way to obtain a document URL.
export async function signDownloadUrl(
  actor: SigningActor,
  bucket: StorageBucket,
  storageKey: string,
  filename: string,
): Promise<{ url: string; expiresAt: Date }> {
  if (bucket === "documents" && actor.accountType === "buyer") {
    await logSigningDenied(actor, bucket, storageKey);
    throw new StorageSigningDeniedError(bucket);
  }

  const ttl = SIGNED_URL_TTL_SECONDS[bucket];
  // NFR-SEC-007: served with Content-Disposition: attachment — the
  // `download` option is Supabase Storage's mechanism for setting it.
  const { data, error } = await storageAdmin.from(bucket).createSignedUrl(storageKey, ttl, { download: filename });
  if (error || !data) {
    throw new Error(`Failed to sign a "${bucket}" URL: ${error?.message ?? "no data returned"}`);
  }
  return { url: data.signedUrl, expiresAt: new Date(Date.now() + ttl * 1000) };
}

export async function createUploadIntent(
  bucket: StorageBucket,
  storageKey: string,
): Promise<{ uploadUrl: string; token: string; expiresAt: Date }> {
  const { data, error } = await storageAdmin.from(bucket).createSignedUploadUrl(storageKey);
  if (error || !data) {
    throw new Error(`Failed to create an upload intent for "${bucket}": ${error?.message ?? "no data returned"}`);
  }
  return {
    uploadUrl: data.signedUrl,
    token: data.token,
    expiresAt: new Date(Date.now() + UPLOAD_INTENT_TTL_SECONDS * 1000),
  };
}
