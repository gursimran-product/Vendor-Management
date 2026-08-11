"use client";

import { useId, useRef, useState } from "react";
import { cn } from "../lib/cn";
import { Button } from "./Button";

export interface FileDropProps {
  onFiles: (files: File[]) => void;
  accept?: string;
  multiple?: boolean;
  label: string;
  hint?: string;
  className?: string;
}

// ARCHITECTURE.md §19.4: "the file-drop zones have keyboard-accessible
// fallback buttons" — drag-and-drop is never the only way in. The
// visible <Button> triggers the same hidden <input type="file"> that
// the drop zone's onDrop also feeds, so keyboard/screen-reader users
// and pointer/drag users end up at the identical code path.
export function FileDrop({ onFiles, accept, multiple, label, hint, className }: FileDropProps) {
  const [isDragging, setIsDragging] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const inputId = useId();

  return (
    <div
      className={cn(
        "flex flex-col items-center gap-3 rounded-[var(--radius)] border-2 border-dashed p-8 text-center",
        isDragging ? "border-[var(--accent)] bg-[var(--accent-tint,var(--surface))]" : "border-[var(--hairline)]",
        className,
      )}
      onDragOver={(event) => {
        event.preventDefault();
        setIsDragging(true);
      }}
      onDragLeave={() => setIsDragging(false)}
      onDrop={(event) => {
        event.preventDefault();
        setIsDragging(false);
        onFiles(Array.from(event.dataTransfer.files));
      }}
    >
      <p className="text-sm text-[var(--text)] [font-family:var(--font-body)]">{label}</p>
      {hint && <p className="text-xs text-[var(--text)] opacity-60">{hint}</p>}
      <input
        ref={inputRef}
        id={inputId}
        type="file"
        accept={accept}
        multiple={multiple}
        className="sr-only"
        onChange={(event) => {
          if (event.target.files) onFiles(Array.from(event.target.files));
        }}
      />
      <Button type="button" variant="secondary" size="sm" onClick={() => inputRef.current?.click()}>
        Choose file{multiple ? "s" : ""}
      </Button>
    </div>
  );
}
