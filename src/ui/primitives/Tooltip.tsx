import { Tooltip as RadixTooltip } from "radix-ui";
import { cn } from "../lib/cn";

export const TooltipProvider = RadixTooltip.Provider;

export interface TooltipProps {
  content: string;
  children: React.ReactNode;
  className?: string;
}

// Radix's Tooltip already fires on keyboard focus, not only hover —
// the reason to reach for it instead of a hand-rolled title attribute
// (which is mouse-only and inconsistently read by screen readers).
export function Tooltip({ content, children, className }: TooltipProps) {
  return (
    <RadixTooltip.Root>
      <RadixTooltip.Trigger asChild>{children}</RadixTooltip.Trigger>
      <RadixTooltip.Portal>
        <RadixTooltip.Content
          sideOffset={6}
          className={cn(
            "z-50 rounded-[calc(var(--radius)/2)] bg-[var(--dark-surface,var(--text))] px-2.5 py-1.5",
            "text-xs text-[var(--dark-chip-text,var(--surface))] [font-family:var(--font-body)] shadow-md",
            className,
          )}
        >
          {content}
          <RadixTooltip.Arrow className="fill-[var(--dark-surface,var(--text))]" />
        </RadixTooltip.Content>
      </RadixTooltip.Portal>
    </RadixTooltip.Root>
  );
}
