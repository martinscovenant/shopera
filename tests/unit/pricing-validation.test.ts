import { describe, expect, it } from "vitest";
import { parseMoneyToMinorUnits, formatMinorUnits } from "../../src/modules/pricing/utils/money";
import { setVariantPriceInputSchema } from "../../src/modules/pricing/validation/pricing-schemas";

describe("money minor-unit conversion", () => {
  it("converts NGN decimal input without floating-point arithmetic", () => {
    expect(parseMoneyToMinorUnits("12500.75", 2)).toBe(1_250_075);
  });

  it("supports currencies with zero minor-unit digits", () => {
    expect(parseMoneyToMinorUnits("12500", 0)).toBe(12_500);
    expect(() => parseMoneyToMinorUnits("12500.50", 0)).toThrow(/whole-number/);
  });

  it("supports currencies with three minor-unit digits", () => {
    expect(parseMoneyToMinorUnits("19.125", 3)).toBe(19_125);
  });

  it("rejects extra precision, signs, separators and unsafe values", () => {
    expect(() => parseMoneyToMinorUnits("10.001", 2)).toThrow(/decimal places/);
    expect(() => parseMoneyToMinorUnits("-10.00", 2)).toThrow();
    expect(() => parseMoneyToMinorUnits("1,000.00", 2)).toThrow();
    expect(() => parseMoneyToMinorUnits("90071992547409.92", 2)).toThrow(/too large/);
  });

  it("formats a minor-unit amount with the selected currency", () => {
    expect(formatMinorUnits(125_075, "NGN", 2, "en-NG")).toContain("1,250.75");
  });
});

describe("market variant price validation", () => {
  const ids = {
    priceListId: "11111111-1111-4111-8111-111111111111",
    variantId: "22222222-2222-4222-8222-222222222222",
  };

  it("accepts an integer minor-unit price with a higher compare-at price", () => {
    expect(setVariantPriceInputSchema.safeParse({
      ...ids,
      amountMinor: 125_000,
      compareAtMinor: 150_000,
    }).success).toBe(true);
  });

  it("rejects compare-at prices that are not higher than the selling price", () => {
    expect(setVariantPriceInputSchema.safeParse({
      ...ids,
      amountMinor: 125_000,
      compareAtMinor: 125_000,
    }).success).toBe(false);
  });

  it("rejects floating point amounts", () => {
    expect(setVariantPriceInputSchema.safeParse({
      ...ids,
      amountMinor: 125.5,
    }).success).toBe(false);
  });
});
