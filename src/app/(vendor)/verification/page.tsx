import { EmptyState } from "@/ui/primitives";

// Placeholder anchor page for the vendor shell built in T-0.10. The
// real V5 screen (7-check progress, live polling) is T-1.9's job.
export default function VerificationPage() {
  return (
    <div className="p-6">
      <EmptyState
        title="Verification status"
        description="The full verification status page is built in Phase 1 (T-1.9)."
      />
    </div>
  );
}
