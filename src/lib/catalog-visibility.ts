import { getSql } from "@/lib/pg";
import { PRODUCTS, type ProductDefinition } from "@/lib/catalog";
import { getPricedProducts } from "@/lib/pricing";

/** Returns the catalogue slugs currently published by the admin. */
export async function getActiveCatalogueSlugs(): Promise<Set<string>> {
  const rows = await getSql()`SELECT slug FROM products WHERE active = true` as unknown as { slug: string }[];
  return rows.length ? new Set(rows.map((row) => row.slug)) : new Set(PRODUCTS.map((product) => product.slug));
}

export async function isCatalogueProductActive(slug: string): Promise<boolean> {
  const rows = await getSql()`SELECT active FROM products WHERE slug = ${slug} LIMIT 1` as unknown as { active: boolean }[];
  return rows.length ? Boolean(rows[0].active) : true;
}

/** Merges admin-edited definitions over the six built-in catalogue products. */
export async function getCatalogueProducts(): Promise<ProductDefinition[]> {
  return getPricedProducts();
}
