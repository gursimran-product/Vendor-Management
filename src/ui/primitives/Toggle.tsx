import { Switch } from "radix-ui";
import { cn } from "../lib/cn";

export type ToggleProps = React.ComponentPropsWithoutRef<typeof Switch.Root>;

// A switch, not the Radix "Toggle" (button-pressed) primitive — this is
// what V10's notification toggles and similar on/off settings use.
export function Toggle({ className, ...props }: ToggleProps) {
  return (
    <Switch.Root
      className={cn(
        "relative h-6 w-10 shrink-0 rounded-full bg-[var(--hairline)] transition-colors",
        "data-[state=checked]:bg-[var(--accent)]",
        "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]",
        "disabled:opacity-50 disabled:pointer-events-none",
        className,
      )}
      {...props}
    >
      <Switch.Thumb className="block size-5 translate-x-0.5 rounded-full bg-[var(--surface)] transition-transform data-[state=checked]:translate-x-[18px]" />
    </Switch.Root>
  );
}
