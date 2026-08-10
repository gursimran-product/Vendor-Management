import { customType } from "drizzle-orm/pg-core";

// ERD.md §5.8: "Lowercase and trim emails; store as citext" — case-
// insensitive equality/uniqueness at the database layer, not just in
// application code, so "Rakesh@x.com" and "rakesh@x.com" can never both
// exist as distinct rows. Requires the citext extension (enabled in the
// identity migration).
export const citext = customType<{ data: string }>({
  dataType() {
    return "citext";
  },
});
