export function resolveStockLocationDefault(
  explicitlyRequested: boolean,
  hasExistingDefault: boolean,
): boolean {
  return explicitlyRequested || !hasExistingDefault;
}
