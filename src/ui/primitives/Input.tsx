import { forwardRef } from "react";
import { cn } from "../lib/cn";

export const Input = forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(
  ({ className, ...props }, ref) => (
    <input
      ref={ref}
      className={cn(
        "h-11 w-full rounded-[var(--radius)] border border-[var(--hairline)] bg-[var(--surface)] px-3",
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
Input.displayName = "Input";
