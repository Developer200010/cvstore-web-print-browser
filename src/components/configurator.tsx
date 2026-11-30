"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { DEFAULT_PRICING, DIVISIONS, clampQuantity, money, priceOrder, type ProductDefinition } from "@/lib/catalog";
import { getTemplate } from "@/lib/catalog";
import { createOrderAction } from "@/app/actions";
import { SubmitButton } from "@/components/submit-button";

/**
 * Product configurator. Size, stock and quantity are parameters — not SKUs —
 * and the totals are recomputed locally on every change with the same engine
 * the server uses when it writes the order.
 */
export function Configurator({
  product,
  initial,
}: {
  product: ProductDefinition;
  initial?: { sizeId?: string; materialId?: string; quantity?: number };
}) {
  const [sizeId, setSizeId] = useState(initial?.sizeId ?? product.sizes[0].id);
  const [materialId, setMaterialId] = useState(initial?.materialId ?? product.materials[0].id);
  const [quantity, setQuantity] = useState(initial?.quantity ?? product.minQty);

  const template = useMemo(() => getTemplate(product, sizeId), [product, sizeId]);
  const price = priceOrder(product, { sizeId, materialId, quantity });
  const size = product.sizes.find((s) => s.id === sizeId)!;
  const material = product.materials.find((m) => m.id === materialId)!;
  const tiers = product.pricing?.volumeTiers ?? DEFAULT_PRICING.volumeTiers;
  const tier = tiers.find((item) => quantity < item.minQty);
  const division = DIVISIONS.find((d) => d.slug === product.division);

  const quickQuantities = Array.from(
    new Set([product.minQty, 100, 250, 500, 1000].filter((q) => q >= product.minQty)),
  ).slice(0, 4);

  return (
    <div className="grid min-w-0 gap-6">
      <div className="space-y-6">
        {/* print template preview */}
        <div className="design-stage grid place-items-center rounded-[4px] p-6 sm:p-10">
          <div
            className="design-page grid place-items-center"
            style={{ aspectRatio: `${template.widthMm} / ${template.heightMm}`, width: "min(100%, 380px)" }}
          >
            <div
              className="print-area absolute"
              style={{
                left: `${(template.printArea.x / template.widthMm) * 100}%`,
                top: `${(template.printArea.y / template.heightMm) * 100}%`,
                width: `${(template.printArea.w / template.widthMm) * 100}%`,
                height: `${(template.printArea.h / template.heightMm) * 100}%`,
              }}
            />
            <div className="text-center">
              <p className="display text-4xl text-ink/80">
                {Math.round(template.widthMm)} × {Math.round(template.heightMm)}
              </p>
              <p className="spec mt-1 text-ink-soft">mm · trim size</p>
            </div>
            <span className="absolute bottom-2 left-2 spec text-ink-soft">
              print area {Math.round(template.printArea.w)} × {Math.round(template.printArea.h)} mm
            </span>
            {template.bleedMm > 0 && (
              <span className="absolute right-2 top-2 spec text-accent">bleed {template.bleedMm} mm</span>
            )}
          </div>
        </div>

        <div className="card p-5">
          <p className="eyebrow">Print specification</p>
          <dl className="mt-4 grid gap-x-6 gap-y-3 sm:grid-cols-2">
            {[
              ["Division", division?.name ?? product.division],
              ["Trim size", `${Math.round(size.widthMm)} × ${Math.round(size.heightMm)} mm`],
              ["Stock", material.label],
              ["Resolution", `${product.dpi} dpi output`],
              ["Bleed", product.bleedMm ? `${product.bleedMm} mm` : "None — exact trim"],
              ["Turnaround", product.turnaround],
              ["Variable data", product.variableData ? "Supported — CSV merge" : "Not applicable"],
              ["Minimum order", `${product.minQty} units`],
            ].map(([k, v]) => (
              <div key={k} className="flex min-w-0 justify-between gap-4 border-b border-line/70 pb-2 last:border-0">
                <dt className="min-w-0 text-sm text-ink-soft">{k}</dt>
                <dd className="spec min-w-0 break-words text-right">{v}</dd>
              </div>
            ))}
          </dl>
          <ul className="mt-4 flex flex-wrap gap-2">
            {product.highlights.map((h) => (
              <li key={h} className="chip bg-white text-ink-soft">
                {h}
              </li>
            ))}
          </ul>
        </div>
      </div>

      {/* order panel */}
      <form action={createOrderAction} className="card sticky top-24 p-5">
        <input type="hidden" name="slug" value={product.slug} />
        <input type="hidden" name="sizeId" value={sizeId} />
        <input type="hidden" name="materialId" value={materialId} />
        <input type="hidden" name="quantity" value={quantity} />

        <div className="flex items-baseline justify-between">
          <p className="display text-3xl">{money(price.total)}</p>
          <span className="spec text-ink-soft">inc GST</span>
        </div>
        <p className="spec mt-1 text-ink-soft">
          {money(price.unitPrice)} / unit · {price.quantity} units
        </p>

        <fieldset className="mt-5">
          <legend className="spec text-ink-soft">Size</legend>
          <div className="mt-2 grid grid-cols-2 gap-1.5">
            {product.sizes.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => setSizeId(s.id)}
                aria-pressed={sizeId === s.id}
                className={`rounded-[3px] border px-2.5 py-2 text-left text-xs transition ${
                  sizeId === s.id
                    ? "border-ink bg-ink text-paper-soft"
                    : "border-line bg-white hover:border-ink/40"
                }`}
              >
                <span className="spec block">{s.label}</span>
              </button>
            ))}
          </div>
        </fieldset>

        <fieldset className="mt-5">
          <legend className="spec text-ink-soft">Stock</legend>
          <div className="mt-2 space-y-1.5">
            {product.materials.map((m) => (
              <label
                key={m.id}
                className={`flex cursor-pointer items-start gap-2 rounded-[3px] border px-2.5 py-2 transition ${
                  materialId === m.id ? "border-accent bg-accent/8" : "border-line bg-white hover:border-ink/30"
                }`}
              >
                <input
                  type="radio"
                  name="material"
                  className="mt-0.5 accent-[#e85532]"
                  checked={materialId === m.id}
                  onChange={() => setMaterialId(m.id)}
                />
                <span>
                  <span className="block text-xs font-semibold">{m.label}</span>
                  <span className="spec block text-ink-soft">{m.note}</span>
                </span>
                {m.factor !== 1 && (
                  <span className="ml-auto spec text-ink-soft">{m.factor > 1 ? "+" : "−"}{Math.round(Math.abs(m.factor - 1) * 100)}%</span>
                )}
              </label>
            ))}
          </div>
        </fieldset>

        <div className="mt-5">
          <label className="spec text-ink-soft" htmlFor="qty">
            Quantity
          </label>
          <div className="mt-1 flex items-stretch gap-1">
            <button
              type="button"
              className="btn btn-ghost w-10 shrink-0 px-0"
              aria-label="Decrease quantity"
              onClick={() => setQuantity(clampQuantity(product, quantity - product.qtyStep))}
            >
              −
            </button>
            <input
              id="qty"
              className="input text-center"
              inputMode="numeric"
              value={quantity}
              onChange={(e) => setQuantity(Number(e.target.value.replace(/[^\d]/g, "")) || 0)}
              onBlur={() => setQuantity(clampQuantity(product, quantity))}
            />
            <button
              type="button"
              className="btn btn-ghost w-10 shrink-0 px-0"
              aria-label="Increase quantity"
              onClick={() => setQuantity(clampQuantity(product, quantity + product.qtyStep))}
            >
              +
            </button>
          </div>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {quickQuantities.map((q) => (
              <button
                key={q}
                type="button"
                onClick={() => setQuantity(clampQuantity(product, q))}
                className={`chip border ${
                  quantity >= q ? "border-ink bg-ink text-paper-soft" : "border-line bg-white text-ink-soft"
                }`}
              >
                {q}
              </button>
            ))}
          </div>
        </div>

        <dl className="mt-5 space-y-1.5 border-t border-line pt-4 text-xs">
          <div className="flex justify-between">
            <dt className="text-ink-soft">Subtotal</dt>
            <dd className="spec">{money(price.subtotal)}</dd>
          </div>
          <div className="flex justify-between">
            <dt className="text-ink-soft">
              Volume discount {price.discountPct > 0 ? `(${Math.round(price.discountPct * 100)}%)` : ""}
            </dt>
            <dd className="spec text-accent-deep">
              {price.discountAmount > 0 ? `−${money(price.discountAmount)}` : "—"}
            </dd>
          </div>
          <div className="flex justify-between">
            <dt className="text-ink-soft">GST {Math.round((product.pricing?.vatRate ?? 0.18) * 100)}%</dt>
            <dd className="spec">{money(price.vat)}</dd>
          </div>
          <div className="flex justify-between border-t border-line pt-2 text-sm font-semibold">
            <dt>Total</dt>
            <dd className="spec">{money(price.total)}</dd>
          </div>
        </dl>

        {tier && (
          <p className="mt-3 rounded-[3px] bg-moss/8 px-2.5 py-2 text-[0.75rem] text-moss">
            {tier.minQty - quantity} more units unlocks {Math.round(tier.pct * 100)}% off.
          </p>
        )}

        <label className="mt-4 block">
          <span className="spec text-ink-soft">Notes for the studio (optional)</span>
          <textarea
            name="notes"
            rows={2}
            maxLength={600}
            className="textarea mt-1 resize-none"
            placeholder="Colours, deadline, anything we should know."
          />
        </label>

        <SubmitButton pendingLabel="Creating order, please wait…">
          Create order & open designer →
        </SubmitButton>
        <p className="spec mt-2 text-center text-ink-soft">
          You will design, then approve a proof before anything is printed.
        </p>
        <p className="spec mt-3 text-center text-ink-soft">
          Need a quote instead? <Link href="/#calculator" className="underline">Use the calculator</Link>
        </p>
      </form>
    </div>
  );
}
