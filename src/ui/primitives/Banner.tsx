import { cn } from "../lib/cn";

export type BannerTone = "info" | "attention";

export interface BannerProps {
  tone?: BannerTone;
  children: React.ReactNode;
  className?: string;
}

const TONE_CLASSES: Record<BannerTone, string> = {
  info: "bg-[var(--tone-progress-bg)] text-[var(--tone-progress-text)] border-[var(--tone-progress-border,transparent)]",
  attention: "bg-[var(--tone-attention-bg)] text-[var(--tone-attention-text)]",
};

// Used for the demo-environment banner (T-0.16), non-dismissible
// pre-verification notices (V6), and the offline/degraded state
// (FR-XC-001) — role="status" so assistive tech announces it without
// stealing focus, matching its non-blocking, always-visible nature.
export function Banner({ tone = "info", children, className }: BannerProps) {
  return (
    <div
      role="status"
      className={cn(
        "flex items-center gap-2 border px-4 py-3 text-sm [font-family:var(--font-body)]",
        TONE_CLASSES[tone],
        className,
      )}
    >
      {children}
    </div>
  );
}
