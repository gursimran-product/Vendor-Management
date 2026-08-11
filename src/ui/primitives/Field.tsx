import { Label } from "radix-ui";
import { cn } from "../lib/cn";

export interface FieldProps {
  label: string;
  htmlFor: string;
  description?: string;
  error?: string;
  required?: boolean;
  children: React.ReactNode;
  className?: string;
}

// Wraps any input-shaped child with a label, optional description, and
// error text — associates them via aria-describedby so the pairing
// survives to assistive tech, not just visually.
export function Field({ label, htmlFor, description, error, required, children, className }: FieldProps) {
  const descriptionId = description ? `${htmlFor}-description` : undefined;
  const errorId = error ? `${htmlFor}-error` : undefined;

  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <Label.Root htmlFor={htmlFor} className="text-sm font-medium text-[var(--text)] [font-family:var(--font-body)]">
        {label}
        {required && (
          <span aria-hidden="true" className="text-[var(--accent-ink)]">
            {" "}
            *
          </span>
        )}
      </Label.Root>
      {description && (
        <p id={descriptionId} className="text-sm text-[var(--muted-text,var(--text))] opacity-80">
          {description}
        </p>
      )}
      {children}
      {error && (
        <p id={errorId} role="alert" className="text-sm text-[var(--accent-ink)]">
          {error}
        </p>
      )}
    </div>
  );
}
