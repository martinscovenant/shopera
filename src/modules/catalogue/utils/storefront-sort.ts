export type StorefrontSort = "newest" | "price-asc" | "price-desc" | "name-asc";

export function normalizeStorefrontSort(value?: string | null): StorefrontSort {
  switch (value) {
    case "price-asc":
    case "price-desc":
    case "name-asc":
    case "newest":
      return value;
    default:
      return "newest";
  }
}

export function sortStorefrontProducts<T extends { name: string; sortPriceMinor: number }>(
  products: T[],
  sort: StorefrontSort,
): T[] {
  const sorted = [...products];
  switch (sort) {
    case "price-asc":
      return sorted.sort((left, right) => left.sortPriceMinor - right.sortPriceMinor);
    case "price-desc":
      return sorted.sort((left, right) => right.sortPriceMinor - left.sortPriceMinor);
    case "name-asc":
      return sorted.sort((left, right) => left.name.localeCompare(right.name, undefined, { sensitivity: "base" }));
    case "newest":
    default:
      return sorted;
  }
}
