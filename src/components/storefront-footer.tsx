import Link from "next/link";

export function StorefrontFooter() {
  return (
    <footer className="site-footer">
      <div className="footer-main">
        <div>
          <Link href="/" className="wordmark footer-wordmark">SHOPERA</Link>
          <p className="footer-note">A considered collection of fashion, beauty and everyday favourites.</p>
        </div>
        <div className="footer-links">
          <div><span className="footer-heading">Explore</span><Link href="#collections">New arrivals</Link><Link href="#collections">Fashion</Link><Link href="#collections">Beauty</Link></div>
          <div><span className="footer-heading">Help</span><Link href="#help">Contact</Link><Link href="#help">Delivery</Link><Link href="#help">Returns</Link></div>
          <div><span className="footer-heading">About</span><Link href="#about">Our story</Link><Link href="#about">Our approach</Link></div>
        </div>
      </div>
      <div className="footer-bottom"><span>© {new Date().getFullYear()} Shopera</span><span>Discover more. Shop thoughtfully.</span><span>Prices shown at checkout by market</span></div>
    </footer>
  );
}
