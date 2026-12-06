import { beforeEach, describe, expect, it } from "vitest";
import {
  addStorefrontCartItem,
  clearStorefrontCart,
  getStorefrontCartSnapshot,
  removeStorefrontCartItem,
  updateStorefrontCartQuantity,
} from "../../src/modules/cart/storefront-cart-store";

const item = {
  productId: "product-1",
  productSlug: "heritage-jacket",
  productName: "Heritage Jacket",
  imageUrl: "/products/jacket.webp",
  imageAlt: "Heritage jacket",
  variantId: "variant-1",
  optionLabel: "Size: Medium · Colour: Indigo",
  sku: "SHOP-HJ-M",
  marketCode: "NG",
  marketName: "Nigeria",
  currencyCode: "NGN",
  minorUnit: 2,
  amountMinor: 3000000,
};

describe("guest storefront cart", () => {
  beforeEach(() => clearStorefrontCart());

  it("adds a new item with quantity one", () => {
    addStorefrontCartItem(item);
    expect(getStorefrontCartSnapshot()).toHaveLength(1);
    expect(getStorefrontCartSnapshot()[0]).toMatchObject({ productName: "Heritage Jacket", quantity: 1 });
  });

  it("adds a selected quantity in one cart update", () => {
    addStorefrontCartItem(item, 3);
    expect(getStorefrontCartSnapshot()).toHaveLength(1);
    expect(getStorefrontCartSnapshot()[0].quantity).toBe(3);
  });

  it("increments an existing variant in the same market and currency", () => {
    addStorefrontCartItem(item);
    addStorefrontCartItem(item);
    expect(getStorefrontCartSnapshot()).toHaveLength(1);
    expect(getStorefrontCartSnapshot()[0].quantity).toBe(2);
  });

  it("caps an added quantity at 99 and ignores invalid quantities", () => {
    addStorefrontCartItem(item, 150);
    expect(getStorefrontCartSnapshot()[0].quantity).toBe(99);
    clearStorefrontCart();
    addStorefrontCartItem(item, 0);
    expect(getStorefrontCartSnapshot()).toHaveLength(0);
  });

  it("keeps the same variant separate when the market or currency differs", () => {
    addStorefrontCartItem(item);
    addStorefrontCartItem({ ...item, marketCode: "GB", marketName: "United Kingdom", currencyCode: "GBP" });
    expect(getStorefrontCartSnapshot()).toHaveLength(2);
  });

  it("updates and caps quantity", () => {
    addStorefrontCartItem(item);
    const key = getStorefrontCartSnapshot()[0].key;
    updateStorefrontCartQuantity(key, 4);
    expect(getStorefrontCartSnapshot()[0].quantity).toBe(4);
    updateStorefrontCartQuantity(key, 500);
    expect(getStorefrontCartSnapshot()[0].quantity).toBe(99);
  });

  it("removes an item", () => {
    addStorefrontCartItem(item);
    removeStorefrontCartItem(getStorefrontCartSnapshot()[0].key);
    expect(getStorefrontCartSnapshot()).toHaveLength(0);
  });
});
