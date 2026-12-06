import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const styles = readFileSync(
  new URL("../../src/styles/globals.css", import.meta.url),
  "utf8",
);
const cart = readFileSync(
  new URL("../../src/components/storefront-cart-drawer.tsx", import.meta.url),
  "utf8",
);
const vitrine = readFileSync(
  new URL("../../src/components/storefront-vitrine-experience.tsx", import.meta.url),
  "utf8",
);

describe("storefront overlay and product media scrolling", () => {
  it("keeps the collection page scrollable behind the shopping bag", () => {
    expect(styles).toContain(".storefront-cart-overlay");
    expect(styles).toMatch(/\.storefront-cart-overlay\s*\{[^}]*pointer-events:\s*none/s);
    expect(styles).toMatch(/\.storefront-cart-drawer\s*\{[^}]*pointer-events:\s*auto/s);
    expect(cart).not.toContain("acquireBodyScrollLock");
  });

  it("keeps page scrolling available behind the Vitrine product sheet", () => {
    expect(styles).toMatch(/\.shopera-vitrine-panel-scrim\s*\{[^}]*pointer-events:\s*none/s);
    expect(styles).toMatch(/\.shopera-vitrine-panel\s*\{[^}]*pointer-events:\s*auto/s);
    expect(vitrine).not.toContain("acquireBodyScrollLock");
  });

  it("uses a compact garment sheet instead of the oversized full-width layout", () => {
    expect(styles).toContain(".shopera-vitrine-panel.is-garment");
    expect(styles).toContain("width: min(430px, 42vw);");
    expect(styles).toContain("max-height: min(790px, calc(100svh - 52px));");
    expect(styles).not.toContain("width: min(1040px, calc(100vw - 72px));");
  });

  it("uses one neutral image stage and contain-fit for catalogue product photography", () => {
    expect(styles).toMatch(/\.storefront-product-image\s*\{[^}]*object-fit:\s*contain/s);
    expect(styles).toMatch(/\.storefront-product-main-image img\s*\{[^}]*object-fit:\s*contain/s);
    expect(styles).toContain("background:#f3efe8");
  });
});
