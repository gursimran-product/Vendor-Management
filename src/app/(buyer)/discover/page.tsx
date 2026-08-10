import { EmptyState } from "@/ui/primitives";

// Placeholder anchor page for the buyer shell built in T-0.10. The
// real B2 screen (discovery, filters, ranking) is T-3.3's job.
export default function DiscoverPage() {
  return (
    <div className="p-6">
      <EmptyState
        title="Discover vendors"
        description="The full discovery page is built in Phase 3 (T-3.3)."
      />
    </div>
  );
}
