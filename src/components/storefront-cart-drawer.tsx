"use client";

import Link from "next/link";
import { useEffect } from "react";
import { AnimatePresence, motion } from "motion/react";
import { ArrowRight, Minus, Plus, ShoppingBag, Trash2, X } from "lucide-react";
import { StorefrontImage } from "@/components/storefront-image";
import { useStorefrontCart } from "@/modules/cart/storefront-cart-context";
import { formatMinorUnits } from "@/modules/pricing/utils/money";
import { acquireBodyScrollLock } from "@/shared/storefront/body-scroll-lock";

export function StorefrontCartDrawer() {
  const {
    items,
    totalQuantity,
    isOpen,
    openCart,
    closeCart,
    updateQuantity,
    removeItem,
  } = useStorefrontCart();

  useEffect(() => {
    if (!isOpen) return;

    const releaseBodyScroll = acquireBodyScrollLock();
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") closeCart();
    };
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      releaseBodyScroll();
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen, closeCart]);

  const subtotalGroups = new Map<string, {
    marketName: string;
    currencyCode: string;
    minorUnit: number;
    amountMinor: number;
  }>();
  for (const item of items) {
    const key = `${item.marketCode}:${item.currencyCode}`;
    const group = subtotalGroups.get(key) ?? {
      marketName: item.marketName,
      currencyCode: item.currencyCode,
      minorUnit: item.minorUnit,
      amountMinor: 0,
    };
    group.amountMinor += item.amountMinor * item.quantity;
    subtotalGroups.set(key, group);
  }

  return (
    <>
      <button
        className="icon-button bag-action storefront-cart-trigger"
        aria-label={`Open shopping bag, ${totalQuantity} items`}
        aria-expanded={isOpen}
        aria-controls="storefront-cart-drawer"
        type="button"
        onClick={openCart}
      >
        <ShoppingBag size={19} strokeWidth={1.5} />
        <motion.span
          key={totalQuantity}
          className="bag-count"
          initial={{ scale: 1.35, opacity: 0.35 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ duration: 0.24 }}
        >
          {totalQuantity}
        </motion.span>
      </button>
      <AnimatePresence>
        {isOpen ? (
          <motion.div
            className="storefront-cart-overlay"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.24 }}
          >
            <button
              type="button"
              className="storefront-cart-backdrop"
              aria-label="Close shopping bag"
              onClick={closeCart}
            />
            <motion.aside
              className="storefront-cart-drawer"
              id="storefront-cart-drawer"
              role="dialog"
              aria-modal="true"
              aria-labelledby="storefront-cart-title"
              initial={{ x: "100%" }}
              animate={{ x: 0 }}
              exit={{ x: "100%" }}
              transition={{ duration: 0.46, ease: [0.22, 1, 0.36, 1] }}
            >
              <header className="storefront-cart-header">
                <div>
                  <p className="eyebrow"><span className="eyebrow-line" /> YOUR SELECTION</p>
                  <h2 id="storefront-cart-title">Shopping bag <span>({totalQuantity})</span></h2>
                </div>
                <button
                  type="button"
                  className="icon-button storefront-overlay-close"
                  aria-label="Close shopping bag"
                  onClick={closeCart}
                >
                  <X size={20} strokeWidth={1.5} />
                </button>
              </header>

              {items.length > 0 ? (
                <>
                  <div className="storefront-cart-items">
                    <AnimatePresence initial={false}>
                      {items.map((item) => (
                        <motion.article
                          className="storefront-cart-item"
                          key={item.key}
                          layout
                          initial={{ opacity: 0, x: 24 }}
                          animate={{ opacity: 1, x: 0 }}
                          exit={{ opacity: 0, x: 32, height: 0, marginBottom: 0 }}
                          transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
                        >
                          <Link href={`/products/${item.productSlug}`} onClick={closeCart} className="storefront-cart-item-image">
                            <StorefrontImage src={item.imageUrl} alt={item.imageAlt} width={140} height={175} />
                          </Link>
                          <div className="storefront-cart-item-content">
                            <p className="storefront-cart-item-market">{item.marketName} · {item.currencyCode}</p>
                            <Link href={`/products/${item.productSlug}`} onClick={closeCart} className="storefront-cart-item-name">{item.productName}</Link>
                            <p className="storefront-cart-item-option">{item.optionLabel}</p>
                            <strong className="storefront-cart-item-price">
                              {formatMinorUnits(item.amountMinor, item.currencyCode, item.minorUnit)}
                            </strong>
                            <div className="storefront-cart-item-controls">
                              <div className="storefront-cart-quantity" aria-label={`Quantity for ${item.productName}`}>
                                <button
                                  type="button"
                                  aria-label="Decrease quantity"
                                  disabled={item.quantity <= 1}
                                  onClick={() => updateQuantity(item.key, item.quantity - 1)}
                                >
                                  <Minus size={12} />
                                </button>
                                <span aria-live="polite">{item.quantity}</span>
                                <button
                                  type="button"
                                  aria-label="Increase quantity"
                                  disabled={item.quantity >= 99}
                                  onClick={() => updateQuantity(item.key, item.quantity + 1)}
                                >
                                  <Plus size={12} />
                                </button>
                              </div>
                              <button
                                type="button"
                                className="storefront-cart-remove"
                                onClick={() => removeItem(item.key)}
                              >
                                <Trash2 size={13} /> Remove
                              </button>
                            </div>
                          </div>
                        </motion.article>
                      ))}
                    </AnimatePresence>
                  </div>
                  <footer className="storefront-cart-footer">
                    <div className="storefront-cart-subtotals">
                      {[...subtotalGroups.entries()].map(([key, group]) => (
                        <div key={key}>
                          <span>{group.marketName} subtotal</span>
                          <strong>{formatMinorUnits(group.amountMinor, group.currencyCode, group.minorUnit)}</strong>
                        </div>
                      ))}
                    </div>
                    <p>Prices are saved in the market and currency selected when each item was added. Stock is reserved for 20 minutes after you continue to secure payment.</p>
                    <Link href="/checkout" className="storefront-cart-checkout" onClick={closeCart}>
                      Continue to checkout <ArrowRight size={15} />
                    </Link>
                    <Link href="/shop" className="storefront-cart-continue" onClick={closeCart}>Continue shopping</Link>
                  </footer>
                </>
              ) : (
                <div className="storefront-cart-empty">
                  <span><ShoppingBag size={28} strokeWidth={1.2} /></span>
                  <h3>Your bag is waiting.</h3>
                  <p>Discover a piece that feels like you.</p>
                  <Link href="/shop" className="text-link" onClick={closeCart}>Explore the collection</Link>
                </div>
              )}
            </motion.aside>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </>
  );
}
