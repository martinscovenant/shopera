import { describe, expect, it } from "vitest";
import {
  normalizeStorefrontSort,
  sortStorefrontProducts,
} from "../../src/modules/catalogue/utils/storefront-sort";

const products = [
  { name: "Jazz Club Jacket", sortPriceMinor: 3000000 },
  { name: "Carnival Denim Jacket", sortPriceMinor: 2500000 },
  { name: "Ember Bomber Jacket", sortPriceMinor: 3500000 },
];

describe("storefront sorting", () => {
  it("defaults invalid sort values to newest", () => {
    expect(normalizeStorefrontSort("unsupported")).toBe("newest");
    expect(normalizeStorefrontSort(undefined)).toBe("newest");
  });

  it("normalizes supported sorting choices", () => {
    expect(normalizeStorefrontSort("price-asc")).toBe("price-asc");
    expect(normalizeStorefrontSort("price-desc")).toBe("price-desc");
    expect(normalizeStorefrontSort("name-asc")).toBe("name-asc");
  });

  it("sorts by lowest price first", () => {
    expect(sortStorefrontProducts(products, "price-asc").map((product) => product.name)).toEqual([
      "Carnival Denim Jacket", "Jazz Club Jacket", "Ember Bomber Jacket",
    ]);
  });

  it("sorts by highest price first", () => {
    expect(sortStorefrontProducts(products, "price-desc").map((product) => product.name)).toEqual([
      "Ember Bomber Jacket", "Jazz Club Jacket", "Carnival Denim Jacket",
    ]);
  });

  it("sorts alphabetically without mutating the input array", () => {
    const result = sortStorefrontProducts(products, "name-asc");
    expect(result.map((product) => product.name)).toEqual([
      "Carnival Denim Jacket", "Ember Bomber Jacket", "Jazz Club Jacket",
    ]);
    expect(products[0].name).toBe("Jazz Club Jacket");
  });
});
