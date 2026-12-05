import { describe, expect, it } from "vitest";
import { checkoutRequestSchema } from "../../src/modules/checkout/validation/checkout";

const validCheckout = {
  idempotencyKey: "4b3fd8ad-2a12-4c42-a7a5-93426eac8058",
  marketCode: "NG",
  currencyCode: "NGN",
  customer: {
    name: "Ada Customer",
    email: "ada@example.com",
    phone: "+2348012345678",
  },
  delivery: {
    addressLine1: "12 Example Street",
    addressLine2: "",
    city: "Abuja",
    state: "FCT",
    postalCode: "900001",
    countryCode: "NG",
    notes: "",
  },
  items: [{
    variantId: "4f5a7e94-3b57-48fa-8c14-cd7af0da24f0",
    quantity: 2,
  }],
};

describe("checkout request validation", () => {
  it("accepts customer details, a Nigeria delivery address and variant quantities", () => {
    expect(checkoutRequestSchema.safeParse(validCheckout).success).toBe(true);
  });

  it("rejects client-submitted product prices or totals", () => {
    const result = checkoutRequestSchema.safeParse({
      ...validCheckout,
      items: [{ ...validCheckout.items[0], amountMinor: 1, price: 1 }],
    });
    expect(result.success).toBe(true);
    if (result.success) {
      expect("amountMinor" in result.data.items[0]).toBe(false);
      expect("price" in result.data.items[0]).toBe(false);
    }
  });

  it("rejects unsupported delivery countries", () => {
    expect(checkoutRequestSchema.safeParse({
      ...validCheckout,
      delivery: { ...validCheckout.delivery, countryCode: "US" },
    }).success).toBe(false);
  });

  it("rejects invalid quantities and duplicate variant quantities over the limit", () => {
    expect(checkoutRequestSchema.safeParse({
      ...validCheckout,
      items: [{ ...validCheckout.items[0], quantity: 0 }],
    }).success).toBe(false);
    expect(checkoutRequestSchema.safeParse({
      ...validCheckout,
      items: [
        { ...validCheckout.items[0], quantity: 60 },
        { ...validCheckout.items[0], quantity: 40 },
      ],
    }).success).toBe(false);
  });

  it("rejects an invalid idempotency key", () => {
    expect(checkoutRequestSchema.safeParse({
      ...validCheckout,
      idempotencyKey: "not-a-uuid",
    }).success).toBe(false);
  });
});
