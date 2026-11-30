"use client";

import { useState } from "react";
import { useFormStatus } from "react-dom";
import { signOutAction } from "@/app/actions";

function LogoutSubmitButton() {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className="btn btn-danger" disabled={pending}>
      {pending ? "Signing out…" : "Yes, sign out"}
    </button>
  );
}

export function AdminLogoutButton() {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button type="button" className="btn btn-ghost mt-3 w-full px-2 py-2 text-xs" onClick={() => setOpen(true)}>
        Log out
      </button>
      {open && (
        <div className="modal-backdrop" role="presentation">
          <section className="delete-modal" role="dialog" aria-modal="true" aria-labelledby="admin-logout-title">
            <p className="eyebrow">Account</p>
            <h2 id="admin-logout-title" className="display mt-2 text-2xl">Log out of admin studio?</h2>
            <p className="mt-3 text-sm text-ink-soft">You will be signed out and returned to the sign-in page.</p>
            <form action={signOutAction} className="mt-5">
              <div className="flex flex-wrap justify-end gap-2">
                <button type="button" className="btn btn-ghost" onClick={() => setOpen(false)}>Cancel</button>
                <LogoutSubmitButton />
              </div>
            </form>
          </section>
        </div>
      )}
    </>
  );
}
