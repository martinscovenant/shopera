import { describe, expect, it } from "vitest";
import { resolveVitrineWall } from "../../src/modules/vitrine/utils/vitrine-wall";

describe("Vitrine wall mapping", () => {
  it.each([
    ["Jackets & Outerwear", "jackets-outerwear", "clothing"],
    ["Caps & Hats", "caps-hats", "caps"],
    ["Footwear", "footwear", "shoes"],
    ["Bags & Luggage", "bags-luggage", "bags"],
    ["Beauty & Skincare", "beauty-skincare", "objects"],
    ["Accessories", "accessories", "objects"],
    ["A new fashion category", "new-fashion", "clothing"],
  ] as const)("maps %s to the %s display", (name, slug, expected) => {
    expect(resolveVitrineWall(name, slug)).toBe(expected);
  });
});
