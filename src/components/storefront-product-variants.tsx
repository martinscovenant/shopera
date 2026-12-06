"use client";

import { useState } from "react";
import { motion } from "motion/react";
import { Check, ShoppingBag } from "lucide-react";
import type { StorefrontProductVariant } from "@/modules/catalogue/services/storefront";
import { useStorefrontCart } from "@/modules/cart/storefront-cart-context";

interface ProductSnapshot {
  id: string;
  name: string;
  slug: string;
  imageUrl: string;
  imageAlt: string;
}

interface MarketSnapshot {
  marketCode: string;
  marketName: string;
}

export function StorefrontProductVariants({
  variants,
  product,
  market,
}: {
  variants: StorefrontProductVariant[];
  product: ProductSnapshot;
  market: MarketSnapshot;
}) {
  const selectable = variants.filter((variant) => variant.priceLabel && variant.amountMinor !== null);
  const [selectedId, setSelectedId] = useState(selectable[0]?.id ?? "");
  const [added, setAdded] = useState(false);
  const selected = variants.find((variant) => variant.id === selectedId);
  const { addItem } = useStorefrontCart();

  if (variants.length === 0) {
    return <p className="storefront-unavailable-note">This product has no active variants at the moment.</p>;
  }

  const handleAddToBag = () => {
    if (!selected || selected.amountMinor === null || !selected.currencyCode || selected.minorUnit === null) return;
    const optionLabel = Object.entries(selected.optionValues)
      .map(([key, value]) => `${key}: ${value}`)
      .join(" · ") || "Selected option";

    addItem({
      productId: product.id,
      productSlug: product.slug,
      productName: product.name,
      imageUrl: product.imageUrl,
      imageAlt: product.imageAlt,
      variantId: selected.id,
      optionLabel,
      sku: selected.sku,
      marketCode: market.marketCode,
      marketName: market.marketName,
      currencyCode: selected.currencyCode,
      minorUnit: selected.minorUnit,
      amountMinor: selected.amountMinor,
    });
    setAdded(true);
  };

  return (
    <section className="storefront-variant-picker" aria-label="Product options">
      <div className="storefront-variant-heading">
        <span>Available options</span>
        <span>{selectable.length} priced {selectable.length === 1 ? "option" : "options"}</span>
      </div>
      <div className="storefront-variant-list">
        {variants.map((variant, index) => {
          const optionLabel = Object.entries(variant.optionValues)
            .map(([key, value]) => `${key}: ${value}`)
            .join(" · ") || `Option ${index + 1}`;
          const isUnavailable = !variant.priceLabel || variant.amountMinor === null;
          return (
            <button
              key={variant.id}
              type="button"
              className="storefront-variant-option"
              data-selected={selectedId === variant.id}
              disabled={isUnavailable}
              aria-pressed={selectedId === variant.id}
              onClick={() => {
                setSelectedId(variant.id);
                setAdded(false);
              }}
            >
              <span>{optionLabel}</span>
              <strong>{variant.priceLabel ?? "Price unavailable"}</strong>
            </button>
          );
        })}
      </div>
      {selected?.priceLabel ? (
        <div className="storefront-selected-price">
          <span>Selected option</span>
          <strong>{selected.priceLabel}</strong>
          {selected.compareAtLabel ? <s>{selected.compareAtLabel}</s> : null}
        </div>
      ) : (
        <p className="storefront-unavailable-note">No active option has a configured price in this market.</p>
      )}
      <motion.button
        type="button"
        className="storefront-add-to-bag"
        disabled={!selected || !selected.priceLabel || selected.amountMinor === null}
        whileTap={{ scale: 0.985 }}
        onClick={handleAddToBag}
      >
        {added ? <><Check size={16} /> Added to bag</> : <><ShoppingBag size={16} /> Add to bag</>}
      </motion.button>
      <p className="storefront-checkout-note">Items are saved in your guest bag. Stock is not reserved until an order is placed.</p>
    </section>
  );
}
