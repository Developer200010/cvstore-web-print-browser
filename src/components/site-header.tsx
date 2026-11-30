import Link from "next/link";
import { signOutAction } from "@/app/actions";
import { getCurrentUser } from "@/lib/auth";
import { DIVISIONS } from "@/lib/catalog";
import { getCatalogueProducts } from "@/lib/catalog-visibility";
import { getActiveCatalogueSlugs } from "@/lib/catalog-visibility";
import { LogoutButton } from "@/components/logout-button";

export async function SiteHeader() {
  const user = await getCurrentUser();
  const activeSlugs = await getActiveCatalogueSlugs();
  const products = await getCatalogueProducts();
  const visibleDivisions = DIVISIONS.filter((division) => products.some((product) => product.division === division.slug && activeSlugs.has(product.slug)));

  return (
    <header className="sticky top-0 z-40 border-b border-line bg-paper/95 backdrop-blur supports-[backdrop-filter]:bg-paper/80 no-print">
      <div className="mx-auto flex h-16 max-w-6xl items-center gap-4 px-4 sm:px-6">
        <Link href="/" className="group flex items-center gap-2.5">
          <span className="leading-none">
            <span className="display block text-[15px] tracking-[-0.02em] sm:text-base">DIGITAL HEROES</span>
            <span className="eyebrow hidden sm:block">web-to-print · est. 2016</span>
          </span>
        </Link>

        <nav className="ml-auto hidden items-center gap-1 md:flex">
          <details className="group relative">
            <summary className="btn btn-ghost cursor-pointer list-none border-transparent bg-transparent px-3 py-2 text-ink hover:bg-white">
              Products
              <span aria-hidden className="spec text-ink-soft">▾</span>
            </summary>
            <div className="absolute left-0 top-full mt-2 w-72 rounded-[4px] border border-line bg-paper-soft p-1.5 shadow-[0_20px_50px_-30px_rgba(20,20,15,0.6)]">
              {visibleDivisions.map((d) => (
                <Link
                  key={d.slug}
                  href={`/products?division=${d.slug}`}
                  className="block rounded-[3px] px-3 py-2 hover:bg-white"
                >
                  <span className="block text-sm font-semibold">{d.name}</span>
                  <span className="spec block text-ink-soft">{d.blurb.split(".")[0]}</span>
                </Link>
              ))}
            </div>
          </details>
          <Link href="/products" className="btn btn-ghost border-transparent bg-transparent px-3 py-2 hover:bg-white">
            Shop
          </Link>
          <Link href="/gallery" className="btn btn-ghost border-transparent bg-transparent px-3 py-2 hover:bg-white">
            Gallery
          </Link>
          <Link href="/#calculator" className="btn btn-ghost border-transparent bg-transparent px-3 py-2 hover:bg-white">
            Price calculator
          </Link>
        </nav>

        <div className="ml-auto flex items-center gap-2 md:ml-0">
          {user ? (
            <>
              <Link href={user.role === "admin" ? "/admin" : "/account"} className="btn btn-dark px-3 py-2">
                <span className="hidden sm:inline">Dashboard</span>
                <span className="sm:hidden">Account</span>
              </Link>
              <LogoutButton />
              <form action={signOutAction} className="hidden">
                <button type="submit" className="btn btn-ghost px-2.5 py-2" aria-label="Sign out">
                  ⎋
                </button>
              </form>
            </>
          ) : (
            <>
              <Link href="/login" className="btn btn-ghost px-3 py-2">
                Sign in
              </Link>
              <Link href="/signup" className="btn btn-primary px-3 py-2">
                Start an order
              </Link>
            </>
          )}
        </div>
      </div>

      <div className="border-t border-line/70 bg-paper-soft/60 md:hidden">
        <div className="mx-auto flex max-w-6xl gap-4 overflow-x-auto px-4 py-2">
          {visibleDivisions.map((d) => (
            <Link key={d.slug} href={`/products?division=${d.slug}`} className="spec whitespace-nowrap text-ink-soft">
              {d.short}
            </Link>
          ))}
          <Link href="/gallery" className="spec whitespace-nowrap text-ink-soft">
            Gallery
          </Link>
        </div>
      </div>
    </header>
  );
}
