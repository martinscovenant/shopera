import { ArrowDownRight, ArrowRight, MoveUpRight } from "lucide-react";
import { StorefrontHeader } from "@/components/storefront-header";
import { StorefrontFooter } from "@/components/storefront-footer";

const categories = [
  { number: "01", name: "Fashion", note: "Pieces to make your own", tone: "fashion-art" },
  { number: "02", name: "Shoes & bags", note: "The finishing touches", tone: "accessory-art" },
  { number: "03", name: "Beauty", note: "Everyday rituals, reimagined", tone: "beauty-art" },
];

export default function HomePage() {
  return (
    <>
      <div className="announcement-bar">A new way to discover style <span>—</span> Shopera is taking shape</div>
      <StorefrontHeader />
      <main>
        <section className="hero-section">
          <div className="hero-copy">
            <p className="eyebrow"><span className="eyebrow-line" /> THE SHOPERA EDITION · 001</p>
            <h1>Discover<br /><em>more.</em></h1>
            <p className="hero-description">A considered world of fashion, accessories and beauty. Find the pieces that feel like you.</p>
            <a className="text-link" href="#collections">Explore the edit <ArrowRight size={16} strokeWidth={1.5} /></a>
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
          <a className="scroll-cue" href="#collections"><ArrowDownRight size={17} /> SCROLL TO DISCOVER</a>
        </section>

        <section className="intro-strip" id="about">
          <p className="eyebrow">A NOTE FROM SHOPERA</p>
          <p className="intro-statement">Good style is personal. <em>Finding it should feel effortless.</em></p>
          <p className="intro-support">We bring together fashion, accessories and beauty in one considered shopping destination — with room for your own point of view.</p>
        </section>

        <section className="collection-section" id="collections">
          <div className="section-heading">
            <div><p className="eyebrow">THE DEPARTMENTS</p><h2>Find your <em>favourite.</em></h2></div>
            <a className="text-link" href="#collections">View all departments <MoveUpRight size={15} /></a>
          </div>
          <div className="category-grid">
            {categories.map((category) => (
              <a className="category-card" href="#collections" key={category.number}>
                <div className={`category-art ${category.tone}`}><span className="category-number">{category.number}</span><span className="category-art-mark">S.</span></div>
                <div className="category-meta"><div><h3>{category.name}</h3><p>{category.note}</p></div><span className="category-arrow"><ArrowRight size={17} /></span></div>
              </a>
            ))}
          </div>
        </section>

        <section className="closing-banner">
          <p className="eyebrow">YOUR STYLE, YOUR STORY</p>
          <h2>Make room for<br /><em>something lovely.</em></h2>
          <a className="light-link" href="#collections">Discover Shopera <ArrowRight size={16} /></a>
        </section>
      </main>
      <StorefrontFooter />
    </>
  );
}
