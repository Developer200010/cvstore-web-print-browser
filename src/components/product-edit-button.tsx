"use client";

import { useState } from "react";
import { useFormStatus } from "react-dom";

type ProductEditorData = {
  slug: string; name: string; division: string; tagline: string; description: string;
  basePrice: number; minQty: number; qtyStep: number; baseWidthMm: number; baseHeightMm: number;
  printMarginMm: number; bleedMm: number; dpi: number; variableData: boolean; turnaround: string; tint: string;
};

function SaveButton() {
  const { pending } = useFormStatus();
  return <button className="btn btn-primary" disabled={pending}>{pending ? "Saving…" : "Save changes"}</button>;
}

export function ProductEditButton({ product, action }: { product: ProductEditorData; action: (formData: FormData) => void }) {
  const [open, setOpen] = useState(false);
  return <div className="contents">
    <button type="button" className="btn btn-dark px-2 py-1.5 text-xs" onClick={() => setOpen(true)}>View</button>
    {open && <div className="modal-backdrop" role="presentation"><section className="delete-modal max-h-[90vh] max-w-2xl overflow-y-auto" role="dialog" aria-modal="true" aria-labelledby={`edit-${product.slug}`}>
      <p className="eyebrow">Catalogue editor</p>
      <h2 id={`edit-${product.slug}`} className="display mt-2 text-2xl">Edit {product.name}</h2>
      <form action={action} className="mt-5 space-y-3">
        <input type="hidden" name="slug" value={product.slug} />
        <div className="grid gap-3 sm:grid-cols-2">
          <label><span className="spec text-ink-soft">Product name</span><input name="name" defaultValue={product.name} className="input mt-1" required /></label>
          <label><span className="spec text-ink-soft">Division</span><input name="division" defaultValue={product.division} className="input mt-1" required /></label>
          <label className="sm:col-span-2"><span className="spec text-ink-soft">Tagline</span><input name="tagline" defaultValue={product.tagline} className="input mt-1" required /></label>
          <label className="sm:col-span-2"><span className="spec text-ink-soft">Description</span><textarea name="description" defaultValue={product.description} className="input mt-1 min-h-24" required /></label>
          <label><span className="spec text-ink-soft">Base price (paise)</span><input name="basePrice" type="number" min="0" defaultValue={product.basePrice} className="input mt-1" required /></label>
          <label><span className="spec text-ink-soft">Minimum quantity</span><input name="minQty" type="number" min="1" defaultValue={product.minQty} className="input mt-1" required /></label>
          <label><span className="spec text-ink-soft">Quantity step</span><input name="qtyStep" type="number" min="1" defaultValue={product.qtyStep} className="input mt-1" required /></label>
          <label><span className="spec text-ink-soft">Turnaround</span><input name="turnaround" defaultValue={product.turnaround} className="input mt-1" required /></label>
          <label><span className="spec text-ink-soft">Template width (mm)</span><input name="baseWidthMm" type="number" min="1" step="0.1" defaultValue={product.baseWidthMm} className="input mt-1" required /></label>
          <label><span className="spec text-ink-soft">Template height (mm)</span><input name="baseHeightMm" type="number" min="1" step="0.1" defaultValue={product.baseHeightMm} className="input mt-1" required /></label>
          <label><span className="spec text-ink-soft">Print margin (mm)</span><input name="printMarginMm" type="number" min="0" step="0.1" defaultValue={product.printMarginMm} className="input mt-1" required /></label>
          <label><span className="spec text-ink-soft">Bleed (mm)</span><input name="bleedMm" type="number" min="0" step="0.1" defaultValue={product.bleedMm} className="input mt-1" required /></label>
          <label><span className="spec text-ink-soft">DPI</span><input name="dpi" type="number" min="72" defaultValue={product.dpi} className="input mt-1" required /></label>
          <label><span className="spec text-ink-soft">Accent colour</span><input name="tint" defaultValue={product.tint} className="input mt-1" required /></label>
        </div>
        <label className="flex items-center gap-2 text-sm"><input name="variableData" type="checkbox" defaultChecked={product.variableData} /> Supports variable data</label>
        <div className="flex justify-end gap-2 pt-2"><button type="button" className="btn btn-ghost" onClick={() => setOpen(false)}>Cancel</button><SaveButton /></div>
      </form>
    </section></div>}
  </div>;
}
