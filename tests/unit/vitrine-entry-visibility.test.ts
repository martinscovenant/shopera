import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const renderer = readFileSync(
  new URL("../../public/shopera-vitrine.js", import.meta.url),
  "utf8",
);
const experience = readFileSync(
  new URL("../../src/components/storefront-vitrine-experience.tsx", import.meta.url),
  "utf8",
);
const styles = readFileSync(
  new URL("../../src/styles/globals.css", import.meta.url),
  "utf8",
);

describe("Shopera Vitrine visibility safeguards", () => {
  it("keeps the positive-Z showroom entrance free of full-width display panels", () => {
    expect(renderer).not.toContain(
      "this.box(9.15, 3.45, 0.1, this.materials.feature, [0, 2.08, 5.91], false)",
    );
    expect(renderer).toContain(
      "this.box(0.1, 3.45, 3.75, this.materials.feature, [-4.91, 2.05, 3.78], false)",
    );
  });

  it("opens from inside the boutique with a wide view of the room", () => {
    expect(renderer).not.toContain(
      'this.plane(10, 4.2, wall, [0, 2.05, 6], [0, Math.PI, 0]);',
    );
    // The current room is scaled out and its entry camera is intentionally
    // set farther back so the customer sees more of the boutique at once.
    expect(renderer).toContain(
      "store: { position: [0, 3.08, 9.15], look: [0, 1.55, -0.85] }",
    );
    expect(renderer).toContain(
      "new THREE.PerspectiveCamera(this.isSmall ? 59 : 56, 1, 0.1, 55)",
    );
  });


  it("builds the luxury boutique architecture and styled mannequin displays", () => {
    expect(renderer).toContain("this.buildLuxuryBoutique();");
    expect(renderer).toContain("new THREE.PlaneGeometry(5.48, 7.98)");
    expect(renderer).toContain("this.addBoutiqueArch");
    expect(renderer).toContain('this.addBoutiqueMannequin([1.72, 0, 1.55], "dress"');
  });

  it("allows customers to look around without leaving the showroom view", () => {
    // A horizontal drag travels along the active aisle, while camera yaw and
    // pitch stay tightly bounded so the customer cannot rotate outside the room.
    expect(renderer).toContain(
      "this.walkOffsetX = clamp(this.drag.startWalkOffsetX - swipeDistance, -7.15, 7.15)",
    );
    expect(renderer).toContain(
      "const swipeDistance = (dx / Math.max(1, this.root.clientWidth)) * 15.2",
    );
    expect(renderer).toContain("        -0.18,\n        0.18,");
    expect(renderer).toContain("        -0.22,\n        0.24,");
  });

  it("declares the botanical planter helper only once in the room builder", () => {
    const start = renderer.indexOf("  buildRoom() {");
    const end = renderer.indexOf("\n  shelf(", start);
    expect(start).toBeGreaterThan(-1);
    expect(end).toBeGreaterThan(start);

    const roomBuilder = renderer.slice(start, end);
    expect(roomBuilder.match(/const addPlanter\s*=/g) ?? []).toHaveLength(1);
  });


  it("does not retain the removed mannequin clone in the room builder", () => {
    expect(renderer).not.toContain("const secondMannequin = mannequin.clone(true);");
    expect(renderer).toContain('this.addBoutiqueMannequin([-1.72, 0, 1.55], "tailored"');
    expect(renderer).toContain('this.addBoutiqueMannequin([1.72, 0, 1.55], "dress"');
    expect(renderer).toContain("const trouserWaist = new THREE.Mesh(");
    expect(renderer).toContain("const shirtFront = new THREE.Mesh(");
  });

  it("trims transparent product padding and uses plinths instead of bag hooks", () => {
    expect(renderer).toContain("trimCutoutImage(source, paddingRatio = 0.045)");
    expect(renderer).toContain("const displaySource = item.isCutout ? this.trimCutoutImage(texture.image) : texture.image;");
    expect(renderer).toContain("const bagPlinth = new THREE.Mesh(");
    expect(renderer).not.toContain("const hookStem = new THREE.Mesh(");
  });

  it("uses an opaque ceiling frame around a visible glazed skylight and a warm luxury palette", () => {
    expect(renderer).toContain('this.scene.background = new THREE.Color("#272019")');
    expect(renderer).toContain('this.makePlaster("#30251e", 47)');
    expect(renderer).toContain("Leave a 5.6m x 8.1m opening for the glazed roof");
    expect(styles).toContain(".shopera-vitrine-page::before");
    expect(styles).toContain("linear-gradient(135deg, #211a16 0%, #34271f 48%, #1b1714 100%)");
  });


  it("preserves the source sRGB product colours outside the room tone-mapping", () => {
    expect(renderer).toContain("toneMapped: false,");
    expect(renderer).toContain("displayTexture.colorSpace = THREE.SRGBColorSpace;");
    expect(renderer).toContain("displayTexture.needsUpdate = true;");
  });

  it("renders the room before reporting the 3D scene ready", () => {
    const firstRender = renderer.indexOf("this.renderer.render(this.scene, this.camera);");
    const readyEvent = renderer.indexOf('emit(this.root, "shopera-vitrine:ready")');
    expect(firstRender).toBeGreaterThan(-1);
    expect(firstRender).toBeLessThan(readyEvent);
  });

  it("fits the full Objects & Accessories catalogue inside the five-tier display", () => {
    expect(renderer).toContain("const objectColumns = 4;");
    expect(renderer).toContain("const objectRowCount = Math.ceil(groups.objects.length / objectColumns);");
    expect(renderer).toContain("const objectTop = 3.24;");
    expect(renderer).toContain("const objectRowStep = 0.59;");
    expect(renderer).toContain('"small-object",');
    expect(renderer).toContain('"small-object": 1.34');
  });

  it("shows the product grid only as a recovery fallback when WebGL is unavailable", () => {
    expect(experience).toContain("{!sceneReady ? (");
    expect(experience).toContain(
      '<div className="shopera-vitrine-fallback" aria-label="Browse the Shopera collection">',
    );
    expect(experience).toContain("{products.map((product) => (");
    expect(experience).toContain("const handleFailure = () => setSceneReady(false);");
    expect(styles).not.toContain(
      ".shopera-vitrine-room-shell.is-ready + .shopera-vitrine-fallback { display: none; }",
    );
  });
});
