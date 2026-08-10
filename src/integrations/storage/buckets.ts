export type StorageBucket = "documents" | "portfolio" | "evidence";

// ARCHITECTURE.md §8.1 bucket layout.
export const STORAGE_BUCKETS: readonly StorageBucket[] = ["documents", "portfolio", "evidence"];

// Retrieval (signed GET) TTLs — §8.1's table, verbatim.
export const SIGNED_URL_TTL_SECONDS: Record<StorageBucket, number> = {
  documents: 120,
  portfolio: 3600,
  evidence: 3600,
};

// Upload (signed PUT) TTL — FR-DOC-001 AC-1: "the returned URL expires
// 5 minutes after issue and is rejected thereafter." Enforced by
// uploads.complete against `uploads.intent_expires_at`, independent of
// whatever TTL the storage platform's own signed-upload token carries.
export const UPLOAD_INTENT_TTL_SECONDS = 5 * 60;
