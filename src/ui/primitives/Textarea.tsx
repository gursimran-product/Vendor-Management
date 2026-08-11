import { forwardRef } from "react";
import { cn } from "../lib/cn";

export const Textarea = forwardRef<HTMLTextAreaElement, React.TextareaHTMLAttributes<HTMLTextAreaElement>>(
  ({ className, ...props }, ref) => (
    <textarea
      ref={ref}
      className={cn(
        "min-h-28 w-full rounded-[var(--radius)] border border-[var(--hairline)] bg-[var(--surface)] px-3 py-2",
        "text-base text-[var(--text)] [font-family:var(--font-body)] placeholder:opacity-50",
        "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]",
        "disabled:opacity-50 disabled:pointer-events-none",
        "aria-[invalid=true]:border-[var(--accent-ink)]",
        className,
      )}
      {...props}
    />
  ),
);
Textarea.displayName = "Textarea";
