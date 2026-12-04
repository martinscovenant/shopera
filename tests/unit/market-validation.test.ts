import { describe, expect, it } from "vitest";
import {
  createMarketInputSchema,
  enableMarketCurrencyInputSchema,
} from "../../src/modules/markets/validation/market-schemas";
import { createMarketPriceListInputSchema } from "../../src/modules/pricing/validation/pricing-schemas";

describe("market configuration validation", () => {
  it("normalizes market, country and currency codes", () => {
    const result = createMarketInputSchema.parse({
      name: "United Kingdom",
      code: "gb",
      countryName: "United Kingdom",
      countryIso2: "gb",
      countryIso3: "gbr",
      currencyCode: "gbp",
      currencyName: "British Pound",
      minorUnit: 2,
    });

    expect(result.code).toBe("GB");
    expect(result.countryIso2).toBe("GB");
    expect(result.countryIso3).toBe("GBR");
    expect(result.currencyCode).toBe("GBP");
  });

  it("rejects malformed ISO codes and unsupported minor-unit precision", () => {
    expect(createMarketInputSchema.safeParse({
      name: "Invalid",
      code: "INV",
      countryName: "Invalid",
      countryIso2: "XXX",
      countryIso3: "INV",
      currencyCode: "INV",
      currencyName: "Invalid Currency",
      minorUnit: 2,
    }).success).toBe(false);

    expect(enableMarketCurrencyInputSchema.safeParse({
      marketId: "11111111-1111-4111-8111-111111111111",
      currencyCode: "USD",
      currencyName: "US Dollar",
      minorUnit: 5,
    }).success).toBe(false);
  });

  it("normalizes and validates a market price list code", () => {
    const result = createMarketPriceListInputSchema.parse({
      marketId: "11111111-1111-4111-8111-111111111111",
      currencyCode: "ngn",
      code: "ng-retail-2026",
      name: "Nigeria retail",
    });

    expect(result.currencyCode).toBe("NGN");
    expect(result.code).toBe("NG-RETAIL-2026");
    expect(result.isDefault).toBe(false);
  });
});
