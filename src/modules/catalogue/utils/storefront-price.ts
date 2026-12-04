import { formatMinorUnits } from "@/modules/pricing/utils/money";

export interface StorefrontRawVariantPrice {
  amountMinor: number;
  compareAtMinor: number | null;
}

export interface StorefrontPriceSummary {
  label: string;
  compareAtLabel: string | null;
  minimumAmountMinor: number;
  maximumAmountMinor: number;
}

export function summarizeStorefrontPrices(
  prices: StorefrontRawVariantPrice[],
  currencyCode: string,
  minorUnit: number,
): StorefrontPriceSummary | null {
  if (prices.length === 0) return null;

  const sorted = [...prices].sort((left, right) => left.amountMinor - right.amountMinor);
  const minimum = sorted[0];
  const maximum = sorted[sorted.length - 1];
  const minimumLabel = formatMinorUnits(minimum.amountMinor, currencyCode, minorUnit);
  const label = minimum.amountMinor === maximum.amountMinor
    ? minimumLabel
    : `From ${minimumLabel}`;

  return {
    label,
    compareAtLabel: minimum.amountMinor === maximum.amountMinor && minimum.compareAtMinor !== null
      ? formatMinorUnits(minimum.compareAtMinor, currencyCode, minorUnit)
      : null,
    minimumAmountMinor: minimum.amountMinor,
    maximumAmountMinor: maximum.amountMinor,
  };
}

export function isStorefrontProductReady(input: {
  hasProductMedia: boolean;
  hasMarketPrice: boolean;
}): boolean {
  return input.hasProductMedia && input.hasMarketPrice;
}
