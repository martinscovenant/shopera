import Link from "next/link";
import { Search } from "lucide-react";
import { StorefrontHeader } from "@/components/storefront-header";
import { StorefrontFooter } from "@/components/storefront-footer";
import { StorefrontProductCardView } from "@/components/storefront-product-card";
import type {
  StorefrontCategory,
  StorefrontProductCard,
} from "@/modules/catalogue/services/storefront";
import type { StorefrontMarketSelection } from "@/modules/markets/services/markets";

interface Props {
  title: string;
  description: string;
  products: StorefrontProductCard[];
  categories: StorefrontCategory[];
  market: StorefrontMarketSelection | null;
  activeCategorySlug?: string;
  searchTerm?: string;
  returnTo: string;
}

export function StorefrontListingPage({
  title,
  description,
  products,
  categories,
  market,
  activeCategorySlug,
  searchTerm = "",
  returnTo,
}: Props) {
  return (
    <>
      <div className="announcement-bar">A considered collection, selected for you <span>—</span> Discover Shopera</div>
      <StorefrontHeader returnTo={returnTo} />
      <main className="storefront-listing-page">
        <div className="storefront-breadcrumb"><Link href="/">Home</Link><span>/</span><Link href="/shop">Shop</Link>{activeCategorySlug ? <><span>/</span><span>{title}</span></> : null}</div>
        <section className="storefront-listing-heading">
          <div>
            <p className="eyebrow"><span className="eyebrow-line" /> THE SHOPERA COLLECTION</p>
            <h1>{title}</h1>
            <p>{description}</p>
          </div>
          <form action="/shop" method="get" className="storefront-search-form" role="search">
            <Search size={17} strokeWidth={1.5} />
            <label className="sr-only" htmlFor="storefront-search">Search products</label>
            <input id="storefront-search" name="q" type="search" maxLength={100} placeholder="Search pieces" defaultValue={searchTerm} />
            <button type="submit">Search</button>
          </form>
        </section>
        <div className="storefront-listing-context">
          <nav className="storefront-category-nav" aria-label="Shop categories">
            <Link href="/shop" aria-current={!activeCategorySlug ? "page" : undefined}>All pieces</Link>
            {categories.map((category) => (
              <Link
                href={`/category/${category.slug}`}
                key={category.id}
                aria-current={activeCategorySlug === category.slug ? "page" : undefined}
              >
                {category.name}
              </Link>
            ))}
          </nav>
          <p>{market ? `Shopping in ${market.name} · ${market.currencyCode}` : "Market pricing is not available yet"}</p>
        </div>
        <div className="storefront-results-heading">
          <span>{products.length} {products.length === 1 ? "piece" : "pieces"}</span>
          <span>Thoughtfully selected</span>
        </div>
        {products.length > 0 ? (
          <div className="storefront-product-grid">
            {products.map((product, index) => <StorefrontProductCardView key={product.id} product={product} index={index} />)}
          </div>
        ) : (
          <div className="storefront-empty-state">
            <span className="eyebrow">A MOMENT OF DISCOVERY</span>
            <h2>No pieces to show just yet.</h2>
            <p>Try another search or browse all of our collection as it grows.</p>
            <Link className="text-link" href="/shop">Explore all pieces</Link>
          </div>
        )}
      </main>
      <StorefrontFooter />
    </>
  );
}
