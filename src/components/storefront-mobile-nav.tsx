"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { ArrowUpRight, Menu, X } from "lucide-react";

interface NavigationItem {
  label: string;
  href: string;
}

export function StorefrontMobileNav({ items }: { items: NavigationItem[] }) {
  const [isOpen, setIsOpen] = useState(false);

  useEffect(() => {
    if (!isOpen) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setIsOpen(false);
    };
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen]);

  return (
    <>
      <button
        className="icon-button storefront-mobile-nav-trigger"
        aria-label={isOpen ? "Close navigation menu" : "Open navigation menu"}
        aria-expanded={isOpen}
        aria-controls="storefront-mobile-nav-dialog"
        type="button"
        onClick={() => setIsOpen((open) => !open)}
      >
        {isOpen ? <X size={20} strokeWidth={1.5} /> : <Menu size={20} strokeWidth={1.5} />}
      </button>
      <AnimatePresence>
        {isOpen ? (
          <motion.div
            className="storefront-mobile-nav-overlay"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.24 }}
          >
            <button
              type="button"
              className="storefront-mobile-nav-backdrop"
              aria-label="Close navigation"
              onClick={() => setIsOpen(false)}
            />
            <motion.nav
              className="storefront-mobile-nav-drawer"
              id="storefront-mobile-nav-dialog"
              role="dialog"
              aria-modal="true"
              aria-label="Shopera navigation"
              initial={{ x: "-100%" }}
              animate={{ x: 0 }}
              exit={{ x: "-100%" }}
              transition={{ duration: 0.42, ease: [0.22, 1, 0.36, 1] }}
            >
              <div className="storefront-mobile-nav-heading">
                <span className="wordmark">SHOPERA</span>
                <button
                  type="button"
                  className="icon-button storefront-overlay-close"
                  aria-label="Close navigation"
                  onClick={() => setIsOpen(false)}
                >
                  <X size={20} strokeWidth={1.5} />
                </button>
              </div>
              <p className="eyebrow"><span className="eyebrow-line" /> DISCOVER THE COLLECTION</p>
              <div className="storefront-mobile-nav-links">
                {items.map((item, index) => (
                  <motion.div
                    key={item.href}
                    initial={{ opacity: 0, x: -14 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: 0.08 + index * 0.045, duration: 0.32 }}
                  >
                    <Link href={item.href} onClick={() => setIsOpen(false)}>
                      <span>{item.label}</span><ArrowUpRight size={17} strokeWidth={1.4} />
                    </Link>
                  </motion.div>
                ))}
              </div>
              <span className="storefront-mobile-nav-footnote">A CONSIDERED COLLECTION, SELECTED FOR YOU</span>
            </motion.nav>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </>
  );
}
