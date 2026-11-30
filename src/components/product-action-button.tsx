"use client";

import { useFormStatus } from "react-dom";

export function ProductActionButton({ active }: { active: boolean }) {
  const { pending } = useFormStatus();
  return (
    <button className="btn btn-ghost w-full px-2 py-1.5 text-xs" disabled={pending}>
      {pending ? "Please wait…" : active ? "Hide from storefront" : "Publish"}
    </button>
  );
}

export function ProductPhotoButton() {
  const { pending } = useFormStatus();
  return (
    <button className="btn btn-ghost px-2 py-1.5 text-xs" disabled={pending}>
      {pending ? "Uploading…" : "Change photo"}
    </button>
  );
}
