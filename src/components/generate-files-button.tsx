"use client";

import { useFormStatus } from "react-dom";

export function GenerateFilesButton({ disabled = false }: { disabled?: boolean }) {
  const { pending } = useFormStatus();
  const isDisabled = disabled || pending;

  return (
    <button className="btn btn-primary" disabled={isDisabled} aria-busy={pending}>
      {pending ? "Generating files, please wait…" : "Generate production files"}
    </button>
  );
}
