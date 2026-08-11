import { cn } from "../lib/cn";

// Branded loading state — replaces plain "Loading…" text on any
// buyer-facing page or Suspense fallback. Pure CSS custom properties
// (no theme branching, per ARCHITECTURE.md §19.3), so it reads as
// vendor Industry or buyer Editorial automatically from data-theme.
export function TrustBridgeLoader({ className, label }: { className?: string; label?: string }) {
  return (
    <div role="status" aria-live="polite" className={cn("flex flex-col items-center justify-center gap-3 py-16", className)}>
      <span className="relative flex size-9 items-center justify-center">
        <span className="absolute inset-0 animate-spin rounded-full border-2 border-[var(--accent-tint)] border-t-[var(--accent)]" />
      </span>
      <span className="[font-family:var(--font-display)] text-sm font-bold tracking-wide text-[var(--text)] opacity-60">
        TrustBridge{label ? ` · ${label}` : ""}
      </span>
    </div>
  );
}
