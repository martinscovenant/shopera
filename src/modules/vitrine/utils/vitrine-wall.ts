export type VitrineWall = "clothing" | "caps" | "shoes" | "bags" | "objects";

const WALL_RULES: Array<{ wall: VitrineWall; pattern: RegExp }> = [
  { wall: "caps", pattern: /\b(cap|caps|hat|hats|headwear|beanie)\b/i },
  { wall: "shoes", pattern: /\b(shoe|shoes|footwear|sneaker|sneakers|boot|boots|sandal|sandals|heels)\b/i },
  { wall: "bags", pattern: /\b(bag|bags|handbag|handbags|backpack|backpacks|tote|luggage|purse)\b/i },
  { wall: "objects", pattern: /\b(beauty|skincare|skin care|makeup|cosmetic|fragrance|perfume|hair|jewell?ery|watch|accessor(y|ies)|home|lifestyle)\b/i },
];

export const VITRINE_WALL_LABELS: Record<VitrineWall, string> = {
  clothing: "Clothing",
  caps: "Caps",
  shoes: "Shoes",
  bags: "Bags",
  objects: "Objects & beauty",
};

/**
 * Maps Shopera's merchant-defined catalogue categories onto the Vitrine room.
 * Fashion/apparel is the safe default; accessories and beauty use the extra
 * objects display so products outside the original four Shopify walls remain
 * discoverable rather than being silently omitted.
 */
export function resolveVitrineWall(categoryName: string, categorySlug: string): VitrineWall {
  const source = `${categoryName} ${categorySlug.replace(/[-_]/g, " ")}`;
  return WALL_RULES.find((rule) => rule.pattern.test(source))?.wall ?? "clothing";
}
