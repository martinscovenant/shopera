import { describe, expect, it } from "vitest";
import { getProductPublicationBlockers } from "@/modules/catalogue/utils/product-publication";

describe("product publication readiness", () => {
  it("allows publication only after all required storefront data exists", () => {
    expect(getProductPublicationBlockers({
      categoryIsActive: true,
      hasProductImage: true,
      hasActiveVariant: true,
      hasPricesForAllActiveVariants: true,
    })).toEqual([]);
  });

  it("blocks a product without an active category", () => {
    expect(getProductPublicationBlockers({
      categoryIsActive: false,
      hasProductImage: true,
      hasActiveVariant: true,
      hasPricesForAllActiveVariants: true,
    })).toContain("Activate the product category");
  });

  it("blocks a product without an image", () => {
    expect(getProductPublicationBlockers({
      categoryIsActive: true,
      hasProductImage: false,
      hasActiveVariant: true,
      hasPricesForAllActiveVariants: true,
    })).toContain("Add at least one product image");
  });

  it("blocks a product without an active variant", () => {
    expect(getProductPublicationBlockers({
      categoryIsActive: true,
      hasProductImage: true,
      hasActiveVariant: false,
      hasPricesForAllActiveVariants: true,
    })).toContain("Add at least one active product variant");
  });

  it("blocks a product when any active variant lacks its default Nigeria / NGN price", () => {
    expect(getProductPublicationBlockers({
      categoryIsActive: true,
      hasProductImage: true,
      hasActiveVariant: true,
      hasPricesForAllActiveVariants: false,
    })).toContain("Add a price for every active variant in the active Nigeria / NGN default price list");
  });

  it("reports every blocker rather than silently publishing an incomplete product", () => {
    expect(getProductPublicationBlockers({
      categoryIsActive: false,
      hasProductImage: false,
      hasActiveVariant: false,
      hasPricesForAllActiveVariants: false,
    })).toHaveLength(4);
  });
});
