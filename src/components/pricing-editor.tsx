"use client";

import { useState } from "react";
import { useFormStatus } from "react-dom";
import { DIVISIONS, type PricingConfig, type ProductDefinition } from "@/lib/catalog";

function SaveButton() {
  const { pending } = useFormStatus();
  return <button className="btn btn-primary" disabled={pending}>{pending ? "Saving…" : "Save pricing"}</button>;
}

type TierDraft = { minQty: string; pct: string };

export function PricingEditor({ pricing, products, action }: { pricing: PricingConfig; products: ProductDefinition[]; action: (data: FormData) => void }) {
  const [tiers, setTiers] = useState<TierDraft[]>(() => pricing.volumeTiers.map((tier) => ({ minQty: String(tier.minQty), pct: (tier.pct * 100).toFixed(2) })));
  const [selectedDivision, setSelectedDivision] = useState(products[0]?.division ?? "");
  const [selected, setSelected] = useState(products[0]?.slug ?? "");
  const product = products.find((item) => item.slug === selected) ?? products[0];
  const divisionProducts = products.filter((item) => item.division === selectedDivision);
  const [base, setBase] = useState(product ? (product.basePrice / 100).toFixed(2) : "0.00");
  const [exponent, setExponent] = useState(String(product?.areaExponent ?? 1));
  const [materials, setMaterials] = useState<Record<string, string>>(() => Object.fromEntries((product?.materials ?? []).map((item) => [item.id, String(item.factor)])));
  function applyProduct(next: ProductDefinition) {
    setSelectedDivision(next.division);
    setSelected(next.slug);
    setBase((next.basePrice / 100).toFixed(2));
    setExponent(String(next.areaExponent));
    setMaterials(Object.fromEntries(next.materials.map((item) => [item.id, String(item.factor)])));
  }
  function selectDivision(division: string) {
    const next = products.find((item) => item.division === division);
    if (next) applyProduct(next);
  }
  function selectProduct(slug: string) {
    const next = products.find((item) => item.slug === slug) ?? products[0];
    if (next) applyProduct(next);
  }
  return <form action={action} className="space-y-6">
    <input type="hidden" name="tiers" value={JSON.stringify(tiers.map((tier) => ({ minQty: Number(tier.minQty), pct: Number(tier.pct) / 100 })))} />
    <section className="card p-5">
      <p className="eyebrow">Global rules</p>
      <h2 className="mt-1 text-lg font-semibold">Currency, GST and volume discounts</h2>
      <div className="mt-4 grid gap-3 sm:grid-cols-[180px_1fr]">
        <label><span className="spec text-ink-soft">Currency</span><input className="input mt-1 bg-stone-100" value="INR (₹)" readOnly /></label>
        <label><span className="spec text-ink-soft">GST / tax rate (%)</span><input className="input mt-1" name="vatRate" type="number" min="0" max="100" step="0.01" defaultValue={(pricing.vatRate * 100).toFixed(2)} required /></label>
      </div>
      <div className="mt-5 space-y-2">
        {tiers.map((tier, index) => <div className="grid grid-cols-[1fr_1fr_auto] gap-2" key={index}>
          <label><span className="spec text-ink-soft">Minimum units</span><input className="input mt-1" type="number" min="1" value={tier.minQty} onChange={(e) => setTiers((all) => all.map((item, i) => i === index ? { ...item, minQty: e.target.value } : item))} /></label>
          <label><span className="spec text-ink-soft">Discount (%)</span><input className="input mt-1" type="number" min="0" max="100" step="0.01" value={tier.pct} onChange={(e) => setTiers((all) => all.map((item, i) => i === index ? { ...item, pct: e.target.value } : item))} /></label>
          <button type="button" className="btn btn-ghost self-end" onClick={() => setTiers((all) => all.filter((_, i) => i !== index))}>Remove</button>
        </div>)}
        <button type="button" className="btn btn-ghost" onClick={() => setTiers((all) => [...all, { minQty: "100", pct: "5.00" }])}>+ Add discount tier</button>
      </div>
    </section>

    {product && <section className="card p-5">
      <p className="eyebrow">Product pricing</p>
      <h2 className="mt-1 text-lg font-semibold">Actual price controls</h2>
      <div className="mt-4 grid gap-3 sm:grid-cols-3">
        <label><span className="spec text-ink-soft">Catalogue</span><select className="select mt-1" value={selectedDivision} onChange={(e) => selectDivision(e.target.value)}>{DIVISIONS.filter((division) => products.some((item) => item.division === division.slug)).map((division) => <option key={division.slug} value={division.slug}>{division.name}</option>)}</select></label>
        <label><span className="spec text-ink-soft">Sub-product</span><select className="select mt-1" value={selected} onChange={(e) => selectProduct(e.target.value)}>{divisionProducts.map((item) => <option key={item.slug} value={item.slug}>{item.name}</option>)}</select></label>
        <input type="hidden" name="slug" value={product.slug} />
        <label><span className="spec text-ink-soft">Base price (₹, ex GST)</span><input className="input mt-1" name="basePriceRupees" type="number" min="0" step="0.01" value={base} onChange={(e) => setBase(e.target.value)} required /></label>
        <label><span className="spec text-ink-soft">Area price exponent</span><input className="input mt-1" name="areaExponent" type="number" min="0.01" step="0.01" value={exponent} onChange={(e) => setExponent(e.target.value)} required /></label>
      </div>
      <p className="mt-5 spec text-ink-soft">Stock multipliers are applied to the base price after size scaling. 1.00 is the base stock; 1.25 is 25% more.</p>
      <div className="mt-3 grid gap-3 sm:grid-cols-2">{product.materials.map((material) => <label key={material.id}><span className="spec text-ink-soft">{material.label} multiplier</span><input className="input mt-1" name={`material_${material.id}`} type="number" min="0.01" step="0.01" value={materials[material.id] ?? material.factor} onChange={(e) => setMaterials((all) => ({ ...all, [material.id]: e.target.value }))} required /></label>)}</div>
    </section>}
    <div className="flex justify-end"><SaveButton /></div>
  </form>;
}
