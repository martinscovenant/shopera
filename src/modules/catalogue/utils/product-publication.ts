export interface ProductPublicationReadiness {
  categoryIsActive: boolean;
  hasProductImage: boolean;
  hasActiveVariant: boolean;
  hasPricesForAllActiveVariants: boolean;
}

/**
 * A draft can be published only when the minimum customer-facing catalogue
 * requirements are met for Shopera's initial Nigeria / NGN market.
 */
export function getProductPublicationBlockers(
  readiness: ProductPublicationReadiness,
): string[] {
  const blockers: string[] = [];

  if (!readiness.categoryIsActive) {
    blockers.push("Activate the product category");
  }
  if (!readiness.hasProductImage) {
    blockers.push("Add at least one product image");
  }
  if (!readiness.hasActiveVariant) {
    blockers.push("Add at least one active product variant");
  }
  if (!readiness.hasPricesForAllActiveVariants) {
    blockers.push(
      "Add a price for every active variant in the active Nigeria / NGN default price list",
    );
  }

  return blockers;
}
