import { Dialog } from "radix-ui";
import { cn } from "../lib/cn";

export const Modal = Dialog.Root;
export const ModalTrigger = Dialog.Trigger;
export const ModalClose = Dialog.Close;

export interface ModalContentProps extends React.ComponentPropsWithoutRef<typeof Dialog.Content> {
  title: string;
  description?: string;
}

// ARCHITECTURE.md §20.2: "Modals → full-screen sheet below sm; centred
// dialog above." One component, one breakpoint change in CSS — not two
// implementations. Dialog.Title is required by Radix for a11y even when
// visually redundant with surrounding content; pass description="" to
// suppress the Description (Radix warns, doesn't fail, if omitted).
export function ModalContent({ title, description, className, children, ...props }: ModalContentProps) {
  return (
    <Dialog.Portal>
      <Dialog.Overlay className="fixed inset-0 bg-black/40 data-[state=open]:animate-in data-[state=open]:fade-in" />
      <Dialog.Content
        className={cn(
          "fixed inset-x-0 bottom-0 z-50 flex max-h-[90dvh] flex-col gap-4 overflow-y-auto",
          "bg-[var(--surface)] p-6 sm:inset-x-auto sm:left-1/2 sm:top-1/2 sm:bottom-auto sm:max-h-[85vh] sm:w-full sm:max-w-lg",
          "sm:-translate-x-1/2 sm:-translate-y-1/2",
          "rounded-t-[var(--radius)] sm:rounded-[var(--radius)]",
          "focus-visible:outline-none",
          className,
        )}
        {...props}
      >
        <Dialog.Title className="text-xl font-semibold text-[var(--text)] [font-family:var(--font-display)]">
          {title}
        </Dialog.Title>
        {description ? (
          <Dialog.Description className="text-sm text-[var(--text)] opacity-80">{description}</Dialog.Description>
        ) : (
          <Dialog.Description className="sr-only">{title}</Dialog.Description>
        )}
        {children}
      </Dialog.Content>
    </Dialog.Portal>
  );
}
