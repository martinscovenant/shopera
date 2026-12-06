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

  it("opens on a centred view through the full room", () => {
    expect(renderer).toContain(
      "store: { position: [0, 2.85, 11.4], look: [0, 1.7, -0.15] }",
    );
  });

  it("keeps every published product browsable independently of WebGL readiness", () => {
    expect(experience).toContain(
      '<div className="shopera-vitrine-fallback" aria-label="Browse the Shopera collection">',
    );
    expect(experience).toContain("{products.map((product) => (");
    expect(experience).not.toContain("{!sceneReady ? (");
    expect(styles).not.toContain(
      ".shopera-vitrine-room-shell.is-ready + .shopera-vitrine-fallback { display: none; }",
    );
  });
});
