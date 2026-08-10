import { cn } from "../lib/cn";

// ERD-CROSSCUTTING.md FR-XC-001: "skeleton matching final layout
// dimensions to avoid layout shift — never a bare spinner." Callers set
// width/height via className to match whatever it's standing in for.
export function Skeleton({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      aria-hidden="true"
      className={cn("animate-pulse rounded-[var(--radius)] bg-[var(--hairline)]", className)}
      {...props}
    />
  );
}
