import { pgTable, uuid, text, integer, timestamp } from "drizzle-orm/pg-core";
import { uploadBucketEnum, uploadStatusEnum } from "./enums";
import { companies } from "./companies";
import { users } from "./users";

// FR-DOC-001's three-call sequence tracked here: a row is created
// 'pending' by uploads.intent (holding the storage key issued to this
// company and the 5-minute intent expiry) and flips to 'completed' by
// uploads.complete once the client's direct-to-storage PUT succeeds.
export const uploads = pgTable("uploads", {
  id: uuid("id").primaryKey().defaultRandom(),
  companyId: uuid("company_id")
    .notNull()
    .references(() => companies.id, { onDelete: "cascade" }),
  bucket: uploadBucketEnum("bucket").notNull(),
  // Globally unique across buckets — includes the bucket segment, so
  // uniqueness here also guards against accidental cross-bucket reuse.
  storageKey: text("storage_key").notNull().unique(),
  originalFilename: text("original_filename").notNull(),
  mimeType: text("mime_type").notNull(),
  byteSize: integer("byte_size").notNull(),
  status: uploadStatusEnum("status").notNull().default("pending"),
  uploadedBy: uuid("uploaded_by")
    .notNull()
    .references(() => users.id),
  // FR-DOC-001 AC-1: the presigned PUT URL "expires 5 minutes after
  // issue and is rejected thereafter" — enforced by uploads.complete
  // checking this column, independent of whatever TTL the storage
  // platform's own signed-upload token carries.
  intentExpiresAt: timestamp("intent_expires_at", { withTimezone: true }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  completedAt: timestamp("completed_at", { withTimezone: true }),
});
