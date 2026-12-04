const MAX_SAFE_MINOR_UNITS = BigInt(Number.MAX_SAFE_INTEGER);

export function parseMoneyToMinorUnits(value: string, minorUnit: number): number {
  if (!Number.isInteger(minorUnit) || minorUnit < 0 || minorUnit > 4) {
    throw new Error("Currency minor-unit precision must be between 0 and 4");
  }

  const normalized = value.trim();
  const pattern = minorUnit === 0
    ? /^\d+$/
    : new RegExp(`^\\d+(?:\\.\\d{1,${minorUnit}})?$`);

  if (!pattern.test(normalized)) {
    throw new Error(
      minorUnit === 0
        ? "Enter a whole-number amount for this currency"
        : `Enter an amount with no more than ${minorUnit} decimal places`,
    );
  }

  const [wholePart, fractionalPart = ""] = normalized.split(".");
  const scale = 10n ** BigInt(minorUnit);
  const whole = BigInt(wholePart);
  const fraction = minorUnit === 0
    ? 0n
    : BigInt(fractionalPart.padEnd(minorUnit, "0") || "0");
  const amount = whole * scale + fraction;

  if (amount > MAX_SAFE_MINOR_UNITS) {
    throw new Error("The amount is too large to store safely");
  }

  return Number(amount);
}

export function formatMinorUnits(
  amountMinor: number,
  currencyCode: string,
  minorUnit: number,
  locale = "en-NG",
): string {
  if (!Number.isSafeInteger(amountMinor) || amountMinor < 0) {
    throw new Error("Money must be a non-negative safe integer in minor units");
  }
  if (!/^[A-Z]{3}$/.test(currencyCode)) {
    throw new Error("Currency code must be a three-letter ISO code");
  }
  if (!Number.isInteger(minorUnit) || minorUnit < 0 || minorUnit > 4) {
    throw new Error("Currency minor-unit precision must be between 0 and 4");
  }

  const amount = BigInt(amountMinor);
  const scale = 10n ** BigInt(minorUnit);
  const majorUnits = amount / scale;
  const fractionUnits = amount % scale;
  const currencyFormatter = new Intl.NumberFormat(locale, {
    style: "currency",
    currency: currencyCode,
    minimumFractionDigits: minorUnit,
    maximumFractionDigits: minorUnit,
  });

  if (minorUnit === 0) return currencyFormatter.format(majorUnits);

  const localizedFraction = new Intl.NumberFormat(locale, {
    useGrouping: false,
    minimumIntegerDigits: minorUnit,
    maximumFractionDigits: 0,
  }).format(fractionUnits);

  return currencyFormatter.formatToParts(majorUnits)
    .map((part) => part.type === "fraction" ? localizedFraction : part.value)
    .join("");
}
