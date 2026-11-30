import Link from "next/link";
import Image from "next/image";
import { redirect } from "next/navigation";
import { DIVISIONS, money, priceOrder, PRODUCTS, type ProductDefinition } from "@/lib/catalog";
import { PriceCalculator } from "@/components/price-calculator";
import { getCurrentUser } from "@/lib/auth";
import { getActiveCatalogueSlugs, getCatalogueProducts } from "@/lib/catalog-visibility";
import { getCatalogueImages } from "@/lib/catalog-media";
import { CatalogueSearch } from "@/components/catalogue-search";

export const dynamic = "force-dynamic";

function fromPrice(product: ProductDefinition) {
  return priceOrder(product, { sizeId: product.sizes[0].id, materialId: product.materials[0].id, quantity: product.minQty }).total;
}

export default async function HomePage() {
  const [user, activeSlugs, catalogProducts] = await Promise.all([
    getCurrentUser(),
    getActiveCatalogueSlugs(),
    getCatalogueProducts(),
  ]);
  if (user?.role === "admin") redirect("/admin");
  const validProducts = catalogProducts.filter(
    (product) =>
      activeSlugs.has(product.slug) &&
      Boolean(product.division) &&
      Array.isArray(product.sizes) &&
      product.sizes.length > 0 &&
      Array.isArray(product.materials) &&
      product.materials.length > 0,
  );
  // A bad/empty active-catalogue row must not blank the public storefront.
  // Fall back to the six built-in products until the admin catalogue is valid.
  const visibleProducts = validProducts.length ? validProducts : PRODUCTS;
  const productsByDivision = new Map(visibleProducts.map((product) => [product.division, product]));
  const visibleDivisions = DIVISIONS.filter((division) => productsByDivision.has(division.slug));
  const imageMap = await getCatalogueImages(visibleProducts.map((product) => product.slug));

  return (
    <>
      {/* ---------------------------------------------------------------- hero */}
      <section className="border-b border-line">
        <div className="mx-auto grid max-w-6xl gap-10 px-4 pb-14 pt-12 sm:px-6 sm:pb-20 sm:pt-16 lg:grid-cols-[1.25fr_0.75fr] lg:items-end">
          <div className="rise">
            <p className="eyebrow">Web-to-print platform · six divisions · one roof</p>
            <h1 className="display mt-5 text-[2.9rem] leading-[0.92] sm:text-[4.2rem] lg:text-[5rem]">
              Print that lands
              <br />
              <span className="text-accent">production-ready.</span>
            </h1>
            <p className="mt-6 max-w-xl text-[1.0625rem] leading-relaxed text-ink-soft">
              Configure a job, design inside the printable area, approve a proof and pay — all in one place. The
              moment the order lands, the press-ready files and variable-data merge are already made.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link href="/products" className="btn btn-primary px-5 py-3">
                Browse the six divisions
              </Link>
              <Link href="#calculator" className="btn btn-ghost px-5 py-3">
                Price a job in 10 seconds
              </Link>
            </div>
            <dl className="mt-10 grid max-w-lg grid-cols-3 gap-4 border-t border-line pt-6">
              {[
                { k: "6", v: "print divisions" },
                { k: "2", v: "user journeys" },
                { k: "1", v: "owned platform" },
              ].map((s) => (
                <div key={s.v}>
                  <dt className="display text-3xl">{s.k}</dt>
                  <dd className="spec mt-1 text-ink-soft">{s.v}</dd>
                </div>
              ))}
            </dl>
          </div>

          <div className="relative hidden lg:block">
            <div className="card p-4">
              <div className="flex items-center justify-between">
                <p className="eyebrow">Job ticket</p>
                <span className="chip bg-amber-100 text-amber-900">Proof</span>
              </div>
              <div className="mt-4 aspect-[4/5] overflow-hidden rounded-[2px] border border-line">
                <Image
                    src={imageMap.get("race-numbers") ?? "/gallery/race-numbers.jpg"}
                  alt="Printed race bib numbers"
                  width={1184}
                  height={880}
                  priority
                  className="h-full w-full object-cover"
                />
              </div>
              <div className="mt-4 space-y-1.5">
                <div className="flex justify-between text-sm">
                  <span className="text-ink-soft">Product</span>
                  <span className="font-semibold">Race Numbers</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-ink-soft">Size / stock</span>
                  <span className="spec">150 × 200 · Tyvek</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-ink-soft">Quantity</span>
                  <span className="spec">250 · 10% off</span>
                </div>
                <div className="flex justify-between border-t border-line pt-2 text-sm">
                  <span className="text-ink-soft">Total inc GST</span>
                  <span className="spec font-semibold">{money(41_820)}</span>
                </div>
              </div>
            </div>
            <p className="spec mt-3 text-ink-soft">DH-2026-000102 · variable data attached · 250 rows</p>
          </div>
        </div>
      </section>

      {/* ------------------------------------------------------------ divisions */}
      <section id="divisions" className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="eyebrow">01 — catalogue</p>
            <h2 className="display mt-3 text-3xl sm:text-4xl">Six divisions, equal weight.</h2>
          </div>
          <p className="max-w-md text-sm text-ink-soft">
            Every product is parameter driven: one listing covers every size, stock and quantity, so nothing is buried
            under a hundred near-duplicate SKUs.
          </p>
        </div>

        <CatalogueSearch divisions={visibleDivisions} products={visibleProducts} imageMap={Object.fromEntries(imageMap)} />

        <div className="hidden mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {visibleDivisions.map((division, i) => {
            const product = productsByDivision.get(division.slug);
            if (!product) return null;
            return (
              <Link key={division.slug} href={`/products?division=${division.slug}`} className="tile group">
                <div className="relative aspect-[4/3] overflow-hidden border-b border-line">
                  <Image
                    src={imageMap.get(product.slug) ?? `/gallery/${division.slug}.jpg`}
                    alt={division.name}
                    width={1184}
                    height={880}
                    className="tile-art h-full w-full object-cover"
                    sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                  />
                  <span className="absolute left-3 top-3 rounded-[2px] bg-paper-soft/95 px-2 py-1 spec">
                    {String(i + 1).padStart(2, "0")} / {division.short}
                  </span>
                </div>
                <div className="p-4">
                  <h3 className="text-lg font-semibold tracking-tight">{division.name}</h3>
                  <p className="mt-1 min-h-[2.5rem] text-sm text-ink-soft">{division.blurb}</p>
                  <div className="mt-3 flex items-center justify-between border-t border-line pt-3">
                    <span className="spec text-ink-soft">
                      from {money(fromPrice(product))} · {product.turnaround}
                    </span>
                    <span className="spec text-accent group-hover:underline">Configure →</span>
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      </section>

      {/* ----------------------------------------------------------- calculator */}
      <section id="calculator" className="border-y border-line bg-paper-soft/60">
        <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="eyebrow">02 — instant calculator</p>
              <h2 className="display mt-3 text-3xl sm:text-4xl">No quote forms. No waiting.</h2>
            </div>
            <p className="max-w-md text-sm text-ink-soft">
              Per-unit price recalculates on every change — size, stock, quantity. Volume discounts apply from 100
              units and GST is shown before you commit.
            </p>
          </div>
          <div className="mt-8">
            <PriceCalculator products={visibleProducts} />
          </div>
        </div>
      </section>

      {/* -------------------------------------------------------------- process */}
      <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
        <p className="eyebrow">03 — how a job runs</p>
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            {
              n: "01",
              t: "Configure",
              d: "Choose division, size, stock and quantity. The price is live, GST inclusive, with volume tiers already applied.",
            },
            {
              n: "02",
              t: "Design or upload",
              d: "Build artwork in-browser — locked to the print area — or send finished PDF, SVG or AI files.",
            },
            {
              n: "03",
              t: "Proof & approve",
              d: "Every revision is stored as v1, v2… Approve the one you want printed. Change requests are logged against the version.",
            },
            {
              n: "04",
              t: "Print & dispatch",
              d: "Approval unlocks the press file: 300 dpi PDF with bleed, PNG preview, and one artwork per CSV row where needed.",
            },
          ].map((step) => (
            <div key={step.n} className="card p-5">
              <p className="spec text-accent">{step.n}</p>
              <h3 className="mt-3 text-base font-semibold">{step.t}</h3>
              <p className="mt-2 text-sm leading-relaxed text-ink-soft">{step.d}</p>
            </div>
          ))}
        </div>
      </section>

      {/* -------------------------------------------------------------- platform */}
      <section className="border-y border-line bg-ink text-paper">
        <div className="mx-auto grid max-w-6xl gap-10 px-4 py-16 sm:px-6 lg:grid-cols-2">
          <div>
            <p className="eyebrow text-paper/50">04 — customer side</p>
            <h2 className="display mt-3 text-3xl sm:text-4xl">A dashboard that remembers the job.</h2>
            <ul className="mt-6 space-y-3 text-sm text-paper/75">
              {[
                "Order history with live pipeline status",
                "Saved proofs, versions and approval trail",
                "Saved designs and one-click reorder",
                "Downloadable GST invoices and receipts",
              ].map((item) => (
                <li key={item} className="flex gap-3">
                  <span className="text-accent">—</span>
                  {item}
                </li>
              ))}
            </ul>
            <Link href={user ? "/account" : "/login"} className="btn btn-primary mt-8">
              {user ? "Open your dashboard" : "Sign in to the dashboard"}
            </Link>
          </div>
          <div>
            <p className="eyebrow text-paper/50">05 — production side</p>
            <h2 className="display mt-3 text-3xl sm:text-4xl">One queue, quote to dispatch.</h2>
            <ul className="mt-6 space-y-3 text-sm text-paper/75">
              {[
                "Searchable job database filterable by status, division, customer and date",
                "Ready-for-production flag on every job",
                "Press PDFs, PNGs and per-row variable data in one download",
                "Pipeline stages, reports and an archive of completed work",
              ].map((item) => (
                <li key={item} className="flex gap-3">
                  <span className="text-accent">—</span>
                  {item}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* --------------------------------------------------------------- gallery */}
      <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="eyebrow">06 — recent work</p>
            <h2 className="display mt-3 text-3xl sm:text-4xl">Made on this kit.</h2>
          </div>
          <Link href="/gallery" className="btn btn-ghost">
            Open the gallery
          </Link>
        </div>
        <div className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {visibleDivisions.map((d) => (
            <Link key={d.slug} href={`/gallery#${d.slug}`} className="group block">
              <div className="aspect-square overflow-hidden rounded-[3px] border border-line">
                <Image
                  src={imageMap.get(productsByDivision.get(d.slug)?.slug ?? "") ?? `/gallery/${d.slug}.jpg`}
                  alt={d.name}
                  width={1184}
                  height={880}
                  className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                  sizes="(max-width: 640px) 50vw, 16vw"
                />
              </div>
              <p className="spec mt-2 text-ink-soft group-hover:text-ink">{d.short}</p>
            </Link>
          ))}
        </div>
      </section>
    </>
  );
}
