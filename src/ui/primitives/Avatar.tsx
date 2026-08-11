import { Avatar as RadixAvatar } from "radix-ui";
import { cn } from "../lib/cn";

export interface AvatarProps {
  src?: string | null;
  name: string;
  size?: "sm" | "md";
  className?: string;
}

function initials(name: string): string {
  const parts = name.trim().split(/\s+/);
  const first = parts[0]?.[0] ?? "";
  const last = parts.length > 1 ? (parts[parts.length - 1]?.[0] ?? "") : "";
  return (first + last).toUpperCase();
}

export function Avatar({ src, name, size = "md", className }: AvatarProps) {
  return (
    <RadixAvatar.Root
      className={cn(
        "inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-[var(--accent-tint,var(--hairline))]",
        size === "sm" ? "size-8 text-xs" : "size-10 text-sm",
        className,
      )}
    >
      <RadixAvatar.Image src={src ?? undefined} alt="" className="size-full object-cover" />
      <RadixAvatar.Fallback
        className="flex size-full items-center justify-center font-medium text-[var(--accent-ink,var(--text))] [font-family:var(--font-body)]"
        delayMs={src ? 200 : 0}
      >
        {initials(name)}
      </RadixAvatar.Fallback>
    </RadixAvatar.Root>
  );
}
