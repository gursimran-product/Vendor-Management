// ERD.md §2.7: "A single statusTone(status) function drives every badge
// in both themes, so the vendor, buyer, and admin renderings of one
// state can never diverge visually." The 18 values below marked
// "(ERD §2.7)" are copied verbatim from that table — changing one of
// those is a defect. Every other status value from ERD.md §2.4 is also
// covered, per this task's DoD ("statusTone covers every status value
// in §2.4") — those are reasoned extensions using the same four tones,
// marked "(extension)" with the reasoning inline, since §2.7 only
// tabulates the values that appear as chips on the mocked screens.
//
// Deliberately excluded: §2.4's non-state enumerations — account_type,
// notifications.channel, entity_type, employee_band, turnover_band,
// moq_unit/capacity_unit, external_links.kind, dispute_events.kind,
// audit_entries.actor_type. Those are categories/descriptors, not
// workflow states, so a tone (positive/neutral/etc.) doesn't apply to
// them the way it does to a status.

export type Tone = "positive" | "progress" | "attention" | "neutral";

export type StatusValue =
  // companies.status
  | "active"
  | "deactivated"
  // users.status / staff_users.status
  | "invited"
  | "suspended"
  | "disabled"
  // documents.status
  | "not_uploaded"
  | "uploaded"
  | "in_review"
  | "verified"
  | "awaiting_reupload"
  | "rejected"
  | "expired"
  // verification_checks.status
  | "pending"
  | "in_progress"
  | "failed"
  | "skipped"
  // verification_cases.status
  | "new_submission"
  | "manual_review"
  | "approved"
  // disputes.status
  | "awaiting_vendor_response"
  | "ready_for_decision"
  | "resolved"
  // disputes.outcome
  | "buyer_favour"
  | "vendor_favour"
  | "partial"
  | "no_action"
  // work_history.status
  | "completed"
  // scan_status
  | "clean"
  | "infected"
  | "error"
  // notifications.status
  | "queued"
  | "sent"
  | "suppressed";

const STATUS_TONE: Record<StatusValue, Tone> = {
  // --- positive (ERD §2.7: verified, approved, resolved, active, clean) ---
  verified: "positive",
  approved: "positive",
  resolved: "positive",
  active: "positive",
  clean: "positive",
  completed: "positive", // extension: a finished work-history entry is the same "done, successfully" semantic as approved/resolved
  sent: "positive", // extension: a notification that was successfully delivered

  // --- progress (ERD §2.7: in_progress, in_review, manual_review, new_submission, ready_for_decision) ---
  in_progress: "progress",
  in_review: "progress",
  manual_review: "progress",
  new_submission: "progress",
  ready_for_decision: "progress",
  invited: "progress", // extension: an invitation is an in-flight, awaiting-action state like the other "progress" values
  uploaded: "progress", // extension: uploaded-but-not-yet-reviewed is awaiting action, same shape as in_review
  awaiting_vendor_response: "progress", // extension: awaiting a party's action, same shape as manual_review/ready_for_decision

  // --- attention (ERD §2.7: awaiting_reupload, failed, rejected, expired, infected) ---
  awaiting_reupload: "attention",
  failed: "attention",
  rejected: "attention",
  expired: "attention",
  infected: "attention",
  suspended: "attention", // extension: a suspended account is a problem state, same severity class as failed/rejected
  error: "attention", // extension: a provider/system failure, same severity as failed

  // --- neutral (ERD §2.7: skipped, not_uploaded, no_action, deactivated) ---
  skipped: "neutral",
  not_uploaded: "neutral",
  no_action: "neutral",
  deactivated: "neutral",
  disabled: "neutral", // extension: same inert-state semantic as deactivated
  pending: "neutral", // extension: not-yet-started is inert, unlike in_progress which is active
  buyer_favour: "neutral", // extension: a resolved case's outcome is historical record, not an actionable state — rendered with explanatory text, not urgency
  vendor_favour: "neutral", // extension: see buyer_favour
  partial: "neutral", // extension: see buyer_favour
  queued: "neutral", // extension: not-yet-sent, same inert semantic as pending
  suppressed: "neutral", // extension: an intentional non-send, not a problem
};

export function statusTone(status: StatusValue): Tone {
  return STATUS_TONE[status];
}
