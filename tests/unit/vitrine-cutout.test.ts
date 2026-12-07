import { describe, expect, it } from "vitest";
import { getVitrineRoomCutout } from "../../src/modules/vitrine/utils/vitrine-cutout";

const catalogueSlugs = [
  "carnival-patchwork-denim-jacket",
  "ember-splatter-bomber-jacket",
  "jazz-club-patchwork-hooded-jacket",
  "patchwork-heritage-denim-jacket",
  "white-chunky-platform-sneakers",
  "pink-white-chunky-sneakers",
  "blush-pointed-toe-stiletto-pumps",
  "black-embellished-buckle-pumps",
  "geometric-pattern-slide-sandals",
  "black-cross-strap-slide-sandals",
  "white-lilac-court-sneakers",
  "white-black-retro-low-top-sneakers",
  "navy-white-panelled-low-top-sneakers",
  "embroidered-letter-baseball-cap",
  "cranberry-embroidered-dad-cap",
  "cream-olive-two-tone-cap",
  "blush-woven-straw-fedora",
  "black-eyelet-bucket-hat",
  "black-sport-knit-beanie",
  "black-logo-cuffed-beanie",
  "chocolate-felt-cowboy-hat",
  "rust-crochet-beanie",
  "black-gold-hardware-shoulder-bag",
  "black-nylon-shoulder-bag",
  "ivory-mini-shoulder-bag",
  "black-structured-tote",
  "blush-mini-backpack",
  "ruched-shoulder-bag",
  "polygonal-metal-optical-frames",
  "black-blush-cat-eye-frames",
  "floral-chain-optical-frames",
  "decorative-temple-optical-frames",
  "clear-grey-cat-eye-frames",
  "square-acetate-optical-frames",
  "black-embellished-square-frames",
  "gold-green-lens-sunglasses",
  "two-piece-leather-belt-set",
  "oversized-black-satin-bow-clip",
  "silver-shark-statement-ring",
  "woven-leather-metal-bead-bracelet",
  "matte-black-skull-bead-bracelet-set",
  "tree-detail-braided-bracelet",
  "black-ring-pendant-necklace",
  "silver-spider-pendant-necklace",
  "black-cross-pendant-necklace",
  "mens-mixed-metal-jewellery-set",
  "mens-smartwatch",
  "mens-bar-pendant-necklace-set"
];

describe("Vitrine room cut-outs", () => {
  it.each(catalogueSlugs)("maps %s to a dedicated transparent room image", (slug) => {
    const cutout = getVitrineRoomCutout(slug);

    expect(cutout).not.toBeNull();
    expect(cutout?.imageUrl).toMatch(/^\/products\/vitrine-cutouts\/.+\.webp$/);
  });

  it("covers the complete 44-product Vitrine test catalogue", () => {
    expect(catalogueSlugs).toHaveLength(48);
    expect(new Set(catalogueSlugs).size).toBe(48);
    expect(catalogueSlugs.every((slug) => getVitrineRoomCutout(slug) !== null)).toBe(true);
  });

  it("preserves the original built-in hanger artwork on the three patchwork jackets", () => {
    expect(getVitrineRoomCutout("carnival-patchwork-denim-jacket")?.hasHanger).toBe(true);
    expect(getVitrineRoomCutout("jazz-club-patchwork-hooded-jacket")?.hasHanger).toBe(true);
    expect(getVitrineRoomCutout("patchwork-heritage-denim-jacket")?.hasHanger).toBe(true);
  });

  it("uses the hanger already included in the Ember bomber cut-out", () => {
    expect(getVitrineRoomCutout("ember-splatter-bomber-jacket")?.hasHanger).toBe(true);
  });

  it("maps the current Ember catalogue slug to the same transparent cut-out", () => {
    const current = getVitrineRoomCutout("ember-splash-bomber-jacket");
    const legacy = getVitrineRoomCutout("ember-splatter-bomber-jacket");

    expect(current).toEqual(legacy);
    expect(current?.imageUrl).toBe(
      "/products/vitrine-cutouts/ember-splatter-bomber-jacket-cutout.webp",
    );
    expect(current?.hasHanger).toBe(true);
  });

  it("marks Ember as already containing its own hanger", () => {
    expect(getVitrineRoomCutout("ember-splash-bomber-jacket")?.hasHanger).toBe(true);
    expect(getVitrineRoomCutout("ember-splatter-bomber-jacket")?.hasHanger).toBe(true);
  });

  it("leaves products without a dedicated room image on their original catalogue media", () => {
    expect(getVitrineRoomCutout("unmapped-product")).toBeNull();
  });
});
