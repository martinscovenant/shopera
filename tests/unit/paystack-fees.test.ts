import { describe, expect, it } from "vitest";
import { estimateNigeriaPaystackFeeMinor } from "../../src/modules/payments/paystack-fees";

describe("Paystack Nigeria fee estimate", () => {
  it("matches the local NGN fee gross-up for a NGN 33,000 order", () => {
    expect(estimateNigeriaPaystackFeeMinor(3_300_000)).toBe(60_407);
  });

  it("waives the NGN 100 flat fee below NGN 2,500", () => {
    expect(estimateNigeriaPaystackFeeMinor(200_000)).toBe(3_046);
  });

  it("caps the local fee at NGN 2,000", () => {
    expect(estimateNigeriaPaystackFeeMinor(20_000_000)).toBe(200_000);
  });

  it("rejects invalid or unsafe input", () => {
    expect(() => estimateNigeriaPaystackFeeMinor(-1)).toThrow();
    expect(() => estimateNigeriaPaystackFeeMinor(Number.MAX_SAFE_INTEGER + 1)).toThrow();
  });
});
