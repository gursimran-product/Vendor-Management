import { statusTone, type StatusValue } from "../status-tone";
import { cn } from "../lib/cn";

export interface StatusChipProps {
  status: StatusValue;
  label: string;
  className?: string;
}

// ERD.md §2.7: tone comes from a single function, never a hardcoded
// per-status colour — the vendor/buyer/admin renderings of one status
// can never visually disagree. Never colour alone (NFR-A11Y): the label
// text is the source of truth, tone is a reinforcing cue only.
//
// Every visual value below is a --tone-*-bg/text/border custom property
// that each theme file defines for itself (src/ui/themes/*.css) — this
// component only ever reads the generic name, never branches on which
// theme is active, even though industry and editorial render each tone
// genuinely differently (a filled chip vs. an outlined one, etc.).
export function StatusChip({ status, label, className }: StatusChipProps) {
  const tone = statusTone(status);
  return (
    <span
      data-tone={tone}
      className={cn(
        "inline-flex items-center rounded-[var(--radius-pill,var(--radius))] px-2.5 py-1 text-sm font-medium [font-family:var(--font-body)]",
        "bg-[var(--tone-bg)] text-[var(--tone-text)] border border-[var(--tone-border,transparent)]",
        className,
      )}
      style={
        {
          "--tone-bg": `var(--tone-${tone}-bg)`,
          "--tone-text": `var(--tone-${tone}-text)`,
          "--tone-border": `var(--tone-${tone}-border, transparent)`,
        } as React.CSSProperties
      }
    >
      {label}
    </span>
  );
}
