import Link from "next/link";
import { ArrowDownRight, ArrowRight } from "lucide-react";
import { StorefrontHeader } from "@/components/storefront-header";
import { StorefrontFooter } from "@/components/storefront-footer";

const fallbackCategories = [
  { number: "01", name: "Fashion", note: "Pieces to make your own", tone: "fashion-art", href: "/shop" },
  { number: "02", name: "Shoes & bags", note: "The finishing touches", tone: "accessory-art", href: "/shop" },
  { number: "03", name: "Beauty", note: "Everyday rituals, reimagined", tone: "beauty-art", href: "/shop" },
];

const categoryTones = ["fashion-art", "accessory-art", "beauty-art"];

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const { getStorefrontMarketState } = await import("@/shared/storefront/market-context");
  const marketState = await getStorefrontMarketState();
  const { listStorefrontCategories } = await import("@/modules/catalogue/services/storefront");
  const activeCategories = await listStorefrontCategories(marketState.selected);
  const categories = activeCategories.length > 0
    ? activeCategories.slice(0, 3).map((category, index) => ({
      number: String(index + 1).padStart(2, "0"),
      name: category.name,
      note: category.description ?? "Explore the collection",
      tone: categoryTones[index % categoryTones.length],
      href: `/category/${category.slug}`,
    }))
    : fallbackCategories;

  return (
    <>
      <div className="announcement-bar">A new way to discover style <span>—</span> Explore the Shopera collection</div>
      <StorefrontHeader />
      <main>
        <section className="hero-section">
          <div className="hero-copy">
            <p className="eyebrow"><span className="eyebrow-line" /> THE SHOPERA EDITION · 001</p>
            <h1>Discover<br /><em>more.</em></h1>
            <p className="hero-description">A considered world of fashion, accessories and beauty. Find the pieces that feel like you.</p>
            <Link className="text-link" href="/vitrine">Step inside the virtual store <ArrowRight size={16} strokeWidth={1.5} /></Link>
            <span className="hero-index">01 / 03</span>
          </div>
          <div className="hero-art" aria-label="Abstract editorial campaign artwork">
            <div className="hero-art-backdrop" />
            <div className="hero-arch" />
            <div className="hero-sculpture hero-sculpture-one" />
            <div className="hero-sculpture hero-sculpture-two" />
            <div className="hero-sun" />
            <span className="art-caption">FORM · TEXTURE · EXPRESSION</span>
            <span className="art-side-note">A CURATED POINT OF VIEW</span>
          </div>
          <Link className="scroll-cue" href="/shop"><ArrowDownRight size={17} /> EXPLORE THE COLLECTION</Link>
        </section>

        <section className="intro-strip" id="about">
          <p className="eyebrow">A NOTE FROM SHOPERA</p>
          <p className="intro-statement">Good style is personal. <em>Finding it should feel effortless.</em></p>
          <p className="intro-support">We bring together fashion, accessories and beauty in one considered shopping destination — with room for your own point of view.</p>
        </section>

        <section className="collection-section" id="collections">
          <div className="section-heading">
            <div><p className="eyebrow">THE DEPARTMENTS</p><h2>Find your <em>favourite.</em></h2></div>
            <Link className="text-link" href="/shop">Shop all pieces <ArrowRight size={15} /></Link>
          </div>
          <div className="category-grid">
            {categories.map((category) => (
              <Link className="category-card" href={category.href} key={category.number}>
                <div className={`category-art ${category.tone}`}><span className="category-number">{category.number}</span><span className="category-art-mark">S.</span></div>
                <div className="category-meta"><div><h3>{category.name}</h3><p>{category.note}</p></div><span className="category-arrow"><ArrowRight size={17} /></span></div>
              </Link>
            ))}
          </div>
        </section>

        <section className="closing-banner">
          <p className="eyebrow">YOUR STYLE, YOUR STORY</p>
          <h2>Make room for<br /><em>something lovely.</em></h2>
          <Link className="light-link" href="/shop">Discover Shopera <ArrowRight size={16} /></Link>
        </section>
      </main>
      <StorefrontFooter />
    </>
  );
}
