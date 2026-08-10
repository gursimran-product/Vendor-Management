// ERD-CROSSCUTTING.md §6.2 / IMPLEMENTATION_PLAN.md T-0.10: "Badge
// counts: unread messages and re-upload-needed only — there is no
// notification badge in v3.0." Neither data source exists yet
// (messaging is T-4.1, the documents/verification_checks tables are
// T-1.12/T-2.13) — stubbed to zero rather than wired to nothing, same
// pattern as T-0.7's rate-limit/idempotency pass-through middleware:
// the shell's *position* for a badge exists now, so those tasks are
// additive later, not a rewire of the nav components.
export interface NavBadgeCounts {
  unreadMessages: number;
  reuploadNeeded: number;
}

// userId is kept in the signature (unused for now) so callers don't
// need updating when T-4.1/T-2.13 wire this to a real per-user query.
// eslint-disable-next-line @typescript-eslint/no-unused-vars
export async function getNavBadgeCounts(userId: string | null): Promise<NavBadgeCounts> {
  return { unreadMessages: 0, reuploadNeeded: 0 };
}
