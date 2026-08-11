import { DropdownMenu as RadixDropdownMenu } from "radix-ui";
import { cn } from "../lib/cn";

export const DropdownMenu = RadixDropdownMenu.Root;
export const DropdownMenuTrigger = RadixDropdownMenu.Trigger;

export function DropdownMenuContent({ className, ...props }: React.ComponentPropsWithoutRef<typeof RadixDropdownMenu.Content>) {
  return (
    <RadixDropdownMenu.Portal>
      <RadixDropdownMenu.Content
        align="end"
        sideOffset={8}
        className={cn(
          "z-50 min-w-[200px] rounded-[var(--radius)] border border-[var(--hairline)] bg-[var(--surface)] p-1.5 shadow-lg",
          "data-[state=open]:animate-in data-[state=open]:fade-in data-[state=closed]:animate-out data-[state=closed]:fade-out",
          className,
        )}
        {...props}
      />
    </RadixDropdownMenu.Portal>
  );
}

export function DropdownMenuItem({ className, ...props }: React.ComponentPropsWithoutRef<typeof RadixDropdownMenu.Item>) {
  return (
    <RadixDropdownMenu.Item
      className={cn(
        "flex min-h-9 cursor-pointer items-center rounded-[var(--radius)] px-3 text-sm text-[var(--text)] outline-none",
        "data-[highlighted]:bg-[var(--bg)]",
        className,
      )}
      {...props}
    />
  );
}

export function DropdownMenuLabel({ className, ...props }: React.ComponentPropsWithoutRef<typeof RadixDropdownMenu.Label>) {
  return <RadixDropdownMenu.Label className={cn("truncate px-3 py-2 text-xs text-[var(--text)] opacity-55", className)} {...props} />;
}

export function DropdownMenuSeparator({ className, ...props }: React.ComponentPropsWithoutRef<typeof RadixDropdownMenu.Separator>) {
  return <RadixDropdownMenu.Separator className={cn("my-1 h-px bg-[var(--hairline)]", className)} {...props} />;
}
