"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { ArrowUpRight, Search, X } from "lucide-react";

interface CategoryLink {
  name: string;
  slug: string;
}

export function StorefrontSearchOverlay({ categories }: { categories: CategoryLink[] }) {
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
        className="icon-button search-action"
        aria-label="Open product search"
        aria-expanded={isOpen}
        aria-controls="storefront-search-dialog"
        type="button"
        onClick={() => setIsOpen(true)}
      >
        <Search size={19} strokeWidth={1.5} />
      </button>
      <AnimatePresence>
        {isOpen ? (
          <motion.div
            className="storefront-search-overlay"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
          >
            <button
              type="button"
              className="storefront-search-backdrop"
              aria-label="Close search"
              onClick={() => setIsOpen(false)}
            />
            <motion.section
              className="storefront-search-dialog"
              id="storefront-search-dialog"
              role="dialog"
              aria-modal="true"
              aria-labelledby="storefront-search-title"
              initial={{ opacity: 0, y: -28, scale: 0.985, filter: "blur(7px)" }}
              animate={{ opacity: 1, y: 0, scale: 1, filter: "blur(0px)" }}
              exit={{ opacity: 0, y: -16, scale: 0.99, filter: "blur(4px)" }}
              transition={{ duration: 0.42, ease: [0.22, 1, 0.36, 1] }}
            >
              <div className="storefront-search-dialog-top">
                <Link href="/" className="wordmark" onClick={() => setIsOpen(false)}>SHOPERA</Link>
                <button
                  type="button"
                  className="icon-button storefront-overlay-close"
                  aria-label="Close search"
                  onClick={() => setIsOpen(false)}
                >
                  <X size={21} strokeWidth={1.5} />
                </button>
              </div>
              <div className="storefront-search-dialog-content">
                <p className="eyebrow"><span className="eyebrow-line" /> FIND YOUR NEXT FAVOURITE</p>
                <h2 id="storefront-search-title">What are you <em>looking for?</em></h2>
                <form action="/shop" method="get" className="storefront-search-overlay-form">
                  <Search size={21} strokeWidth={1.4} />
                  <label className="sr-only" htmlFor="storefront-overlay-query">Search the collection</label>
                  <input
                    id="storefront-overlay-query"
                    name="q"
                    type="search"
                    minLength={1}
                    maxLength={100}
                    placeholder="Try a jacket, bag or accessory"
                    autoComplete="off"
                    autoFocus
                  />
                  <button type="submit" aria-label="Search collection"><ArrowUpRight size={20} /></button>
                </form>
                <div className="storefront-search-suggestions">
                  <span>EXPLORE DEPARTMENTS</span>
                  <div>
                    {categories.slice(0, 5).map((category) => (
                      <Link
                        key={category.slug}
                        href={`/category/${category.slug}`}
                        onClick={() => setIsOpen(false)}
                      >
                        {category.name}<ArrowUpRight size={13} />
                      </Link>
                    ))}
                  </div>
                </div>
              </div>
            </motion.section>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </>
  );
}
