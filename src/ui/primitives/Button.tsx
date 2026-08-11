import { forwardRef } from "react";
import { Slot } from "radix-ui";
import { cn } from "../lib/cn";

export type ButtonVariant = "primary" | "secondary" | "ghost";
export type ButtonSize = "sm" | "md";

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  asChild?: boolean;
}

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary: "bg-[var(--accent)] text-[var(--surface)] hover:opacity-90",
  secondary:
    "bg-transparent text-[var(--text)] border border-[var(--hairline)] hover:bg-[var(--surface)]",
  ghost: "bg-transparent text-[var(--accent-ink)] hover:bg-[var(--surface)]",
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: "h-9 px-3 text-sm",
  md: "h-11 px-5 text-base",
};

// Token-driven, both themes: --radius is 0 in industry (square corners)
// and 12px in editorial with --radius-pill available for pill buttons —
// no component-level theme branch, the CSS variable does the work.
export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = "primary", size = "md", asChild, ...props }, ref) => {
    const Comp = asChild ? Slot.Root : "button";
    return (
      <Comp
        ref={ref}
        className={cn(
          "inline-flex items-center justify-center gap-2 [font-family:var(--font-body)] font-medium transition-colors",
          "rounded-[var(--radius-pill,var(--radius))]",
          "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]",
          "disabled:opacity-50 disabled:pointer-events-none",
          VARIANT_CLASSES[variant],
          SIZE_CLASSES[size],
          className,
        )}
        {...props}
      />
    );
  },
);
Button.displayName = "Button";
