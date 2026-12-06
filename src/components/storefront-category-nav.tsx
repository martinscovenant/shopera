"use client";

import Link from "next/link";
import { motion } from "motion/react";
import type { StorefrontCategory } from "@/modules/catalogue/services/storefront";

export function StorefrontCategoryNav({
  categories,
  activeCategorySlug,
}: {
  categories: StorefrontCategory[];
  activeCategorySlug?: string;
}) {
  return (
    <nav className="storefront-category-nav" aria-label="Shop categories">
      <Link
        href="/shop"
        className="storefront-category-link"
        aria-current={!activeCategorySlug ? "page" : undefined}
      >
        All pieces
        {!activeCategorySlug ? (
          <motion.span className="storefront-category-indicator" layoutId="shopera-category-indicator" />
        ) : null}
      </Link>
      {categories.map((category) => {
        const isActive = activeCategorySlug === category.slug;
        return (
          <Link
            href={`/category/${category.slug}`}
            key={category.id}
            className="storefront-category-link"
            aria-current={isActive ? "page" : undefined}
          >
            {category.name}
            {isActive ? (
              <motion.span className="storefront-category-indicator" layoutId="shopera-category-indicator" />
            ) : null}
          </Link>
        );
      })}
    </nav>
  );
}
