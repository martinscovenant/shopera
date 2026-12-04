import Image from "next/image";
import Link from "next/link";
import type { StorefrontProductCard } from "@/modules/catalogue/services/storefront";

export function StorefrontProductCardView({ product }: { product: StorefrontProductCard }) {
  return (
    <article className="storefront-product-card">
      <Link href={`/products/${product.slug}`} className="storefront-product-image-link">
        {product.imageUrl ? (
          <Image
            className="storefront-product-image"
            src={product.imageUrl}
            alt={product.imageAlt ?? product.name}
            width={720}
            height={900}
            unoptimized
            sizes="(max-width: 700px) 48vw, (max-width: 1100px) 33vw, 25vw"
          />
        ) : (
          <div className="storefront-product-placeholder" aria-label="Product image not available">
            <span>SHOPERA</span>
          </div>
        )}
        <span className="storefront-product-view">View piece</span>
      </Link>
      <div className="storefront-product-meta">
        <div>
          <p className="storefront-product-category">{product.brandName ?? product.categoryName}</p>
          <Link href={`/products/${product.slug}`} className="storefront-product-name">{product.name}</Link>
        </div>
        <div className="storefront-product-price">
          {product.priceLabel ? (
            <>
              {product.compareAtLabel ? <s>{product.compareAtLabel}</s> : null}
              <strong>{product.priceLabel}</strong>
            </>
          ) : (
            <span>Price unavailable in this market</span>
          )}
        </div>
      </div>
    </article>
  );
}
