import Link from "next/link";
import { Menu, Search, ShoppingBag, UserRound } from "lucide-react";
import { StorefrontMarketSelector } from "@/components/storefront-market-selector";
import { getStorefrontMarketState } from "@/shared/storefront/market-context";

export async function StorefrontHeader({ returnTo = "/" }: { returnTo?: string }) {
  const [{ options, selected }, categories] = await Promise.all([
    getStorefrontMarketState(),
    import("@/modules/catalogue/services/storefront")
      .then(({ listStorefrontCategories }) => listStorefrontCategories(selected)),
  ]);
  const navigation = [
    { label: "Shop all", href: "/shop" },
    { label: "New in", href: "/shop?sort=new" },
    ...categories.slice(0, 5).map((category) => ({
      label: category.name,
      href: `/category/${category.slug}`,
    })),
  ];

  return (
    <header className="site-header">
      <div className="header-inner">
        <details className="mobile-nav-menu">
          <summary className="icon-button mobile-menu" aria-label="Open navigation menu">
            <Menu size={19} strokeWidth={1.5} />
          </summary>
          <nav className="mobile-nav-panel" aria-label="Mobile navigation">
            {navigation.map((item) => <Link key={item.label} href={item.href}>{item.label}</Link>)}
          </nav>
        </details>
        <Link href="/" className="wordmark" aria-label="Shopera home">SHOPERA</Link>
        <nav className="desktop-nav" aria-label="Main navigation">
          {navigation.map((item) => <Link key={item.label} href={item.href}>{item.label}</Link>)}
        </nav>
        <div className="header-actions">
          {selected && options.length > 0 ? (
            <StorefrontMarketSelector options={options} selected={selected} returnTo={returnTo} />
          ) : null}
          <Link className="icon-button search-action" aria-label="Search products" href="/shop">
            <Search size={19} strokeWidth={1.5} />
          </Link>
          <button className="icon-button account-action" aria-label="Account coming soon" type="button" disabled>
            <UserRound size={19} strokeWidth={1.5} />
          </button>
          <button className="icon-button bag-action" aria-label="Shopping bag coming soon" type="button" disabled>
            <ShoppingBag size={19} strokeWidth={1.5} /><span className="bag-count">0</span>
          </button>
        </div>
      </div>
    </header>
  );
}
