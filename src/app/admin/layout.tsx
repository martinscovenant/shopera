import Link from "next/link";
import type { ReactNode } from "react";

export const dynamic = "force-dynamic";

export default function AdminLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <div className="admin-root">
      <header className="admin-topbar">
        <Link href="/" className="admin-brand">SHOPERA <span>ADMIN</span></Link>
        <nav aria-label="Admin navigation" className="admin-nav">
          <Link href="/admin/catalogue">Catalogue</Link>
          <Link href="/admin/stockkeeping">Stockkeeping</Link>
          <Link href="/admin/pricing">Markets &amp; pricing</Link>
          <Link href="/">View storefront</Link>
        </nav>
        <span className="admin-local-badge">LOCAL PREVIEW</span>
      </header>
      <main className="admin-main">{children}</main>
    </div>
  );
}
