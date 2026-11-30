"use client";

import Image from "next/image";
import Link from "next/link";
import { useMemo, useState } from "react";
import { money, priceOrder, type Division, type ProductDefinition } from "@/lib/catalog";

function fromPrice(product: ProductDefinition) {
  return priceOrder(product, { sizeId: product.sizes[0].id, materialId: product.materials[0].id, quantity: product.minQty }).total;
}

export function CatalogueSearch({ divisions, products, imageMap }: { divisions: Division[]; products: ProductDefinition[]; imageMap: Record<string, string> }) {
  const [query, setQuery] = useState("");
  const filtered = useMemo(() => {
    const value = query.trim().toLowerCase();
    if (!value) return divisions;
    return divisions.filter((division) => {
      const product = products.find((item) => item.division === division.slug);
      return [division.name, division.short, division.blurb, product?.name, product?.tagline].filter(Boolean).some((text) => text!.toLowerCase().includes(value));
    });
  }, [divisions, products, query]);

  return <>
    <label className="mt-6 block max-w-md">
      <span className="sr-only">Search catalogues</span>
      <input className="input" type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search catalogues or products..." />
    </label>
    <div className="mt-4 flex items-center justify-between gap-3">
      <p className="spec text-ink-soft">{filtered.length} {filtered.length === 1 ? "result" : "results"}</p>
      {query && <button type="button" className="btn btn-ghost px-3 py-2 text-xs" onClick={() => setQuery("")}>Clear search</button>}
    </div>
    <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {filtered.map((division, index) => {
        const product = products.find((item) => item.division === division.slug);
        if (!product) return null;
        return <Link key={division.slug} href={`/products?division=${division.slug}`} className="tile group">
          <div className="relative aspect-[4/3] overflow-hidden border-b border-line">
            <Image src={imageMap[product.slug] ?? `/gallery/${division.slug}.jpg`} alt={division.name} width={1184} height={880} className="tile-art h-full w-full object-cover" sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw" />
            <span className="absolute left-3 top-3 rounded-[2px] bg-paper-soft/95 px-2 py-1 spec">{String(index + 1).padStart(2, "0")} / {division.short}</span>
          </div>
          <div className="p-4">
            <h3 className="text-lg font-semibold tracking-tight">{division.name}</h3>
            <p className="mt-1 min-h-[2.5rem] text-sm text-ink-soft">{division.blurb}</p>
            <div className="mt-3 flex items-center justify-between border-t border-line pt-3"><span className="spec text-ink-soft">from {money(fromPrice(product))} · {product.turnaround}</span><span className="spec text-accent group-hover:underline">Configure →</span></div>
          </div>
        </Link>;
      })}
    </div>
    {filtered.length === 0 && <p className="card mt-4 p-8 text-center text-ink-soft">No matching catalogue or product found.</p>}
  </>;
}
