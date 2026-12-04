import Link from "next/link";
import { Menu, Search, ShoppingBag, UserRound } from "lucide-react";

const navigation = ["New in", "Women", "Men", "Shoes", "Bags", "Accessories", "Beauty"];

export function StorefrontHeader() {
  return (
    <header className="site-header">
      <div className="header-inner">
        <button className="icon-button mobile-menu" aria-label="Open navigation menu" type="button">
          <Menu size={19} strokeWidth={1.5} />
        </button>
        <Link href="/" className="wordmark" aria-label="Shopera home">SHOPERA</Link>
        <nav className="desktop-nav" aria-label="Main navigation">
          {navigation.map((item) => <Link key={item} href="#collections">{item}</Link>)}
        </nav>
        <div className="header-actions">
          <button className="icon-button search-action" aria-label="Search products" type="button"><Search size={19} strokeWidth={1.5} /></button>
          <button className="icon-button account-action" aria-label="Your account" type="button"><UserRound size={19} strokeWidth={1.5} /></button>
          <button className="icon-button bag-action" aria-label="Shopping bag, 0 items" type="button"><ShoppingBag size={19} strokeWidth={1.5} /><span className="bag-count">0</span></button>
        </div>
      </div>
    </header>
  );
}
