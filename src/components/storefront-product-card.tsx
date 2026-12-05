"use client";

import Link from "next/link";
import { motion } from "motion/react";
import { StorefrontImage } from "@/components/storefront-image";
import { StorefrontSharedImage } from "@/components/storefront-shared-image";
import type { StorefrontProductCard } from "@/modules/catalogue/services/storefront";

export function StorefrontProductCardView({
  product,
  index = 0,
}: {
  product: StorefrontProductCard;
  index?: number;
}) {
  return (
    <motion.article
      className="storefront-product-card"
      initial={{ opacity: 0, y: 28, filter: "blur(5px)" }}
      whileInView={{ opacity: 1, y: 0, filter: "blur(0px)" }}
      viewport={{ once: true, amount: 0.12 }}
      whileHover={{ y: -5 }}
      transition={{
        duration: 0.72,
        delay: Math.min(index % 4, 3) * 0.065,
        ease: [0.22, 1, 0.36, 1],
      }}
    >
      <Link href={`/products/${product.slug}`} className="storefront-product-image-link">
        <StorefrontSharedImage
          layoutId={`product-image-${product.id}`}
          className="storefront-product-image-shared"
        >
          <StorefrontImage
            className="storefront-product-image"
            src={product.imageUrl}
            alt={product.imageAlt}
            width={720}
            height={900}
            sizes="(max-width: 700px) 48vw, (max-width: 1100px) 33vw, 25vw"
          />
        </StorefrontSharedImage>
        <span className="storefront-product-view">View piece</span>
      </Link>
      <div className="storefront-product-meta">
        <div>
          <p className="storefront-product-category">{product.brandName ?? product.categoryName}</p>
          <Link href={`/products/${product.slug}`} className="storefront-product-name">{product.name}</Link>
        </div>
        <div className="storefront-product-price">
          {product.compareAtLabel ? <s>{product.compareAtLabel}</s> : null}
          <strong>{product.priceLabel}</strong>
        </div>
      </div>
    </motion.article>
  );
}
