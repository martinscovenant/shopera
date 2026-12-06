"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, Check, ChevronLeft, ChevronRight, Minus, Plus, ShoppingBag, X } from "lucide-react";
import { StorefrontImage } from "@/components/storefront-image";
import { useStorefrontCart } from "@/modules/cart/storefront-cart-context";
import { VITRINE_WALL_LABELS, type VitrineWall } from "@/modules/vitrine/utils/vitrine-wall";
import type { StorefrontVitrineProduct } from "@/modules/catalogue/services/storefront";
import { acquireBodyScrollLock } from "@/shared/storefront/body-scroll-lock";

const EMPTY_OPTION_VALUES: Record<string, string> = {};

interface Props {
  products: Array<StorefrontVitrineProduct & { wall: VitrineWall }>;
  market: { code: string; name: string };
}

interface RoomEventDetail {
  slug?: string;
  section?: string;
  colour?: string;
}

function readEventDetail(event: Event): RoomEventDetail {
  return (event as CustomEvent<RoomEventDetail>).detail ?? {};
}

function getGarmentSide(media: { altText: string | null; url: string }): "front" | "back" | null {
  const label = `${media.altText ?? ""} ${media.url}`.toLowerCase();
  const tokens = label.split(/[^a-z0-9]+/).filter(Boolean);
  if (tokens.some((token) => ["back", "rear", "reverse"].includes(token))) return "back";
  if (tokens.some((token) => ["front", "primary", "main"].includes(token))) return "front";
  return null;
}

function displayOptionValue(name: string, value: string): string {
  if (!/size/i.test(name)) return value;
  const normalised = value.toLowerCase().replace(/[\s_-]+/g, "");
  const labels: Record<string, string> = {
    small: "S", medium: "M", large: "L",
    extralarge: "XL", xlarge: "XL", xl: "XL",
    extrasmall: "XS", xsmall: "XS", xs: "XS",
    xxlarge: "XXL", xxl: "XXL", xxxlarge: "XXXL", xxxl: "XXXL",
  };
  return labels[normalised] ?? value;
}

function swatchFor(value: string): string {
  const source = value.toLowerCase();
  const known: Record<string, string> = {
    black: "#242220",
    white: "#f8f6f0",
    cream: "#e8ddc8",
    ivory: "#eee7d8",
    beige: "#c9b99f",
    brown: "#76543c",
    tan: "#b58b61",
    camel: "#b58b61",
    navy: "#263b56",
    blue: "#486e9a",
    indigo: "#344c75",
    red: "#a34337",
    burgundy: "#63323a",
    green: "#52664d",
    olive: "#73764c",
    grey: "#85837e",
    gray: "#85837e",
    pink: "#d9a8ad",
    orange: "#c76a35",
    yellow: "#d8b65b",
    purple: "#786081",
  };
  const key = Object.keys(known).find((name) => source.includes(name));
  if (key) return known[key];
  return source.includes("multi") ? "linear-gradient(135deg,#b45a40 0 25%,#d2ad63 25% 50%,#485b4b 50% 75%,#384766 75%)" : "#c9b99f";
}

export function StorefrontVitrineExperience({ products, market }: Props) {
  const roomRef = useRef<HTMLDivElement>(null);
  const [sceneReady, setSceneReady] = useState(false);
  const [activeWall, setActiveWall] = useState<"store" | VitrineWall>("store");
  const [activeSlug, setActiveSlug] = useState<string | null>(null);
  const [selectedOptions, setSelectedOptions] = useState<{
    slug: string | null;
    values: Record<string, string>;
  }>({ slug: null, values: {} });
  const [activeImage, setActiveImage] = useState(0);
  const [quantity, setQuantity] = useState(1);
  const [added, setAdded] = useState(false);
  const [touchStart, setTouchStart] = useState<number | null>(null);
  const galleryTouchStart = useRef<number | null>(null);
  const { addItem } = useStorefrontCart();

  const productBySlug = useMemo(
    () => new Map(products.map((product) => [product.slug, product])),
    [products],
  );
  const activeProduct = activeSlug ? productBySlug.get(activeSlug) ?? null : null;
  const optionNames = useMemo(
    () => activeProduct ? [...new Set(activeProduct.variants.flatMap((variant) => Object.keys(variant.optionValues)))] : [],
    [activeProduct],
  );
  const activeOptionValues = selectedOptions.slug === activeSlug
    ? selectedOptions.values
    : EMPTY_OPTION_VALUES;
  const selectedVariant = useMemo(() => {
    if (!activeProduct) return null;
    return activeProduct.variants.find((variant) =>
      optionNames.every((name) => variant.optionValues[name] === activeOptionValues[name])
      && variant.amountMinor !== null
      && Boolean(variant.currencyCode)
      && variant.minorUnit !== null,
    ) ?? null;
  }, [activeProduct, optionNames, activeOptionValues]);

  const availableWalls = useMemo(() => {
    const wallOrder: VitrineWall[] = ["clothing", "caps", "shoes", "bags", "objects"];
    return wallOrder.filter((wall) => products.some((product) => product.wall === wall));
  }, [products]);

  const dispatchRoomEvent = useCallback((name: string, detail: RoomEventDetail = {}) => {
    roomRef.current?.dispatchEvent(new CustomEvent(name, { detail, bubbles: true }));
  }, []);

  const selectProduct = useCallback((slug: string) => {
    const product = productBySlug.get(slug);
    if (!product) return;
    const firstPriced = product.variants.find((variant) => variant.amountMinor !== null)
      ?? product.variants[0];
    setSelectedOptions({ slug, values: firstPriced?.optionValues ?? {} });
    setActiveImage(0);
    setQuantity(1);
    setAdded(false);
    setActiveWall(product.wall);
    setActiveSlug(slug);
  }, [productBySlug]);

  useEffect(() => {
    const root = roomRef.current;
    if (!root) return;

    const handleReady = () => setSceneReady(true);
    const handleFailure = () => setSceneReady(false);
    const handleSelect = (event: Event) => {
      const { slug } = readEventDetail(event);
      const product = slug ? productBySlug.get(slug) : null;
      if (product) selectProduct(product.slug);
    };
    root.addEventListener("shopera-vitrine:ready", handleReady);
    root.addEventListener("shopera-vitrine:error", handleFailure);
    root.addEventListener("shopera-vitrine:select", handleSelect);

    const mount = () => window.dispatchEvent(new Event("shopera-vitrine:mount"));
    const existing = document.querySelector<HTMLScriptElement>("script[data-shopera-vitrine-script]");
    if (existing) {
      if (existing.dataset.loaded === "true") mount();
      else existing.addEventListener("load", mount, { once: true });
    } else {
      const script = document.createElement("script");
      script.type = "module";
      script.src = "/shopera-vitrine.js";
      script.dataset.shoperaVitrineScript = "true";
      script.addEventListener("load", () => {
        script.dataset.loaded = "true";
        mount();
      }, { once: true });
      script.addEventListener("error", handleFailure, { once: true });
      document.head.appendChild(script);
    }

    return () => {
      root.removeEventListener("shopera-vitrine:ready", handleReady);
      root.removeEventListener("shopera-vitrine:error", handleFailure);
      root.removeEventListener("shopera-vitrine:select", handleSelect);
      existing?.removeEventListener("load", mount);
      window.dispatchEvent(new CustomEvent("shopera-vitrine:unmount", { detail: { root } }));
    };
  }, [productBySlug, selectProduct]);

  useEffect(() => {
    if (activeProduct) {
      dispatchRoomEvent("shopera-vitrine:focus", { slug: activeProduct.slug });
    } else {
      dispatchRoomEvent("shopera-vitrine:close");
    }
  }, [activeProduct, dispatchRoomEvent]);

  useEffect(() => {
    if (!activeProduct || !selectedVariant) return;
    const colourEntry = Object.entries(selectedVariant.optionValues).find(([name]) => /colou?r|shade/i.test(name));
    dispatchRoomEvent("shopera-vitrine:variant", {
      slug: activeProduct.slug,
      colour: colourEntry?.[1] ?? "",
    });
  }, [activeProduct, selectedVariant, dispatchRoomEvent]);

  useEffect(() => {
    if (!activeProduct) return;
    const desktopModal = window.matchMedia("(min-width: 761px)").matches;
    const releaseBodyScroll = desktopModal ? acquireBodyScrollLock() : null;
    if (!desktopModal) {
      const room = roomRef.current;
      window.requestAnimationFrame(() => {
        room?.scrollIntoView({
          behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
          block: "start",
        });
      });
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setActiveSlug(null);
      if (event.key === "ArrowRight" || event.key === "ArrowLeft") {
        const wallProducts = products.filter((product) => product.wall === activeProduct.wall);
        const currentIndex = wallProducts.findIndex((product) => product.slug === activeProduct.slug);
        const direction = event.key === "ArrowRight" ? 1 : -1;
        const next = wallProducts[(currentIndex + direction + wallProducts.length) % wallProducts.length];
        if (next) selectProduct(next.slug);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      releaseBodyScroll?.();
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [activeProduct, products, selectProduct]);

  const selectWall = (wall: "store" | VitrineWall) => {
    setActiveWall(wall);
    setActiveSlug(null);
    dispatchRoomEvent("shopera-vitrine:section", { section: wall });
  };

  const selectOption = (name: string, value: string) => {
    if (!activeSlug || !activeProduct) return;
    setSelectedOptions((current) => ({
      slug: activeSlug,
      values: {
        ...(current.slug === activeSlug ? current.values : {}),
        [name]: value,
      },
    }));
    // Use a colour-specific product photo only when one is actually uploaded.
    // Never tint a different colour photograph and present it as a real variant.
    if (/colou?r|shade/i.test(name)) {
      const matchingMediaIndex = activeProduct.media.findIndex((media) => {
        const description = `${media.altText ?? ""} ${media.url}`.toLowerCase();
        return description.includes(value.toLowerCase());
      });
      if (matchingMediaIndex >= 0) setActiveImage(matchingMediaIndex);
    }
    setAdded(false);
  };

  const addToBag = () => {
    if (!activeProduct || !selectedVariant || selectedVariant.amountMinor === null
      || !selectedVariant.currencyCode || selectedVariant.minorUnit === null) return;

    const optionLabel = Object.entries(selectedVariant.optionValues)
      .map(([name, value]) => `${name}: ${value}`)
      .join(" · ") || "Selected option";

    dispatchRoomEvent("shopera-vitrine:add", { slug: activeProduct.slug });
    addItem({
      productId: activeProduct.id,
      productSlug: activeProduct.slug,
      productName: activeProduct.name,
      imageUrl: activeProduct.imageUrl,
      imageAlt: activeProduct.imageAlt,
      variantId: selectedVariant.id,
      optionLabel,
      sku: selectedVariant.sku,
      marketCode: market.code,
      marketName: market.name,
      currencyCode: selectedVariant.currencyCode,
      minorUnit: selectedVariant.minorUnit,
      amountMinor: selectedVariant.amountMinor,
    }, quantity);
    setAdded(true);
    // The cart drawer becomes the active surface; remove the product modal so it\n    // cannot leave a second scroll lock or sit underneath the bag overlay.\n    setActiveSlug(null);
  };

  const stepProduct = (direction: number) => {
    if (!activeProduct) return;
    const group = products.filter((product) => product.wall === activeProduct.wall);
    const index = group.findIndex((product) => product.slug === activeProduct.slug);
    const next = group[(index + direction + group.length) % group.length];
    if (next) selectProduct(next.slug);
  };

  const handlePanelTouchEnd = (event: React.TouchEvent<HTMLElement>) => {
    if (touchStart === null) return;
    const endY = event.changedTouches[0]?.clientY;
    if (endY !== undefined && endY - touchStart > 85) setActiveSlug(null);
    setTouchStart(null);
  };

  const gallery = activeProduct?.media.length ? activeProduct.media : activeProduct ? [{
    id: activeProduct.id,
    url: activeProduct.imageUrl,
    altText: activeProduct.imageAlt,
    isPrimary: true,
  }] : [];
  const currentImage = gallery[Math.min(activeImage, Math.max(0, gallery.length - 1))];
  const garmentFrontIndex = activeProduct?.wall === "clothing"
    ? gallery.findIndex((image) => getGarmentSide(image) === "front")
    : -1;
  const garmentBackIndex = activeProduct?.wall === "clothing"
    ? gallery.findIndex((image) => getGarmentSide(image) === "back")
    : -1;
  const hasRealFrontAndBack = garmentFrontIndex >= 0
    && garmentBackIndex >= 0
    && garmentFrontIndex !== garmentBackIndex;
  const handleGalleryTouchStart = (event: React.TouchEvent<HTMLDivElement>) => {
    galleryTouchStart.current = event.touches[0]?.clientX ?? null;
  };
  const handleGalleryTouchEnd = (event: React.TouchEvent<HTMLDivElement>) => {
    const startX = galleryTouchStart.current;
    const endX = event.changedTouches[0]?.clientX;
    galleryTouchStart.current = null;
    if (startX === null || endX === undefined || gallery.length < 2) return;
    const distance = endX - startX;
    if (Math.abs(distance) < 42) return;
    setActiveImage((current) => Math.max(0, Math.min(gallery.length - 1, current + (distance < 0 ? 1 : -1))));
  };
  const wallProducts = activeProduct ? products.filter((product) => product.wall === activeProduct.wall) : [];
  const selectedIndex = activeProduct ? wallProducts.findIndex((product) => product.slug === activeProduct.slug) : -1;

  return (
    <section className="shopera-vitrine-page">
      <div className="shopera-vitrine-intro">
        <div>
          <p className="eyebrow"><span className="eyebrow-line" /> THE SHOPERA VIRTUAL STORE</p>
          <h1>Step inside<br /><em>Shopera.</em></h1>
          <p>Walk through the collection. Discover pieces on the rail and around the room, then open any piece to explore its options.</p>
        </div>
        <Link href="/shop" className="vitrine-exit-link"><ArrowLeft size={15} /> Browse the collection</Link>
      </div>

      <div
        ref={roomRef}
        className={`shopera-vitrine-room-shell ${sceneReady ? "is-ready" : ""}`}
        data-shopera-vitrine-room
        data-items={JSON.stringify(products.map((product) => ({
          id: product.id,
          slug: product.slug,
          title: product.name,
          category: product.categoryName,
          wall: product.wall,
          // Dedicated transparent cut-outs affect the room only. The product panel,
          // fallback catalogue, cart and checkout continue using product.imageUrl.
          image: product.vitrineImageUrl ?? product.imageUrl,
          isCutout: Boolean(product.vitrineImageUrl),
          hasHanger: Boolean(product.vitrineImageHasHanger),
          price: product.priceLabel,
        })))}
        role="region"
        aria-label="Interactive three-dimensional Shopera store"
      >
        <canvas
          className="shopera-vitrine-canvas"
          data-vitrine-canvas
          tabIndex={0}
          aria-label="Interactive Shopera showroom. Drag or swipe left and right to walk the main aisle. Arrow keys move through the aisle or the selected display; press Enter to open a product."
          aria-keyshortcuts="ArrowLeft ArrowRight Enter Space"
        />
        <div className="shopera-vitrine-mast" aria-hidden="true">
          <strong>SHOPERA</strong>
          <span>A CONSIDERED COLLECTION · SELECTED FOR YOU</span>
        </div>
        <p className="shopera-vitrine-hint" aria-hidden="true">
          {sceneReady ? "Swipe left or right to walk the showroom · choose a display below · select a piece to explore" : "Preparing the Shopera room"}
        </p>
        <nav className="shopera-vitrine-menu" aria-label="Virtual store displays">
          <button type="button" aria-current={activeWall === "store"} onClick={() => selectWall("store")}>Store</button>
          {availableWalls.map((wall) => (
            <button key={wall} type="button" aria-current={activeWall === wall} onClick={() => selectWall(wall)}>
              {VITRINE_WALL_LABELS[wall]}
            </button>
          ))}
        </nav>
      </div>

      {!sceneReady ? (
        <div className="shopera-vitrine-fallback" aria-label="Browse the Shopera collection">
          <div className="shopera-vitrine-fallback-heading">
            <p className="eyebrow">THE COLLECTION · BROWSE EVERY PIECE</p>
            <span>{products.length} {products.length === 1 ? "piece" : "pieces"}</span>
          </div>
          <div className="shopera-vitrine-fallback-grid">
            {products.map((product) => (
              <button type="button" className="shopera-vitrine-fallback-card" key={product.id} aria-label={`View ${product.name}`} onClick={() => selectProduct(product.slug)}>
                <span className="shopera-vitrine-fallback-image">
                  <StorefrontImage src={product.imageUrl} alt={product.imageAlt} width={480} height={600} />
                </span>

              </button>
            ))}
          </div>
        </div>
      ) : null}

      {activeProduct ? (
        <div className={`shopera-vitrine-panel-scrim ${activeProduct.wall === "clothing" ? "is-garment" : ""}`}>
          <button
            type="button"
            className="shopera-vitrine-panel-backdrop"
            aria-label="Close product details"
            onClick={() => setActiveSlug(null)}
          />
          <aside
            className={`shopera-vitrine-panel ${activeProduct.wall === "clothing" ? "is-garment" : ""}`}
            role="dialog"
            aria-modal="true"
            aria-labelledby="shopera-vitrine-product-title"
            onClick={(event) => event.stopPropagation()}
          >
            <span
              className="shopera-vitrine-panel-grab"
              aria-hidden="true"
              onTouchStart={(event) => setTouchStart(event.touches[0]?.clientY ?? null)}
              onTouchEnd={handlePanelTouchEnd}
            />
            <div className="shopera-vitrine-panel-top">
              <div className="shopera-vitrine-pager">
                <button type="button" aria-label="Previous piece" onClick={() => stepProduct(-1)} disabled={wallProducts.length < 2}><ChevronLeft size={17} /></button>
                <span>{selectedIndex + 1} / {wallProducts.length}</span>
                <button type="button" aria-label="Next piece" onClick={() => stepProduct(1)} disabled={wallProducts.length < 2}><ChevronRight size={17} /></button>
              </div>
              <button type="button" className="shopera-vitrine-close" aria-label="Close product details" onClick={() => setActiveSlug(null)}><X size={18} /></button>
            </div>

            <div className="shopera-vitrine-product-top">
              <div
                className={`shopera-vitrine-gallery-main ${activeProduct.wall === "clothing" ? "is-garment-image" : ""}`}
                onTouchStart={handleGalleryTouchStart}
                onTouchEnd={handleGalleryTouchEnd}
                aria-label={activeProduct.wall === "clothing" ? "Swipe horizontally to view the garment photos" : "Product photo"}
              >
                {currentImage ? (
                  <StorefrontImage
                    key={currentImage.id}
                    src={currentImage.url}
                    alt={currentImage.altText ?? activeProduct.name}
                    width={1000}
                    height={1250}
                    priority
                  />
                ) : null}
                {activeProduct.wall === "clothing" && gallery.length > 1 ? (
                  <span className="shopera-vitrine-gallery-swipe-hint">Swipe to view more photos</span>
                ) : null}
              </div>
              <div className="shopera-vitrine-product-copy">
                <p className="eyebrow">{activeProduct.brandName ?? activeProduct.categoryName}</p>
                <h2 id="shopera-vitrine-product-title">{activeProduct.name}</h2>
                <p className="shopera-vitrine-price">
                  {selectedVariant?.priceLabel ?? activeProduct.priceLabel}
                  {selectedVariant?.compareAtLabel ? <s>{selectedVariant.compareAtLabel}</s> : null}
                </p>
                <span className="shopera-vitrine-category">{activeProduct.categoryName}</span>
                <Link href={`/products/${activeProduct.slug}`} className="shopera-vitrine-details-link">Full details <ArrowRight size={13} /></Link>
              </div>
            </div>

            {hasRealFrontAndBack ? (
              <div className="shopera-vitrine-garment-views" aria-label="Garment views">
                <button
                  type="button"
                  aria-pressed={activeImage === garmentFrontIndex}
                  onClick={() => setActiveImage(garmentFrontIndex)}
                >
                  Front
                </button>
                <button
                  type="button"
                  aria-pressed={activeImage === garmentBackIndex}
                  onClick={() => setActiveImage(garmentBackIndex)}
                >
                  Back
                </button>
              </div>
            ) : null}

            {activeProduct.description?.trim() ? (
              <p className="shopera-vitrine-description">{activeProduct.description}</p>
            ) : null}

            {gallery.length > 1 ? (
              <div className="shopera-vitrine-gallery-thumbs" aria-label="Product photos">
                {gallery.map((image, index) => (
                  <button type="button" key={image.id} aria-label={`Show photo ${index + 1}`} aria-pressed={activeImage === index} onClick={() => setActiveImage(index)}>
                    <StorefrontImage src={image.url} alt={image.altText ?? activeProduct.name} width={100} height={125} />
                  </button>
                ))}
              </div>
            ) : null}

            <div className="shopera-vitrine-options">
              {optionNames.map((name) => {
                const values = [...new Set(activeProduct.variants.map((variant) => variant.optionValues[name]).filter(Boolean))];
                const isColour = /colou?r|shade/i.test(name);
                return (
                  <div className="shopera-vitrine-option" key={name}>
                    <div className="shopera-vitrine-option-heading">
                      <span>{name}</span>
                      <strong>{activeOptionValues[name] ? displayOptionValue(name, activeOptionValues[name]) : "Choose"}</strong>
                    </div>
                    <div className={`shopera-vitrine-option-values ${isColour ? "is-colour" : ""}`}>
                      {values.map((value) => {
                        const canSelect = activeProduct.variants.some((variant) =>
                          variant.optionValues[name] === value
                          && variant.amountMinor !== null
                          && optionNames.every((other) => other === name || variant.optionValues[other] === activeOptionValues[other]),
                        );
                        return (
                          <button
                            key={value}
                            type="button"
                            aria-pressed={activeOptionValues[name] === value}
                            aria-label={`${name}: ${value}`}
                            title={value}
                            disabled={!canSelect}
                            onClick={() => selectOption(name, value)}
                            style={isColour ? { "--vitrine-swatch": swatchFor(value) } as CSSProperties : undefined}
                          >
                            {isColour ? <span aria-hidden="true" /> : displayOptionValue(name, value)}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="shopera-vitrine-buy-row">
              <div className="shopera-vitrine-quantity">
                <span>Qty</span>
                <div>
                  <button type="button" aria-label="Decrease quantity" disabled={quantity <= 1} onClick={() => setQuantity((value) => Math.max(1, value - 1))}><Minus size={13} /></button>
                  <span>{quantity}</span>
                  <button type="button" aria-label="Increase quantity" disabled={quantity >= 99} onClick={() => setQuantity((value) => Math.min(99, value + 1))}><Plus size={13} /></button>
                </div>
              </div>
              <button type="button" className="shopera-vitrine-add" disabled={!selectedVariant} onClick={addToBag}>
                {added ? <><Check size={15} /> Added to bag</> : <><ShoppingBag size={15} /> Add to bag</>}
              </button>
            </div>
            {!selectedVariant ? <p className="shopera-vitrine-unavailable">Choose an available combination to continue.</p> : null}
            <p className="shopera-vitrine-note">Prices are shown for {market.name}. Stock is checked again when you continue to checkout.</p>
          </aside>
        </div>
      ) : null}
    </section>
  );
}
