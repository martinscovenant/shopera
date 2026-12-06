export interface VitrineRoomCutout {
  imageUrl: string;
  hasHanger: boolean;
}

const ROOM_CUTOUTS: Record<string, VitrineRoomCutout> = {
  "carnival-patchwork-denim-jacket": {
    imageUrl: "/products/vitrine-cutouts/carnival-patchwork-denim-jacket-cutout.webp",
    hasHanger: true,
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
};

/**
 * Returns the dedicated transparent product artwork used by the 3D room.
 * This mapping intentionally does not alter product_media or storefront photos.
 */
export function getVitrineRoomCutout(slug: string): VitrineRoomCutout | null {
  return ROOM_CUTOUTS[slug] ?? null;
}
