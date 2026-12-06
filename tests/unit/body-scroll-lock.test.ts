import { afterEach, describe, expect, it, vi } from "vitest";
import { acquireBodyScrollLock } from "../../src/shared/storefront/body-scroll-lock";

describe("storefront body scroll lock", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("restores the pre-existing body overflow after the final lock is released", () => {
    const body = { style: { overflow: "clip" } };
    vi.stubGlobal("document", { body });

    const release = acquireBodyScrollLock();
    expect(body.style.overflow).toBe("hidden");

    release();
    expect(body.style.overflow).toBe("clip");
  });

  it("keeps the page locked until every overlay releases its lock", () => {
    const body = { style: { overflow: "" } };
    vi.stubGlobal("document", { body });

    const releaseProductSheet = acquireBodyScrollLock();
    const releaseCartDrawer = acquireBodyScrollLock();

    releaseProductSheet();
    expect(body.style.overflow).toBe("hidden");

    releaseCartDrawer();
    expect(body.style.overflow).toBe("");
  });

  it("makes each release callback idempotent", () => {
    const body = { style: { overflow: "auto" } };
    vi.stubGlobal("document", { body });

    const release = acquireBodyScrollLock();
    release();
    release();

    expect(body.style.overflow).toBe("auto");
  });
});
