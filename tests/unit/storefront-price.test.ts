import { describe, expect, it } from "vitest";
import { summarizeStorefrontPrices } from "../../src/modules/catalogue/utils/storefront-price";

describe("storefront market price summaries", () => {
  it("returns null instead of inventing a price when no market price exists", () => {
    expect(summarizeStorefrontPrices([], "NGN", 2)).toBeNull();
  });

  it("shows a single configured price and its compare-at value", () => {
    expect(summarizeStorefrontPrices([
      { amountMinor: 1250000, compareAtMinor: 1500000 },
    ], "NGN", 2)).toEqual({
      label: "₦12,500.00",
      compareAtLabel: "₦15,000.00",
      minimumAmountMinor: 1250000,
      maximumAmountMinor: 1250000,
    });
  });

  it("uses a From label for differently priced variants without inventing a range", () => {
    expect(summarizeStorefrontPrices([
      { amountMinor: 1500000, compareAtMinor: null },
      { amountMinor: 1250000, compareAtMinor: null },
    ], "NGN", 2)).toMatchObject({
      label: "From ₦12,500.00",
      compareAtLabel: null,
      minimumAmountMinor: 1250000,
      maximumAmountMinor: 1500000,
    });
  });
});
