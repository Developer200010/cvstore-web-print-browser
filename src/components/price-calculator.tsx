"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  PRODUCTS,
  VOLUME_TIERS,
  clampQuantity,
  money,
  nextTier,
  priceOrder,
} from "@/lib/catalog";

/**
 * The instant calculator. Price is derived, never stored: the same
 * priceOrder() call runs here, in the configurator and on the server when an
 * order is written.
 */
export function PriceCalculator({ initialSlug, products = PRODUCTS }: { initialSlug?: string; products?: typeof PRODUCTS }) {
  const [isNavigating, setIsNavigating] = useState(false);
  const [slug, setSlug] = useState(initialSlug ?? products[0].slug);
  const product = useMemo(() => products.find((p) => p.slug === slug) ?? products[0], [products, slug]);

  const [sizeId, setSizeId] = useState(product.sizes[0].id);
  const [materialId, setMaterialId] = useState(product.materials[0].id);
  const [quantity, setQuantity] = useState(product.minQty);

  function chooseProduct(nextSlug: string) {
    const next = products.find((p) => p.slug === nextSlug) ?? products[0];
    setSlug(nextSlug);
    setSizeId(next.sizes[0].id);
    setMaterialId(next.materials[0].id);
    setQuantity(next.minQty);
  }

  const price = priceOrder(product, { sizeId, materialId, quantity });
  const tiers = product.pricing?.volumeTiers ?? VOLUME_TIERS;
  const tier = tiers.find((t) => quantity < t.minQty);
  const nextTierGap = tier ? tier.minQty - quantity : 0;

  return (
    <div className="grid gap-0 overflow-hidden rounded-[4px] border border-line bg-paper-soft lg:grid-cols-[1.15fr_1fr]">
      <div className="border-b border-line p-5 sm:p-7 lg:border-b-0 lg:border-r">
        <p className="eyebrow">Step 1 — pick a job</p>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <label className="block">
            <span className="spec text-ink-soft">Product</span>
            <select className="select mt-1" value={slug} onChange={(e) => chooseProduct(e.target.value)}>
              {products.map((p) => (
                <option key={p.slug} value={p.slug}>
                  {p.name}
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="spec text-ink-soft">Size</span>
            <select className="select mt-1" value={sizeId} onChange={(e) => setSizeId(e.target.value)}>
              {product.sizes.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.label}
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="spec text-ink-soft">Stock</span>
            <select className="select mt-1" value={materialId} onChange={(e) => setMaterialId(e.target.value)}>
              {product.materials.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.label}
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="spec text-ink-soft">
              Quantity — min {product.minQty}
              {product.qtyStep > 1 ? ` · steps of ${product.qtyStep}` : ""}
            </span>
            <div className="mt-1 flex items-stretch gap-1">
              <button
                type="button"
                aria-label="Decrease quantity"
                className="btn btn-ghost w-10 shrink-0 px-0"
                onClick={() => setQuantity(clampQuantity(product, quantity - product.qtyStep))}
              >
                −
              </button>
              <input
                className="input text-center"
                inputMode="numeric"
                value={quantity}
                onChange={(e) => setQuantity(Number(e.target.value.replace(/[^\d]/g, "")) || 0)}
                onBlur={() => setQuantity(clampQuantity(product, quantity))}
              />
              <button
                type="button"
                aria-label="Increase quantity"
                className="btn btn-ghost w-10 shrink-0 px-0"
                onClick={() => setQuantity(clampQuantity(product, quantity + product.qtyStep))}
              >
                +
              </button>
            </div>
          </label>
        </div>

        <div className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-4">
          {tiers.map((t) => {
            const active = quantity >= t.minQty;
            return (
              <div
                key={t.minQty}
                className={`rounded-[3px] border px-2.5 py-2 ${
                  active ? "border-accent bg-accent/10" : "border-line bg-white/60"
                }`}
              >
                <p className="spec text-ink-soft">{t.minQty}+ units</p>
                <p className="display text-base">{Math.round(t.pct * 100)}% off</p>
              </div>
            );
          })}
        </div>

        <p className="mt-3 spec text-ink-soft">
          Volume discounts apply automatically from the configured tiers. Prices shown ex GST, GST added at checkout.
        </p>
      </div>

      <div className="flex flex-col justify-between p-5 sm:p-7">
        <div>
          <p className="eyebrow">Step 2 — read the price</p>
          <p className="mt-3 display text-[3rem] leading-none sm:text-[3.6rem]">{money(price.total)}</p>
          <p className="spec mt-1 text-ink-soft">
            {money(price.unitPrice)} per unit · {price.quantity} units · GST included
          </p>

          <dl className="mt-6 space-y-2 border-t border-line pt-4 text-sm">
            <div className="flex justify-between">
              <dt className="text-ink-soft">Subtotal</dt>
              <dd className="spec">{money(price.subtotal)}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-ink-soft">
                Volume discount{price.discountPct > 0 ? ` (${Math.round(price.discountPct * 100)}%)` : ""}
              </dt>
              <dd className="spec text-accent-deep">
                {price.discountAmount > 0 ? `−${money(price.discountAmount)}` : "—"}
              </dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-ink-soft">GST</dt>
              <dd className="spec">{money(price.vat)}</dd>
            </div>
            <div className="flex justify-between border-t border-line pt-2 text-base font-semibold">
              <dt>Total</dt>
              <dd className="spec">{money(price.total)}</dd>
            </div>
          </dl>

          {tier && (
            <p className="mt-4 rounded-[3px] bg-moss/8 px-3 py-2 text-sm text-moss">
              Add {nextTierGap} more to hit {Math.round(tier.pct * 100)}% off — saves about{" "}
              {money(Math.round(priceOrder(product, { sizeId, materialId, quantity: tier.minQty }).subtotal * tier.pct))} on
              that run.
            </p>
          )}
        </div>

        <div className="mt-6 flex flex-col gap-2 sm:flex-row">
          <Link
            href={`/products/${product.slug}?size=${sizeId}&material=${materialId}&qty=${price.quantity}`}
            className={`btn btn-primary flex-1 loading-cta ${isNavigating ? "cursor-wait opacity-70" : ""}`}
            data-loading={isNavigating ? "true" : undefined}
            aria-busy={isNavigating}
            aria-disabled={isNavigating}
            onClick={(event) => {
              if (isNavigating) {
                event.preventDefault();
                return;
              }
              if (event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey) {
                setIsNavigating(true);
              }
            }}
          >
            Configure & design →
          </Link>
          <Link href="/gallery" className="btn btn-ghost">
            See the work
          </Link>
        </div>
        <p className="spec mt-3 text-ink-soft">
          {product.turnaround} · {product.division.replace(/-/g, " ")} division
        </p>
      </div>
    </div>
  );
}
