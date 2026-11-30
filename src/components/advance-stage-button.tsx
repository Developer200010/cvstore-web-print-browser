"use client";

import { useFormStatus } from "react-dom";

export function AdvanceStageButton({ label }: { label: string }) {
  const { pending } = useFormStatus();

  return (
    <button className="btn btn-primary w-full" disabled={pending} aria-busy={pending}>
      {pending ? "Updating status, please wait…" : label}
    </button>
  );
}
