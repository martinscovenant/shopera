"use client";

import { useState } from "react";
import type { StorefrontProductVariant } from "@/modules/catalogue/services/storefront";

export function StorefrontProductVariants({ variants }: { variants: StorefrontProductVariant[] }) {
  const selectable = variants.filter((variant) => variant.priceLabel);
  const [selectedId, setSelectedId] = useState(selectable[0]?.id ?? "");
  const selected = variants.find((variant) => variant.id === selectedId);

  if (variants.length === 0) {
    return <p className="storefront-unavailable-note">This product has no active variants at the moment.</p>;
  }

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
          const isUnavailable = !variant.priceLabel;
          return (
            <button
              key={variant.id}
              type="button"
              className="storefront-variant-option"
              data-selected={selectedId === variant.id}
              disabled={isUnavailable}
              aria-pressed={selectedId === variant.id}
              onClick={() => setSelectedId(variant.id)}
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
      <p className="storefront-checkout-note">Shopping bag and checkout will be introduced in a later release.</p>
    </section>
  );
}
