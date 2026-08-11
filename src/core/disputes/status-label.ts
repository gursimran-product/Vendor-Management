// Docs/CLAUDE.md §6.1: "the same internal state renders differently to
// vendor, buyer and admin... always use the pure mapping function —
// never hardcode a label." Its own worked example: ready_for_decision
// shows as "Admin reviewing" to a buyer. This is that function's
// vendor/buyer half (the staff half is U-16 scope).

export type DisputeStatus = "awaiting_vendor_response" | "ready_for_decision" | "resolved" | "withdrawn";
export type DisputeAudience = "vendor" | "buyer";

const LABELS: Record<DisputeAudience, Record<DisputeStatus, string>> = {
  buyer: {
    awaiting_vendor_response: "Awaiting vendor response",
    ready_for_decision: "Admin reviewing",
    resolved: "Resolved",
    withdrawn: "Withdrawn",
  },
  vendor: {
    awaiting_vendor_response: "Awaiting your response",
    ready_for_decision: "Under review",
    resolved: "Resolved",
    withdrawn: "Withdrawn",
  },
};

export function disputeStatusLabel(status: DisputeStatus, audience: DisputeAudience): string {
  return LABELS[audience][status];
}
