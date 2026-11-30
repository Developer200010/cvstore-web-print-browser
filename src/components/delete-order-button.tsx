"use client";

import { useState } from "react";
import { useFormStatus } from "react-dom";

function SubmitDeleteOrder() {
  const { pending } = useFormStatus();
  if (pending) return <div className="delete-progress" role="status" aria-live="polite"><div className="delete-progress-track"><div className="delete-progress-bar" /></div><p className="mt-2 spec text-accent-deep">Removing order and related files…</p></div>;
  return <button className="btn btn-danger" type="submit">Delete order</button>;
}

export function DeleteOrderButton({ orderId, orderNumber, productName, action }: { orderId: number; orderNumber: string; productName: string; action: (formData: FormData) => void }) {
  const [open, setOpen] = useState(false);
  return <>
    <button type="button" className="btn btn-ghost px-3 py-1.5 text-xs text-accent-deep" onClick={() => setOpen(true)}>Delete</button>
    {open && <div className="modal-backdrop" role="presentation"><section className="delete-modal" role="dialog" aria-modal="true" aria-labelledby={`delete-order-${orderId}`}>
      <p className="eyebrow text-accent-deep">Permanent action</p>
      <h2 id={`delete-order-${orderId}`} className="display mt-2 text-2xl">Remove this order?</h2>
      <p className="mt-3 text-sm text-ink-soft">This will remove <strong className="text-ink">{orderNumber}</strong> — {productName} from your account.</p>
      <div className="mt-4 rounded border border-accent/30 bg-accent/10 p-3 text-sm text-accent-deep">Orders can only be removed before production. The order history, proofs, and related files will no longer be available in your account.</div>
      <form action={action} className="mt-5"><input type="hidden" name="orderId" value={orderId} /><div className="flex flex-wrap justify-end gap-2"><button type="button" className="btn btn-ghost" onClick={() => setOpen(false)}>Cancel</button><SubmitDeleteOrder /></div></form>
    </section></div>}
  </>;
}
