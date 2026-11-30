"use client";

import { useState } from "react";
import { useFormStatus } from "react-dom";

function ConfirmReorderButton() {
  const { pending } = useFormStatus();
  return (
    <button className="btn btn-dark" type="submit" disabled={pending} aria-busy={pending}>
      {pending ? "Placing reorder…" : "Confirm reorder"}
    </button>
  );
}

export function ReorderButton({
  orderId,
  orderNumber,
  productName,
  action,
}: {
  orderId: number;
  orderNumber: string;
  productName: string;
  action: (formData: FormData) => void;
}) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button type="button" className="btn btn-dark px-3 py-1.5 text-xs" onClick={() => setOpen(true)}>
        Reorder
      </button>
      {open && (
        <div className="modal-backdrop" role="presentation">
          <section className="delete-modal" role="dialog" aria-modal="true" aria-labelledby={`reorder-${orderId}`}>
            <p className="eyebrow">Repeat job</p>
            <h2 id={`reorder-${orderId}`} className="display mt-2 text-2xl">Confirm this reorder?</h2>
            <p className="mt-3 text-sm text-ink-soft">
              This will create a new <strong className="text-ink">{productName}</strong> order based on {orderNumber}.
              It will go directly to production using the approved artwork.
            </p>
            <form action={action} className="mt-5">
              <input type="hidden" name="orderId" value={orderId} />
              <div className="flex flex-wrap justify-end gap-2">
                <button type="button" className="btn btn-ghost" onClick={() => setOpen(false)} disabled={false}>
                  Cancel
                </button>
                <ConfirmReorderButton />
              </div>
            </form>
          </section>
        </div>
      )}
    </>
  );
}
