import Link from "next/link";
import { DIVISIONS } from "@/lib/catalog";
import { getCatalogueProducts, getActiveCatalogueSlugs } from "@/lib/catalog-visibility";

export async function SiteFooter() {
  const activeSlugs = await getActiveCatalogueSlugs();
  const products = await getCatalogueProducts();
  const visibleDivisions = DIVISIONS.filter((division) => products.some((product) => product.division === division.slug && activeSlugs.has(product.slug)));
  return (
    <footer className="mt-20 border-t border-line bg-ink text-paper no-print">
      <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
        <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <p className="display text-2xl">DIGITAL HEROES</p>
            <p className="mt-3 max-w-xs text-sm text-paper/70">
              A print house under one roof: six divisions, one platform, files ready for the press the moment an order
              lands.
            </p>
          </div>
          <div>
            <p className="eyebrow text-paper/50">Divisions</p>
            <ul className="mt-3 space-y-2 text-sm">
              {visibleDivisions.map((d) => (
                <li key={d.slug}>
                  <Link href={`/products?division=${d.slug}`} className="text-paper/80 hover:text-white">
                    {d.name}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <p className="eyebrow text-paper/50">Platform</p>
            <ul className="mt-3 space-y-2 text-sm">
              <li>
                <Link href="/#calculator" className="text-paper/80 hover:text-white">
                  Instant price calculator
                </Link>
              </li>
              <li>
                <Link href="/gallery" className="text-paper/80 hover:text-white">
                  Work gallery
                </Link>
              </li>
              <li>
                <Link href="/account" className="text-paper/80 hover:text-white">
                  Customer dashboard
                </Link>
              </li>
              <li>
                <Link href="/login" className="text-paper/80 hover:text-white">
                  Production console
                </Link>
              </li>
            </ul>
          </div>
          <div>
            <p className="eyebrow text-paper/50">Studio</p>
            <address className="mt-3 not-italic text-sm text-paper/80">
              Unit 4, Calder Works
              <br />
              Hebden Bridge HX7 8AA
              <br />
              <a href="mailto:studio@digitalheroes.co.in" className="underline decoration-paper/30 hover:text-white">
                studio@digitalheroes.co.in
              </a>
            </address>
          </div>
        </div>

        <div className="mt-12 flex flex-col gap-2 border-t border-paper/15 pt-6 text-xs text-paper/50 sm:flex-row sm:items-center sm:justify-between">
          <p className="spec">© 2026 Digital Heroes</p>
          <p className="spec">
            Digital press · 300 dpi minimum · VAT inclusive pricing
          </p>
        </div>
      </div>
    </footer>
  );
}
