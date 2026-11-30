import Link from "next/link";
import Image from "next/image";
import type { Metadata } from "next";
import { DIVISIONS, getDivision, money, priceOrder } from "@/lib/catalog";
import { getActiveCatalogueSlugs, getCatalogueProducts } from "@/lib/catalog-visibility";

export const metadata: Metadata = {
  title: "Catalogue",
  description: "Six print divisions, parameter-driven products, live per-unit pricing.",
};

export default async function ProductsPage({
  searchParams,
}: {
  searchParams: Promise<{ division?: string }>;
}) {
  const { division } = await searchParams;
  const active = await getActiveCatalogueSlugs();
  const catalogProducts = await getCatalogueProducts();
  const visible = catalogProducts.filter((p) => active.has(p.slug));
  const filtered = division ? visible.filter((p) => p.division === division) : visible;
  const current = division ? getDivision(division) : undefined;

  return (
    <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
      <p className="eyebrow">Catalogue</p>
      <h1 className="display mt-3 text-4xl sm:text-5xl">
        {current ? current.name : "Every division, one checkout."}
      </h1>
      <p className="mt-4 max-w-2xl text-ink-soft">
        {current
          ? current.blurb
          : "Pick a division to filter. Each product is configurable by size, stock and quantity, and priced live — no quote requests."}
      </p>

      <div className="mt-6 flex flex-wrap gap-2">
        <Link
          href="/products"
          className={`chip border ${!division ? "border-ink bg-ink text-paper-soft" : "border-line bg-white text-ink-soft"}`}
        >
          All divisions
        </Link>
        {DIVISIONS.map((d) => (
          <Link
            key={d.slug}
            href={`/products?division=${d.slug}`}
            className={`chip border ${
              division === d.slug ? "border-ink bg-ink text-paper-soft" : "border-line bg-white text-ink-soft"
            }`}
          >
            {d.name}
          </Link>
        ))}
      </div>

      <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {filtered.map((product) => {
          const price = priceOrder(product, {
            sizeId: product.sizes[0].id,
            materialId: product.materials[0].id,
            quantity: product.minQty,
          });
          return (
            <Link key={product.slug} href={`/products/${product.slug}`} className="tile group flex flex-col">
              <div className="relative aspect-[4/3] overflow-hidden border-b border-line">
                <Image
                  src={`/gallery/${product.division}.jpg`}
                  alt={product.name}
                  width={1184}
                  height={880}
                  className="tile-art h-full w-full object-cover"
                  sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                />
                <span className="absolute right-2 top-2 rounded-[2px] bg-paper-soft/95 px-2 py-1 spec">
                  {product.dpi} dpi
                </span>
              </div>
              <div className="flex flex-1 flex-col p-4">
                <p className="eyebrow">{getDivision(product.division)?.short}</p>
                <h2 className="mt-1 text-lg font-semibold tracking-tight">{product.name}</h2>
                <p className="mt-1 text-sm text-ink-soft">{product.tagline}</p>
                <div className="mt-auto flex items-end justify-between gap-2 border-t border-line pt-3">
                  <div>
                    <p className="spec text-ink-soft">from</p>
                    <p className="display text-xl">{money(price.total)}</p>
                  </div>
                  <div className="text-right">
                    <p className="spec text-ink-soft">{product.turnaround}</p>
                    <p className="spec text-accent group-hover:underline">Configure →</p>
                  </div>
                </div>
              </div>
            </Link>
          );
        })}
      </div>

      {filtered.length === 0 && (
        <p className="card mt-8 p-8 text-center text-ink-soft">
          Nothing published in this division yet. Try another, or come back shortly.
        </p>
      )}
    </div>
  );
}
