import Link from "next/link";
import Image from "next/image";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { PRODUCTS, getDivision, money, priceOrder } from "@/lib/catalog";
import { Configurator } from "@/components/configurator";
import { OrderWizard } from "@/components/order-wizard";
import { getCatalogueProducts, isCatalogueProductActive } from "@/lib/catalog-visibility";
import { getCatalogueImage } from "@/lib/catalog-media";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const product = (await getCatalogueProducts()).find((item) => item.slug === slug);
  if (!product) return { title: "Product" };
  return { title: product.name, description: product.tagline };
}

export function generateStaticParams() {
  return PRODUCTS.map((p) => ({ slug: p.slug }));
}

export default async function ProductPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ size?: string; material?: string; qty?: string }>;
}) {
  const { slug } = await params;
  const query = await searchParams;
  const product = (await getCatalogueProducts()).find((item) => item.slug === slug);
  if (!product || !(await isCatalogueProductActive(slug))) notFound();

  const division = getDivision(product.division);
  const image = await getCatalogueImage(product.slug, `/gallery/${product.division}.jpg`);
  const price = priceOrder(product, {
    sizeId: product.sizes[0].id,
    materialId: product.materials[0].id,
    quantity: product.minQty,
  });

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-12">
      <nav className="spec flex flex-wrap items-center gap-2 text-ink-soft">
        <Link href="/products" className="hover:text-ink">
          Catalogue
        </Link>
        <span aria-hidden>/</span>
        <Link href={`/products?division=${product.division}`} className="hover:text-ink">
          {division?.name}
        </Link>
        <span aria-hidden>/</span>
        <span className="text-ink">{product.name}</span>
      </nav>

      <div className="mt-6 grid gap-8 lg:grid-cols-[0.9fr_1.1fr] lg:items-start">
        <div>
          <h1 className="display text-4xl sm:text-5xl">{product.name}</h1>
          <p className="mt-3 text-lg text-ink-soft">{product.tagline}</p>
          <p className="mt-4 max-w-xl text-sm leading-relaxed text-ink-soft">{product.description}</p>

          <div className="mt-6 overflow-hidden rounded-[4px] border border-line">
            <Image
              src={image}
              alt={product.name}
              width={1184}
              height={880}
              className="w-full object-cover"
              sizes="(max-width: 1024px) 100vw, 45vw"
              priority
            />
          </div>

          <div className="mt-6 grid grid-cols-3 gap-3">
            <div className="card p-3">
              <p className="spec text-ink-soft">From</p>
              <p className="display mt-1 text-xl">{money(price.total)}</p>
              <p className="spec text-ink-soft">inc VAT · {product.minQty} units</p>
            </div>
            <div className="card p-3">
              <p className="spec text-ink-soft">Turnaround</p>
              <p className="mt-1 text-sm font-semibold">{product.turnaround}</p>
              <p className="spec text-ink-soft">after proof approval</p>
            </div>
            <div className="card p-3">
              <p className="spec text-ink-soft">Output</p>
              <p className="mt-1 text-sm font-semibold">{product.dpi} dpi</p>
              <p className="spec text-ink-soft">PDF + PNG</p>
            </div>
          </div>
        </div>

        <div className="space-y-5">
          <OrderWizard current="configure" />
          <Configurator
            product={product}
            initial={{
              sizeId: query.size,
              materialId: query.material,
              quantity: query.qty ? Number(query.qty) : undefined,
            }}
          />
        </div>
      </div>

      <section className="mt-14 border-t border-line pt-8">
        <p className="eyebrow">Same division</p>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {PRODUCTS.filter((p) => p.division === product.division && p.slug !== product.slug).map((p) => (
            <Link key={p.slug} href={`/products/${p.slug}`} className="card p-4 hover:border-ink/40">
              <p className="text-sm font-semibold">{p.name}</p>
              <p className="spec mt-1 text-ink-soft">{p.tagline}</p>
            </Link>
          ))}
          <Link href="/gallery" className="card p-4 hover:border-ink/40">
            <p className="text-sm font-semibold">See finished work</p>
            <p className="spec mt-1 text-ink-soft">Gallery by product family</p>
          </Link>
        </div>
      </section>
    </div>
  );
}
