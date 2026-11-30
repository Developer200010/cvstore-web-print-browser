import Link from "next/link";
import Image from "next/image";
import type { Metadata } from "next";
import { DIVISIONS, money, priceOrder } from "@/lib/catalog";
import { getActiveCatalogueSlugs, getCatalogueProducts } from "@/lib/catalog-visibility";
import { getCatalogueImages } from "@/lib/catalog-media";

export const metadata: Metadata = {
  title: "Gallery",
  description: "Recent print work organised by product family.",
};

const NOTES: Record<string, { client: string; job: string; spec: string }[]> = {
  labels: [
    { client: "Pennine Preserves", job: "Seasonal jam range", spec: "75 × 50 mm · matte vinyl · 2,400 labels" },
    { client: "Calder Coffee Roasters", job: "Origin stickers", spec: "50 × 50 mm · gloss vinyl · 6,000 labels" },
  ],
  "race-numbers": [
    { client: "Fell & Dale RC", job: "Autumn series bibs", spec: "150 × 200 mm · Tyvek · 250 numbered, CSV merge" },
    { client: "Yorkshire Cyclocross", job: "Youth race numbers", spec: "100 × 150 mm · PVC · 180 numbers" },
  ],
  "mtb-boards": [
    { client: "Stoodley Trail Centre", job: "Course direction boards", spec: "A2 · 5 mm correx · 24 boards" },
    { client: "Peak Bike Park", job: "Sponsor boards", spec: "600 × 400 mm · aluminium composite · 8 boards" },
  ],
  stamps: [
    { client: "Bakehouse Lane", job: "Loyalty stamp", spec: "38 × 14 mm · self-inking · black ink" },
    { client: "Kingston Print Room", job: "Studio stamp", spec: "58 × 22 mm · pre-inked · blue ink" },
  ],
  trophies: [
    { client: "Fell & Dale RC", job: "Championship awards", spec: "150 × 200 mm · optical glass · 12 awards" },
    { client: "Calder Valley Trail", job: "Podium trophies", spec: "180 × 240 mm · brushed metal · 6 awards" },
  ],
  "laser-cut": [
    { client: "Hebden Makers", job: "Signage letters", spec: "3 mm birch ply · engraved faces" },
    { client: "Pennine Preserves", job: "Market display props", spec: "6 mm birch ply · cut and engraved" },
  ],
};

export default async function GalleryPage() {
  const activeSlugs = await getActiveCatalogueSlugs();
  const catalogProducts = await getCatalogueProducts();
  const visibleDivisions = DIVISIONS.filter((division) => catalogProducts.some((product) => product.division === division.slug && activeSlugs.has(product.slug)));
  const imageMap = await getCatalogueImages(visibleDivisions.map((division) => catalogProducts.find((product) => product.division === division.slug)!.slug));
  return (
    <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
      <p className="eyebrow">Gallery</p>
      <h1 className="display mt-3 text-4xl sm:text-5xl">Work off the press.</h1>
      <p className="mt-4 max-w-2xl text-ink-soft">
        Real jobs from the six divisions, organised by product family. Every one of these started as a configuration,
        a design and an approved proof on this platform.
      </p>

      <div className="mt-10 space-y-14">
        {visibleDivisions.map((division, index) => {
          const product = catalogProducts.find((p) => p.division === division.slug)!;
          const price = priceOrder(product, {
            sizeId: product.sizes[0].id,
            materialId: product.materials[0].id,
            quantity: product.minQty,
          });
          return (
            <section key={division.slug} id={division.slug} className="scroll-mt-24">
              <div className="grid gap-6 lg:grid-cols-[1.1fr_0.9fr] lg:items-center">
                <div className="overflow-hidden rounded-[4px] border border-line">
                  <Image
                    src={imageMap.get(product.slug) ?? `/gallery/${division.slug}.jpg`}
                    alt={division.name}
                    width={1184}
                    height={880}
                    className="w-full object-cover"
                    sizes="(max-width: 1024px) 100vw, 55vw"
                  />
                </div>
                <div>
                  <p className="eyebrow">
                    {String(index + 1).padStart(2, "0")} · {division.short}
                  </p>
                  <h2 className="display mt-2 text-2xl sm:text-3xl">{division.name}</h2>
                  <p className="mt-3 text-sm text-ink-soft">{division.blurb}</p>

                  <ul className="mt-5 space-y-3">
                    {(NOTES[division.slug] ?? []).map((note) => (
                      <li key={note.job} className="border-l-2 border-accent/60 pl-3">
                        <p className="text-sm font-semibold">{note.job}</p>
                        <p className="text-sm text-ink-soft">{note.client}</p>
                        <p className="spec mt-0.5 text-ink-soft">{note.spec}</p>
                      </li>
                    ))}
                  </ul>

                  <div className="mt-5 flex flex-wrap items-center gap-3">
                    <Link href={`/products/${product.slug}`} className="btn btn-dark">
                      Configure {product.name} — from {money(price.total)}
                    </Link>
                    <span className="spec text-ink-soft">{product.turnaround}</span>
                  </div>
                </div>
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
