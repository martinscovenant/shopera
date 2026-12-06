const LOCAL_RATE = 0.015;
const LOCAL_FLAT_FEE_MINOR = 10_000; // NGN 100 in kobo
const LOCAL_FEE_CAP_MINOR = 200_000; // NGN 2,000 in kobo
const FLAT_FEE_WAIVER_THRESHOLD_MINOR = 250_000; // NGN 2,500 in kobo

/**
 * Estimates Paystack's local Nigerian NGN fee in kobo.
 * Paystack remains the source of truth for the actual fee on hosted checkout.
 */
export function estimateNigeriaPaystackFeeMinor(orderAmountMinor: number): number {
  if (!Number.isSafeInteger(orderAmountMinor) || orderAmountMinor < 0) {
    throw new Error("The Paystack fee estimate requires a non-negative safe integer.");
  }
  if (orderAmountMinor === 0) return 0;

  const flatFee = orderAmountMinor < FLAT_FEE_WAIVER_THRESHOLD_MINOR
    ? 0
    : LOCAL_FLAT_FEE_MINOR;
  const applicableFee = orderAmountMinor * LOCAL_RATE + flatFee;
  if (applicableFee > LOCAL_FEE_CAP_MINOR) return LOCAL_FEE_CAP_MINOR;

  // Gross up the amount so the percentage fee also applies to the fee itself.
  // Paystack's published formula adds one kobo before rounding.
  const grossAmountMinor = Math.round(
    ((orderAmountMinor + flatFee) / (1 - LOCAL_RATE)) + 1,
  );
  return Math.max(0, Math.min(LOCAL_FEE_CAP_MINOR, grossAmountMinor - orderAmountMinor));
}
