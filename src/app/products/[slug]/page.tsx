import Link from "next/link";
import { notFound } from "next/navigation";
import { StorefrontHeader } from "@/components/storefront-header";
import { StorefrontFooter } from "@/components/storefront-footer";
import { StorefrontImage } from "@/components/storefront-image";
import { StorefrontSharedImage } from "@/components/storefront-shared-image";
import { StorefrontProductVariants } from "@/components/storefront-product-variants";
import { getStorefrontMarketState } from "@/shared/storefront/market-context";

interface Props {
  params: Promise<{ slug: string }>;
}

export const dynamic = "force-dynamic";

export default async function ProductPage({ params }: Props) {
  const { slug } = await params;
  const [marketState, storefront] = await Promise.all([
    getStorefrontMarketState(),
    import("@/modules/catalogue/services/storefront"),
  ]);
  const product = await storefront.getStorefrontProductBySlug(slug, marketState.selected);

  if (!product) notFound();

  const primaryImage = product.media.find((item) => item.isPrimary) ?? product.media[0];
  if (!primaryImage) notFound();

  return (
    <>
      <div className="announcement-bar">A considered collection, selected for you <span>—</span> Discover Shopera</div>
      <StorefrontHeader returnTo={`/products/${product.slug}`} />
      <main className="storefront-product-page">
        <div className="storefront-breadcrumb">
          <Link href="/">Home</Link><span>/</span>
          <Link href="/shop">Shop</Link><span>/</span>
          <Link href={`/category/${product.categorySlug}`}>{product.categoryName}</Link><span>/</span>
          <span>{product.name}</span>
        </div>
        <div className="storefront-product-detail">
          <section className="storefront-product-gallery" aria-label="Product images">
            <StorefrontSharedImage
              layoutId={`product-image-${product.id}`}
              className="storefront-product-main-image storefront-product-image-shared"
            >
              <StorefrontImage
                src={primaryImage.url}
                alt={primaryImage.altText ?? product.name}
                width={1000}
                height={1250}
                priority
                sizes="(max-width: 800px) 100vw, 58vw"
              />
            </StorefrontSharedImage>
            {product.media.length > 1 ? (
              <div className="storefront-product-thumbnails">
                {product.media.filter((item) => item.id !== primaryImage.id).map((item) => (
                  <div className="storefront-product-thumbnail" key={item.id}>
                    <StorefrontImage
                      src={item.url}
                      alt={item.altText ?? product.name}
                      width={360}
                      height={450}
                    />
                  </div>
                ))}
              </div>
            ) : null}
          </section>
          <section className="storefront-product-information">
            <p className="eyebrow"><span className="eyebrow-line" /> {product.brandName ?? product.categoryName}</p>
            <h1>{product.name}</h1>
            {product.description ? <p className="storefront-product-description">{product.description}</p> : null}
            <p className="storefront-market-note">
              {marketState.selected
                ? `Prices for ${marketState.selected.name} · ${marketState.selected.currencyCode}`
                : "Market pricing is not available yet"}
            </p>
            {marketState.selected ? (
              <StorefrontProductVariants
                variants={product.variants}
                product={{
                  id: product.id,
                  name: product.name,
                  slug: product.slug,
                  imageUrl: primaryImage.url,
                  imageAlt: primaryImage.altText ?? product.name,
                }}
                market={{
                  marketCode: marketState.selected.code,
                  marketName: marketState.selected.name,
                }}
              />
            ) : null}
            <div className="storefront-product-service-note">
              <p>Thoughtful pieces, carefully selected.</p>
              <span>Product availability and checkout will be confirmed before orders open.</span>
            </div>
            <Link href={`/category/${product.categorySlug}`} className="storefront-back-link">Explore more {product.categoryName.toLowerCase()}</Link>
          </section>
        </div>
      </main>
      <StorefrontFooter />
    </>
  );
}
