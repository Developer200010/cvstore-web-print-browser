import { Alert } from "@/components/ui";
import { PricingEditor } from "@/components/pricing-editor";
import { adminUpdatePricingAction } from "@/app/actions";
import { getCatalogueProducts } from "@/lib/catalog-visibility";
import { getPricingConfig } from "@/lib/pricing";

export default async function AdminPricingPage({ searchParams }: { searchParams: Promise<{ ok?: string; error?: string }> }) {
  const { ok, error } = await searchParams;
  const [pricing, products] = await Promise.all([getPricingConfig(), getCatalogueProducts()]);
  return <div>
    <p className="eyebrow">Pricing</p>
    <h1 className="display mt-2 text-3xl">Pricing control centre</h1>
    <p className="mt-2 max-w-3xl text-sm text-ink-soft">Everything shown here is stored as the source of truth for the public calculator and new orders: INR prices, GST, quantity discounts, size scaling and stock multipliers.</p>
    {(ok || error) && <div className="mt-4">{error ? <Alert tone="error">{error}</Alert> : <Alert>{ok}</Alert>}</div>}
    <div className="mt-6"><PricingEditor pricing={pricing} products={products} action={adminUpdatePricingAction} /></div>
  </div>;
}
