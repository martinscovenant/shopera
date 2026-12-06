import { describe, expect, it } from "vitest";
import { getVitrineRoomCutout } from "../../src/modules/vitrine/utils/vitrine-cutout";

describe("Vitrine room cut-outs", () => {
  it.each([
    "carnival-patchwork-denim-jacket",
    "ember-splash-bomber-jacket",
    "jazz-club-patchwork-hooded-jacket",
    "patchwork-heritage-denim-jacket",
  ])("maps %s to its dedicated transparent room artwork", (slug) => {
    const cutout = getVitrineRoomCutout(slug);

    expect(cutout).not.toBeNull();
    expect(cutout?.imageUrl).toMatch(/^\/products\/vitrine-cutouts\/.+\.webp$/);
  });

  it("leaves other catalogue products on their existing primary image", () => {
    expect(getVitrineRoomCutout("unmapped-product")).toBeNull();
  });
});
