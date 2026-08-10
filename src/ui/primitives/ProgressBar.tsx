import { Progress } from "radix-ui";
import { cn } from "../lib/cn";

export interface ProgressBarProps {
  value: number;
  max?: number;
  label: string;
  className?: string;
}

// `label` is required, not optional — V5's "5 of 7 checks complete"
// progress bar is exactly this pattern, and a progress bar with no
// accessible name is meaningless to a screen reader.
export function ProgressBar({ value, max = 100, label, className }: ProgressBarProps) {
  return (
    <Progress.Root
      value={value}
      max={max}
      aria-label={label}
      className={cn("relative h-2 w-full overflow-hidden rounded-full bg-[var(--hairline)]", className)}
    >
      <Progress.Indicator
        className="h-full bg-[var(--accent)] transition-transform duration-300"
        style={{ transform: `translateX(-${100 - (value / max) * 100}%)` }}
      />
    </Progress.Root>
  );
}
