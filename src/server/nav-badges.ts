import { eq, and, or, ne, isNull } from "drizzle-orm";
import { db } from "@/db/client";
import { messages, threads, verificationCases, disputes } from "@/db/schema";

// ERD-CROSSCUTTING.md §6.2 / IMPLEMENTATION_PLAN.md T-0.10: "Badge
// counts: unread messages and re-upload-needed only — there is no
// notification badge in v3.0." Originally stubbed to zero (Phase 0 had
// neither table); wired for real as each feature landed (messaging,
// verification, disputes). `disputeActionNeeded` extends the original
// two-badge set — a vendor with an unanswered dispute needs to see that
// as urgently as a re-upload.
export interface NavBadgeCounts {
  unreadMessages: number;
  reuploadNeeded: number;
  disputeActionNeeded: number;
}

export async function getNavBadgeCounts(companyId: string | null): Promise<NavBadgeCounts> {
  if (!companyId) return { unreadMessages: 0, reuploadNeeded: 0, disputeActionNeeded: 0 };

  const unread = await db
    .select({ id: messages.id })
    .from(messages)
    .innerJoin(threads, eq(threads.id, messages.threadId))
    .where(
      and(
        or(eq(threads.buyerCompanyId, companyId), eq(threads.vendorCompanyId, companyId)),
        ne(messages.senderCompanyId, companyId),
        isNull(messages.readAt),
      ),
    );

  // Demo-light stand-in for T-2.13's awaiting_reupload + failed count:
  // a rejected case is exactly the "something needs your attention"
  // state this build has.
  const rejected = await db
    .select({ id: verificationCases.id })
    .from(verificationCases)
    .where(and(eq(verificationCases.companyId, companyId), eq(verificationCases.status, "rejected")));

  const awaitingResponse = await db
    .select({ id: disputes.id })
    .from(disputes)
    .where(and(eq(disputes.vendorCompanyId, companyId), eq(disputes.status, "awaiting_vendor_response")));

  return { unreadMessages: unread.length, reuploadNeeded: rejected.length, disputeActionNeeded: awaitingResponse.length };
}
