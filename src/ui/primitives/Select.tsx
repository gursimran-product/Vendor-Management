import { Select as RadixSelect } from "radix-ui";
import { cn } from "../lib/cn";

export interface SelectOption {
  value: string;
  label: string;
}

export interface SelectProps {
  options: SelectOption[];
  value?: string;
  onValueChange?: (value: string) => void;
  placeholder?: string;
  disabled?: boolean;
  id?: string;
  "aria-invalid"?: boolean;
}

export function Select({ options, value, onValueChange, placeholder, disabled, id, ...aria }: SelectProps) {
  return (
    <RadixSelect.Root value={value} onValueChange={onValueChange} disabled={disabled}>
      <RadixSelect.Trigger
        id={id}
        {...aria}
        className={cn(
          "flex h-11 w-full items-center justify-between gap-2 rounded-[var(--radius)]",
          "border border-[var(--hairline)] bg-[var(--surface)] px-3 text-base text-[var(--text)] [font-family:var(--font-body)]",
          "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]",
          "disabled:opacity-50 disabled:pointer-events-none",
          "aria-[invalid=true]:border-[var(--accent-ink)]",
        )}
      >
        <RadixSelect.Value placeholder={placeholder} />
        <RadixSelect.Icon aria-hidden="true">
          <svg width="12" height="8" viewBox="0 0 12 8" fill="none">
            <path d="M1 1.5l5 5 5-5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </RadixSelect.Icon>
      </RadixSelect.Trigger>
      <RadixSelect.Portal>
        <RadixSelect.Content
          className="overflow-hidden rounded-[var(--radius)] border border-[var(--hairline)] bg-[var(--surface)] shadow-lg"
          position="popper"
          sideOffset={4}
        >
          <RadixSelect.Viewport className="p-1">
            {options.map((option) => (
              <RadixSelect.Item
                key={option.value}
                value={option.value}
                className={cn(
                  "relative flex cursor-pointer select-none items-center rounded-[calc(var(--radius)/2)] px-3 py-2 text-base",
                  "text-[var(--text)] [font-family:var(--font-body)] outline-none",
                  "data-[highlighted]:bg-[var(--accent-tint,var(--surface))]",
                  "data-[disabled]:opacity-50 data-[disabled]:pointer-events-none",
                )}
              >
                <RadixSelect.ItemText>{option.label}</RadixSelect.ItemText>
              </RadixSelect.Item>
            ))}
          </RadixSelect.Viewport>
        </RadixSelect.Content>
      </RadixSelect.Portal>
    </RadixSelect.Root>
  );
}
