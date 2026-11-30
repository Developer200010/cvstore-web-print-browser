import { DEFAULT_PRICING, type PricingConfig, type ProductDefinition, PRODUCTS } from "@/lib/catalog";
import { getSql } from "@/lib/pg";

export async function getPricingConfig(): Promise<PricingConfig> {
  try {
    const rows = await getSql()`SELECT currency, vat_rate, volume_tiers FROM pricing_settings WHERE id = 1 LIMIT 1` as unknown as { currency: string; vat_rate: number; volume_tiers: unknown }[];
    const row = rows[0];
    if (!row) return DEFAULT_PRICING;
    const tiers = typeof row.volume_tiers === "string" ? JSON.parse(row.volume_tiers) : row.volume_tiers;
    return {
      currency: "INR",
      vatRate: Number(row.vat_rate) || DEFAULT_PRICING.vatRate,
      volumeTiers: Array.isArray(tiers) && tiers.length ? tiers.map((tier) => ({ minQty: Math.max(1, Math.round(Number(tier.minQty))), pct: Math.max(0, Math.min(1, Number(tier.pct))) })) : DEFAULT_PRICING.volumeTiers,
    };
  } catch {
    // The fallback keeps the app usable before the migration is applied.
    return DEFAULT_PRICING;
  }
}

export async function getPricedProducts(): Promise<ProductDefinition[]> {
  const pricing = await getPricingConfig();
  let rows: { slug: string; definition: unknown }[] = [];
  try {
    rows = await getSql()`SELECT slug, definition FROM products` as unknown as { slug: string; definition: unknown }[];
  } catch {
    // The catalogue fallback is intentionally available for first boot.
  }
  const definitions = new Map(rows.map((row) => [row.slug, typeof row.definition === "string" ? JSON.parse(row.definition) : row.definition]));
  return PRODUCTS.map((product) => ({ ...product, ...(definitions.get(product.slug) as Partial<ProductDefinition> | undefined), pricing, slug: product.slug }));
}
