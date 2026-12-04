import { describe, expect, it } from "vitest";
import {
  calculateInventoryBalance,
  stockLocationInputSchema,
  stockMovementInputSchema,
} from "../../src/modules/inventory/validation/stock-movement";
import { stockMovementRequestMatches } from "../../src/modules/inventory/services/stock-movement-idempotency";
import { resolveStockLocationDefault } from "../../src/modules/inventory/services/stock-location-defaults";

const ids = {
  variantId: "11111111-1111-4111-8111-111111111111",
  stockLocationId: "22222222-2222-4222-8222-222222222222",
};

describe("stock movement validation", () => {
  it("accepts a positive purchase receipt", () => {
    const result = stockMovementInputSchema.safeParse({
      ...ids,
      movementType: "purchase_receipt",
      onHandDelta: 12,
    });

    expect(result.success).toBe(true);
  });

  it("rejects movement directions that do not match the movement type", () => {
    const result = stockMovementInputSchema.safeParse({
      ...ids,
      movementType: "write_off",
      onHandDelta: 4,
    });

    expect(result.success).toBe(false);
  });

  it("accepts a sale that consumes an existing reservation", () => {
    const result = stockMovementInputSchema.safeParse({
      ...ids,
      movementType: "sale",
      onHandDelta: -3,
      reservedDelta: -3,
    });

    expect(result.success).toBe(true);
  });

  it("rejects a sale that releases more reservations than it sells", () => {
    const result = stockMovementInputSchema.safeParse({
      ...ids,
      movementType: "sale",
      onHandDelta: -3,
      reservedDelta: -4,
    });

    expect(result.success).toBe(false);
  });

  it("rejects a zero-quantity movement", () => {
    const result = stockMovementInputSchema.safeParse({
      ...ids,
      movementType: "adjustment",
    });

    expect(result.success).toBe(false);
  });
});

describe("inventory balance invariants", () => {
  it("computes available stock after reservations", () => {
    expect(calculateInventoryBalance(
      { onHand: 14, reserved: 5 },
      { onHandDelta: 0, reservedDelta: 2 },
    )).toEqual({ onHand: 14, reserved: 7, available: 7 });
  });

  it("rejects changes that make on-hand stock negative", () => {
    expect(() => calculateInventoryBalance(
      { onHand: 4, reserved: 0 },
      { onHandDelta: -5, reservedDelta: 0 },
    )).toThrow(/on-hand quantity negative/);
  });

  it("rejects reservations above available stock", () => {
    expect(() => calculateInventoryBalance(
      { onHand: 8, reserved: 3 },
      { onHandDelta: 0, reservedDelta: 6 },
    )).toThrow(/Reserved quantity cannot exceed on-hand quantity/);
  });
});

describe("stock location validation", () => {
  it("normalizes location codes to uppercase", () => {
    const result = stockLocationInputSchema.parse({
      code: " shopera_hq ",
      name: "Shopera main stockroom",
    });

    expect(result.code).toBe("SHOPERA_HQ");
    expect(result.isActive).toBe(true);
    expect(result.isDefault).toBe(false);
  });
});

describe("stock movement idempotency", () => {
  const existing = {
    ...ids,
    movementType: "purchase_receipt" as const,
    onHandDelta: 12,
    reservedDelta: 0,
    reason: "Supplier delivery",
    reference: "PO-1001",
  };

  it("recognizes an exact retry of an existing movement", () => {
    expect(stockMovementRequestMatches(existing, {
      ...ids,
      movementType: "purchase_receipt",
      onHandDelta: 12,
      reservedDelta: 0,
      reason: "Supplier delivery",
      reference: "PO-1001",
      idempotencyKey: "receipt-1001",
    })).toBe(true);
  });

  it("rejects reuse of a key for a different movement", () => {
    expect(stockMovementRequestMatches(existing, {
      ...ids,
      movementType: "purchase_receipt",
      onHandDelta: 13,
      reservedDelta: 0,
      reason: "Supplier delivery",
      reference: "PO-1001",
      idempotencyKey: "receipt-1001",
    })).toBe(false);
  });

  it("treats omitted optional fields as stored null values", () => {
    expect(stockMovementRequestMatches({
      ...ids,
      movementType: "purchase_receipt",
      onHandDelta: 12,
      reservedDelta: 0,
      reason: null,
      reference: null,
    }, {
      ...ids,
      movementType: "purchase_receipt",
      onHandDelta: 12,
      reservedDelta: 0,
    })).toBe(true);
  });
});

describe("default stock location selection", () => {
  it("makes the first location default when none exists", () => {
    expect(resolveStockLocationDefault(false, false)).toBe(true);
  });

  it("does not replace an existing default when none is requested", () => {
    expect(resolveStockLocationDefault(false, true)).toBe(false);
  });

  it("honours an explicit request to change the default", () => {
    expect(resolveStockLocationDefault(true, true)).toBe(true);
  });
});
