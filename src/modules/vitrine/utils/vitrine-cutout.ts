export interface VitrineRoomCutout {
  imageUrl: string;
  /** True when the transparent artwork already contains its own wooden hanger. */
  hasHanger?: boolean;
}

const ROOM_CUTOUTS: Record<string, VitrineRoomCutout> = {
  "carnival-patchwork-denim-jacket": {
    imageUrl: "/products/vitrine-cutouts/carnival-patchwork-denim-jacket-cutout.webp",
    hasHanger: true,
  },
  "ember-splatter-bomber-jacket": {
    imageUrl: "/products/vitrine-cutouts/ember-splatter-bomber-jacket-cutout.webp",
    hasHanger: false,
  },
  "ember-splash-bomber-jacket": {
    imageUrl: "/products/vitrine-cutouts/ember-splatter-bomber-jacket-cutout.webp",
    hasHanger: false,
  },
  "jazz-club-patchwork-hooded-jacket": {
    imageUrl: "/products/vitrine-cutouts/jazz-club-patchwork-hooded-jacket-cutout.webp",
    hasHanger: true,
  },
  "patchwork-heritage-denim-jacket": {
    imageUrl: "/products/vitrine-cutouts/patchwork-heritage-denim-jacket-cutout.webp",
    hasHanger: true,
  },

  "white-chunky-platform-sneakers": { imageUrl: "/products/vitrine-cutouts/white-chunky-platform-sneakers-cutout.webp" },
  "pink-white-chunky-sneakers": { imageUrl: "/products/vitrine-cutouts/pink-white-chunky-sneakers-cutout.webp" },
  "blush-pointed-toe-stiletto-pumps": { imageUrl: "/products/vitrine-cutouts/blush-pointed-toe-stiletto-pumps-cutout.webp" },
  "black-embellished-buckle-pumps": { imageUrl: "/products/vitrine-cutouts/black-embellished-buckle-pumps-cutout.webp" },
  "geometric-pattern-slide-sandals": { imageUrl: "/products/vitrine-cutouts/geometric-pattern-slide-sandals-cutout.webp" },
  "black-cross-strap-slide-sandals": { imageUrl: "/products/vitrine-cutouts/black-cross-strap-slide-sandals-cutout.webp" },
  "white-lilac-court-sneakers": { imageUrl: "/products/vitrine-cutouts/white-lilac-court-sneakers-cutout.webp" },
  "white-black-retro-low-top-sneakers": { imageUrl: "/products/vitrine-cutouts/white-black-retro-low-top-sneakers-cutout.webp" },
  "navy-white-panelled-low-top-sneakers": { imageUrl: "/products/vitrine-cutouts/navy-white-panelled-low-top-sneakers-cutout.webp" },
  "embroidered-letter-baseball-cap": { imageUrl: "/products/vitrine-cutouts/embroidered-letter-baseball-cap-1-cutout.webp" },
  "cranberry-embroidered-dad-cap": { imageUrl: "/products/vitrine-cutouts/cranberry-embroidered-dad-cap-cutout.webp" },
  "cream-olive-two-tone-cap": { imageUrl: "/products/vitrine-cutouts/cream-olive-two-tone-cap-cutout.webp" },
  "blush-woven-straw-fedora": { imageUrl: "/products/vitrine-cutouts/blush-woven-straw-fedora-cutout.webp" },
  "black-eyelet-bucket-hat": { imageUrl: "/products/vitrine-cutouts/black-eyelet-bucket-hat-cutout.webp" },
  "black-sport-knit-beanie": { imageUrl: "/products/vitrine-cutouts/black-sport-knit-beanie-cutout.webp" },
  "black-logo-cuffed-beanie": { imageUrl: "/products/vitrine-cutouts/black-logo-cuffed-beanie-cutout.webp" },
  "chocolate-felt-cowboy-hat": { imageUrl: "/products/vitrine-cutouts/chocolate-felt-cowboy-hat-cutout.webp" },
  "rust-crochet-beanie": { imageUrl: "/products/vitrine-cutouts/rust-crochet-beanie-cutout.webp" },
  "black-gold-hardware-shoulder-bag": { imageUrl: "/products/vitrine-cutouts/black-gold-hardware-shoulder-bag-cutout.webp" },
  "black-nylon-shoulder-bag": { imageUrl: "/products/vitrine-cutouts/black-nylon-shoulder-bag-cutout.webp" },
  "ivory-mini-shoulder-bag": { imageUrl: "/products/vitrine-cutouts/ivory-mini-shoulder-bag-cutout.webp" },
  "black-structured-tote": { imageUrl: "/products/vitrine-cutouts/black-structured-tote-cutout.webp" },
  "blush-mini-backpack": { imageUrl: "/products/vitrine-cutouts/blush-mini-backpack-cutout.webp" },
  "ruched-shoulder-bag": { imageUrl: "/products/vitrine-cutouts/ruched-shoulder-bag-1-cutout.webp" },
  "polygonal-metal-optical-frames": { imageUrl: "/products/vitrine-cutouts/polygonal-metal-optical-frames-cutout.webp" },
  "black-blush-cat-eye-frames": { imageUrl: "/products/vitrine-cutouts/black-blush-cat-eye-frames-cutout.webp" },
  "floral-chain-optical-frames": { imageUrl: "/products/vitrine-cutouts/floral-chain-optical-frames-cutout.webp" },
  "decorative-temple-optical-frames": { imageUrl: "/products/vitrine-cutouts/decorative-temple-optical-frames-cutout.webp" },
  "clear-grey-cat-eye-frames": { imageUrl: "/products/vitrine-cutouts/clear-grey-cat-eye-frames-cutout.webp" },
  "square-acetate-optical-frames": { imageUrl: "/products/vitrine-cutouts/square-acetate-optical-frames-cutout.webp" },
  "black-embellished-square-frames": { imageUrl: "/products/vitrine-cutouts/black-embellished-square-frames-cutout.webp" },
  "gold-green-lens-sunglasses": { imageUrl: "/products/vitrine-cutouts/gold-green-lens-sunglasses-cutout.webp" },
  "two-piece-leather-belt-set": { imageUrl: "/products/vitrine-cutouts/two-piece-leather-belt-set-cutout.webp" },
  "oversized-black-satin-bow-clip": { imageUrl: "/products/vitrine-cutouts/oversized-black-satin-bow-clip-cutout.webp" },
  "silver-shark-statement-ring": { imageUrl: "/products/vitrine-cutouts/silver-shark-statement-ring-cutout.webp" },
  "woven-leather-metal-bead-bracelet": { imageUrl: "/products/vitrine-cutouts/woven-leather-metal-bead-bracelet-cutout.webp" },
  "matte-black-skull-bead-bracelet-set": { imageUrl: "/products/vitrine-cutouts/matte-black-skull-bead-bracelet-set-cutout.webp" },
  "tree-detail-braided-bracelet": { imageUrl: "/products/vitrine-cutouts/tree-detail-braided-bracelet-cutout.webp" },
  "black-ring-pendant-necklace": { imageUrl: "/products/vitrine-cutouts/black-ring-pendant-necklace-cutout.webp" },
  "silver-spider-pendant-necklace": { imageUrl: "/products/vitrine-cutouts/silver-spider-pendant-necklace-cutout.webp" },
  "black-cross-pendant-necklace": { imageUrl: "/products/vitrine-cutouts/black-cross-pendant-necklace-cutout.webp" },
  "mens-mixed-metal-jewellery-set": { imageUrl: "/products/vitrine-cutouts/mens-mixed-metal-jewellery-set-cutout.webp" },
  "mens-smartwatch": { imageUrl: "/products/vitrine-cutouts/mens-smartwatch-cutout.webp" },
  "mens-bar-pendant-necklace-set": { imageUrl: "/products/vitrine-cutouts/mens-bar-pendant-necklace-set-cutout.webp" },
};

/**
 * Returns a dedicated transparent product image for the 3D room.
 * The source catalogue media remains unchanged for product details, cart and checkout.
 */
export function getVitrineRoomCutout(slug: string): VitrineRoomCutout | null {
  return ROOM_CUTOUTS[slug] ?? null;
}
