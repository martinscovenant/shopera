/**
 * Coordinates scroll locking for overlapping storefront overlays.
 *
 * The Vitrine product sheet and shopping-bag drawer can open/close in the
 * same React update. A shared reference count prevents one overlay from
 * restoring body scrolling while another overlay is still active.
 */
let activeLocks = 0;
let originalOverflow: string | null = null;

export function acquireBodyScrollLock(): () => void {
  if (typeof document === "undefined") return () => undefined;

  if (activeLocks === 0) {
    originalOverflow = document.body.style.overflow;
  }

  activeLocks += 1;
  document.body.style.overflow = "hidden";

  let released = false;
  return () => {
    if (released) return;
    released = true;

    activeLocks = Math.max(0, activeLocks - 1);
    if (activeLocks === 0) {
      document.body.style.overflow = originalOverflow ?? "";
      originalOverflow = null;
    }
  };
}
