import { describe, expect, it } from "vitest";
import {
  categoryInputSchema,
  productInputSchema,
  productVariantInputSchema,
  slugify,
} from "../../src/modules/catalogue/validation/catalogue-schemas";

const categoryId = "11111111-1111-4111-8111-111111111111";

describe("catalogue input validation", () => {
  it("normalizes user-facing names into stable URL slugs", () => {
    expect(slugify("  Solaé Skin & Beauty  ")).toBe("solae-skin-beauty");
  });

  it("applies safe defaults to a category", () => {
    const result = categoryInputSchema.parse({
      name: "Beauty",
      slug: "beauty",
    });

    expect(result.sortOrder).toBe(0);
    expect(result.isActive).toBe(true);
  });

  it("rejects malformed category slugs", () => {
    expect(categoryInputSchema.safeParse({
      name: "Beauty",
      slug: "Beauty & skincare",
    }).success).toBe(false);
  });

  it("requires a category before a product can be created", () => {
    expect(productInputSchema.safeParse({
      name: "Everyday tote",
      slug: "everyday-tote",
    }).success).toBe(false);
  });

  it("supports optional SKU and flexible variant options", () => {
    const result = productVariantInputSchema.parse({
      productId: categoryId,
      optionValues: { size: "Medium", colour: "Espresso" },
    });

    expect(result.sku).toBeUndefined();
    expect(result.optionValues).toEqual({ size: "Medium", colour: "Espresso" });
    expect(result.isActive).toBe(true);
  });
});
