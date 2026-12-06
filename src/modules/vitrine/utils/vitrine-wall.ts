export type VitrineWall = "clothing" | "caps" | "shoes" | "bags" | "objects";

const WALL_RULES: Array<{ wall: VitrineWall; pattern: RegExp }> = [
  {
    wall: "caps",
    pattern: /\b(cap|caps|hat|hats|headwear|beanie|beanies|snapback|snapbacks|visor|visors)\b/i,
  },
  {
    wall: "shoes",
    pattern: /\b(shoe|shoes|footwear|sneaker|sneakers|trainer|trainers|boot|boots|sandal|sandals|heel|heels|slipper|slippers|loafer|loafers|clog|clogs|mule|mules|flats|slides)\b/i,
  },
  {
    wall: "bags",
    pattern: /\b(bag|bags|handbag|handbags|backpack|backpacks|tote|totes|luggage|purse|purses|clutch|clutches|wallet|wallets|duffel|duffels|crossbody|satchel|satchels|messenger)\b/i,
  },
  {
    wall: "objects",
    pattern: /\b(beauty|skincare|skin care|makeup|cosmetic|cosmetics|fragrance|perfume|haircare|hair care|shampoo|conditioner|jewell?ery|watch|watches|accessor(y|ies)|home|lifestyle|eyewear|sunglasses|belt|belts|scarf|scarves|socks|keychain|keychains)\b/i,
  },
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
