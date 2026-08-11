import { pgTable, uuid, timestamp, unique } from "drizzle-orm/pg-core";
import { documentTypeEnum, documentStatusEnum } from "./enums";
import { companies } from "./companies";
import { uploads } from "./uploads";

// Demo-light: one row per (company, documentType); re-upload updates
// `uploadId` in place. The full ERD.md §3.5 superseded-by version chain
// is Phase-1-full scope — this is the MVP-session stand-in.
export const documents = pgTable(
  "documents",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    companyId: uuid("company_id")
      .notNull()
      .references(() => companies.id, { onDelete: "cascade" }),
    documentType: documentTypeEnum("document_type").notNull(),
    uploadId: uuid("upload_id").references(() => uploads.id),
    status: documentStatusEnum("status").notNull().default("missing"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [unique("documents_company_id_document_type_key").on(t.companyId, t.documentType)],
);
