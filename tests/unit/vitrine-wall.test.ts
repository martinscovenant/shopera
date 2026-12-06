import { describe, expect, it } from "vitest";
import { resolveVitrineWall } from "../../src/modules/vitrine/utils/vitrine-wall";

describe("Vitrine wall mapping", () => {
  it.each([
    ["Jackets & Outerwear", "jackets-outerwear", "clothing"],
    ["Caps & Hats", "caps-hats", "caps"],
    ["Headwear", "headwear", "caps"],
    ["Footwear", "footwear", "shoes"],
    ["Sneakers", "sneakers", "shoes"],
    ["Bags & Luggage", "bags-luggage", "bags"],
    ["Handbags", "handbags", "bags"],
    ["Beauty & Skincare", "beauty-skincare", "objects"],
    ["Fragrance", "fragrance", "objects"],
    ["Accessories", "accessories", "objects"],
    ["A new fashion category", "new-fashion", "clothing"],
  ] as const)("maps %s to the %s display", (name, slug, expected) => {
    expect(resolveVitrineWall(name, slug)).toBe(expected);
  });

  it("resolves category names and slugs without depending on letter casing", () => {
    expect(resolveVitrineWall("PREMIUM SNEAKERS", "everyday-shoes")).toBe("shoes");
    expect(resolveVitrineWall("Lifestyle", "BEAUTY-ACCESSORIES")).toBe("objects");
  });
});
