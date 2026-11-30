"use client";

import { useState } from "react";
import { useFormStatus } from "react-dom";

function DeleteProgress() {
  const { pending } = useFormStatus();
  if (!pending) return <button className="btn btn-danger w-full" type="submit">Delete user and all data</button>;
  return <div className="delete-progress" role="status" aria-live="polite"><div className="delete-progress-track"><div className="delete-progress-bar" /></div><p className="mt-2 spec text-accent-deep">Deleting account, orders, files, and history…</p></div>;
}

export function DeleteUserButton({ userId, name, email, action }: { userId: number; name: string; email: string; action: (formData: FormData) => void }) {
  const [open, setOpen] = useState(false);
  return <>
    <button type="button" className="btn btn-danger px-2 py-1 text-xs" onClick={() => setOpen(true)}>Delete</button>
    {open && <div className="modal-backdrop" role="presentation"><section className="delete-modal" role="dialog" aria-modal="true" aria-labelledby={`delete-user-${userId}`}>
      <p className="eyebrow text-accent-deep">Permanent action</p>
      <h2 id={`delete-user-${userId}`} className="display mt-2 text-2xl">Delete this user?</h2>
      <p className="mt-3 text-sm text-ink-soft">You are about to permanently delete <strong className="text-ink">{name}</strong> ({email}).</p>
      <div className="mt-4 rounded border border-accent/30 bg-accent/10 p-3 text-sm text-accent-deep"><strong>This cannot be undone.</strong><br />All orders, proofs, designs, notifications, uploaded artwork, and print-ready files belonging to this user will be deleted.</div>
      <form action={action} className="mt-5">
        <input type="hidden" name="userId" value={userId} />
        <div className="flex flex-wrap justify-end gap-2"><button type="button" className="btn btn-ghost" onClick={() => setOpen(false)}>Cancel</button><DeleteProgress /></div>
      </form>
    </section></div>}
  </>;
}
