import { cn } from "../lib/cn";

export interface EmptyStateProps {
  title: string;
  description?: string;
  action?: React.ReactNode;
  className?: string;
}

// ERD-CROSSCUTTING.md FR-XC-001: "purposeful copy naming what would
// appear and the action that creates it — never a blank region." This
// is that state, deliberately plain — the copy is what does the work.
export function EmptyState({ title, description, action, className }: EmptyStateProps) {
  return (
    <div className={cn("flex flex-col items-center gap-2 px-6 py-12 text-center", className)}>
      <p className="text-base font-medium text-[var(--text)] [font-family:var(--font-body)]">{title}</p>
      {description && <p className="text-sm text-[var(--text)] opacity-70">{description}</p>}
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}
