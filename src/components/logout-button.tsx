"use client";

import { useState } from "react";
import { useFormStatus } from "react-dom";
import { signOutAction } from "@/app/actions";

function LogoutSubmitButton() {
  const { pending } = useFormStatus();
  return <button type="submit" className="btn btn-danger" disabled={pending}>{pending ? "Signing out…" : "Yes, sign out"}</button>;
}

export function LogoutButton() {
  const [open, setOpen] = useState(false);

  return <>
    <button type="button" className="btn btn-ghost px-3 py-2" aria-label="Log out" title="Log out" onClick={() => setOpen(true)}>
      <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <path d="M10 4H5.8A1.8 1.8 0 0 0 4 5.8v12.4A1.8 1.8 0 0 0 5.8 20H10" />
        <path d="M13 8l4 4-4 4M17 12H9" />
      </svg>
    </button>
    {open && <div className="modal-backdrop" role="presentation">
      <section className="delete-modal" role="dialog" aria-modal="true" aria-labelledby="logout-title">
        <p className="eyebrow">Account</p>
        <h2 id="logout-title" className="display mt-2 text-2xl">Log out?</h2>
        <p className="mt-3 text-sm text-ink-soft">Are you sure you want to log out of your account?</p>
        <form action={signOutAction} className="mt-5">
          <div className="flex flex-wrap justify-end gap-2">
            <button type="button" className="btn btn-ghost" onClick={() => setOpen(false)}>Cancel</button>
            <LogoutSubmitButton />
          </div>
        </form>
      </section>
    </div>}
  </>;
}
