"use client";

import { useState } from "react";
import { updateProfileAction } from "@/app/actions";

export function ProfileEditButton({ name, email, company }: { name: string; email: string; company: string | null }) {
  const [open, setOpen] = useState(false);

  return <>
    <button type="button" className="btn btn-ghost px-3 py-2 text-xs" onClick={() => setOpen(true)}>Edit profile</button>
    {open && <div className="modal-backdrop" role="presentation">
      <section className="delete-modal max-w-lg" role="dialog" aria-modal="true" aria-labelledby="edit-profile-title">
        <p className="eyebrow">Account</p>
        <h2 id="edit-profile-title" className="display mt-2 text-2xl">Edit profile</h2>
        <form action={updateProfileAction} className="mt-5 space-y-3">
          <label className="block"><span className="spec text-ink-soft">Name</span><input name="name" defaultValue={name} required minLength={2} className="input mt-1" /></label>
          <label className="block"><span className="spec text-ink-soft">Email</span><input name="email" type="email" defaultValue={email} required className="input mt-1" /></label>
          <label className="block"><span className="spec text-ink-soft">Club / company</span><input name="company" defaultValue={company ?? ""} className="input mt-1" /></label>
          <label className="block"><span className="spec text-ink-soft">New password</span><input name="password" type="password" minLength={8} autoComplete="new-password" className="input mt-1" placeholder="Leave blank to keep current password" /></label>
          <div className="flex flex-wrap justify-end gap-2 pt-2">
            <button type="button" className="btn btn-ghost" onClick={() => setOpen(false)}>Cancel</button>
            <button type="submit" className="btn btn-primary">Save changes</button>
          </div>
        </form>
      </section>
    </div>}
  </>;
}
