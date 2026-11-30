import Link from "next/link";
import { getDivision, money, priceOrder } from "@/lib/catalog";
import { getCatalogueProducts } from "@/lib/catalog-visibility";
import { getSql } from "@/lib/pg";
import { Alert } from "@/components/ui";
import { adminToggleProductAction, adminUpdateProductAction, adminUpdateProductImageAction } from "@/app/actions";
import { ProductEditButton } from "@/components/product-edit-button";
import { ProductActionButton, ProductPhotoButton } from "@/components/product-action-button";

export default async function AdminProductsPage({
  searchParams,
}: {
  searchParams: Promise<{ ok?: string; error?: string }>;
}) {
  const { ok, error } = await searchParams;
  const products = await getCatalogueProducts();
  const rows = await getSql()`SELECT slug, active, definition->>'imageUrl' AS image_url FROM products` as unknown as { slug: string; active: boolean; image_url: string | null }[];
  const productMap = new Map(rows.map((r) => [r.slug, r]));

  return (
    <div>
      <p className="eyebrow">Products & templates</p>
      <h1 className="display mt-2 text-3xl">Products & templates</h1>
      <p className="mt-2 max-w-2xl text-sm text-ink-soft">
        Each row is one parameter-driven product — sizes, stocks and print templates live in its definition rather
        than as separate SKUs. Hiding a product removes it from the storefront immediately.
      </p>

      {(ok || error) && <div className="mt-4">{error ? <Alert tone="error">{error}</Alert> : <Alert>{ok}</Alert>}</div>}

      <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {products.map((product) => {
          const stored = productMap.get(product.slug);
          const active = stored?.active ?? true;
          const price = priceOrder(product, {
            sizeId: product.sizes[0].id,
            materialId: product.materials[0].id,
            quantity: product.minQty,
          });
          return (
            <div key={product.slug} className="card overflow-hidden p-4">
              <img src={stored?.image_url || `/gallery/${product.division}.jpg`} alt={product.name} className="mb-4 aspect-[4/3] w-full rounded border border-line object-cover" />
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="eyebrow">{getDivision(product.division)?.short}</p>
                  <p className="mt-1 font-semibold">{product.name}</p>
                </div>
                <span className={`chip ${active ? "bg-emerald-100 text-emerald-900" : "bg-stone-200 text-stone-600"}`}>
                  {active ? "live" : "hidden"}
                </span>
              </div>
              <dl className="mt-3 space-y-1 text-xs">
                {[
                  ["From", `${money(price.total)} inc VAT`],
                  ["Minimum", `${product.minQty} units`],
                  ["Sizes", `${product.sizes.length} parameters`],
                  ["Stocks", `${product.materials.length} options`],
                  ["Template", `${Math.round(product.sizes[0].widthMm)} × ${Math.round(product.sizes[0].heightMm)} mm`],
                  ["Variable data", product.variableData ? "enabled" : "—"],
                ].map(([k, v]) => (
                  <div key={k} className="flex justify-between border-b border-line/60 pb-1">
                    <dt className="text-ink-soft">{k}</dt>
                    <dd className="spec">{v}</dd>
                  </div>
                ))}
              </dl>
              <div className="mt-3 flex items-center gap-2">
                <form action={adminToggleProductAction} className="flex-1">
                  <input type="hidden" name="slug" value={product.slug} />
                  <input type="hidden" name="active" value={active ? "0" : "1"} />
                  <ProductActionButton active={active} />
                </form>
                <ProductEditButton product={product} action={adminUpdateProductAction} />
              </div>
              <form action={adminUpdateProductImageAction} className="mt-2 flex items-center gap-2">
                <input type="hidden" name="slug" value={product.slug} />
                <input name="image" type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml" className="input min-w-0 flex-1 px-2 py-1.5 text-xs" required />
                <ProductPhotoButton />
              </form>
            </div>
          );
        })}
      </div>
    </div>
  );
}
