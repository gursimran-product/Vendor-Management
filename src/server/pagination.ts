// ERD-CROSSCUTTING.md §6.2: "all list procedures return { items,
// nextCursor }; keyset-based, never OFFSET." No list procedure exists
// yet to consume this — it's the shared mechanism every one of them
// will use once T-1.x+ builds the first one.

export function encodeCursor(value: unknown): string {
  return Buffer.from(JSON.stringify(value)).toString("base64url");
}

export function decodeCursor<T>(cursor: string | undefined | null): T | null {
  if (!cursor) return null;
  try {
    return JSON.parse(Buffer.from(cursor, "base64url").toString("utf8")) as T;
  } catch {
    return null;
  }
}

// Standard keyset trick: query for `limit + 1` rows ordered by the
// keyset columns; if more than `limit` came back, there is a next page.
export function splitPage<T>(rows: T[], limit: number): { items: T[]; hasMore: boolean } {
  const hasMore = rows.length > limit;
  return { items: hasMore ? rows.slice(0, limit) : rows, hasMore };
}
