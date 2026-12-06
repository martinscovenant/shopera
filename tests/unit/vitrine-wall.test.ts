import { describe, expect, it } from "vitest";
import { resolveVitrineWall } from "../../src/modules/vitrine/utils/vitrine-wall";

describe("Vitrine wall mapping", () => {
  it.each([
    ["Jackets & Outerwear", "jackets-outerwear", "clothing"],
    ["Caps & Hats", "caps-hats", "caps"],
    ["Headwear", "headwear", "caps"],
    ["Snapbacks", "snapbacks", "caps"],
    ["Visors", "visors", "caps"],
    ["Footwear", "footwear", "shoes"],
    ["Sneakers", "sneakers", "shoes"],
    ["Running Trainers", "running-trainers", "shoes"],
    ["Loafers", "loafers", "shoes"],
    ["Sandals & Slides", "sandals-slides", "shoes"],
    ["Bags & Luggage", "bags-luggage", "bags"],
    ["Handbags", "handbags", "bags"],
    ["Crossbody Bags", "crossbody-bags", "bags"],
    ["Wallets & Purses", "wallets-purses", "bags"],
    ["Beauty & Skincare", "beauty-skincare", "objects"],
    ["Fragrance", "fragrance", "objects"],
    ["Hair Care", "hair-care", "objects"],
    ["Jewellery & Watches", "jewellery-watches", "objects"],
    ["Eyewear", "eyewear", "objects"],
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
