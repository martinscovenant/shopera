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
          <div>
            <span className="footer-heading">Explore</span>
            <Link href="/shop">Shop all</Link>
            <Link href="/shop">Fashion</Link>
            <Link href="/shop">Beauty</Link>
          </div>
          <div>
            <span className="footer-heading">Help</span>
            <span>Contact information coming soon</span>
            <span>Delivery details coming soon</span>
            <span>Returns information coming soon</span>
          </div>
          <div>
            <span className="footer-heading">About</span>
            <Link href="/#about">Our story</Link>
            <Link href="/#about">Our approach</Link>
          </div>
        </div>
      </div>
      <div className="footer-bottom">
        <span>© {new Date().getFullYear()} Shopera</span>
        <span>Discover more. Shop thoughtfully.</span>
        <span>Market-specific prices shown where configured</span>
      </div>
    </footer>
  );
}
