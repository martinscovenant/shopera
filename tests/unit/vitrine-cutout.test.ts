import { describe, expect, it } from "vitest";
import { getVitrineRoomCutout } from "../../src/modules/vitrine/utils/vitrine-cutout";

describe("Vitrine room cut-outs", () => {
  it.each([
    ["carnival-patchwork-denim-jacket", true],
    ["jazz-club-patchwork-hooded-jacket", true],
    ["ember-splash-bomber-jacket", false],
    ["patchwork-heritage-denim-jacket", true],
  ] as const)("maps %s to its transparent room artwork and hanger treatment", (slug, hasHanger) => {
    const cutout = getVitrineRoomCutout(slug);

    expect(cutout).not.toBeNull();
    expect(cutout?.imageUrl).toMatch(/^\/products\/vitrine-cutouts\/.+\.webp$/);
    expect(cutout?.hasHanger).toBe(hasHanger);
  });

  it("leaves other catalogue products on their existing primary image", () => {
    expect(getVitrineRoomCutout("unmapped-product")).toBeNull();
  });
});
