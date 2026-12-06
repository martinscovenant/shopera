import { and, asc, desc, eq, ilike, inArray } from "drizzle-orm";
import { db } from "@/shared/database/client";
import {
  brands,
  categories,
  marketCurrencies,
  marketPriceEntries,
  marketPriceLists,
  markets,
  productMedia,
  productVariants,
  products,
  currencies,
} from "@/shared/database/schema";
import type { StorefrontMarketSelection } from "@/modules/markets/services/markets";
import { formatMinorUnits } from "@/modules/pricing/utils/money";
import {
  isStorefrontProductReady,
  summarizeStorefrontPrices,
} from "../utils/storefront-price";
import { sortStorefrontProducts, type StorefrontSort } from "../utils/storefront-sort";
import { getVitrineRoomCutout } from "@/modules/vitrine/utils/vitrine-cutout";

export interface StorefrontCategory {
  id: string;
  name: string;
  slug: string;
  description: string | null;
}

export interface StorefrontProductCard {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  categoryName: string;
  categorySlug: string;
  brandName: string | null;
  imageUrl: string;
  imageAlt: string;
  priceLabel: string;
  compareAtLabel: string | null;
}

export interface StorefrontProductVariant {
  id: string;
  sku: string | null;
  optionValues: Record<string, string>;
  priceLabel: string | null;
  compareAtLabel: string | null;
  amountMinor: number | null;
  currencyCode: string | null;
  minorUnit: number | null;
}

export interface StorefrontProductDetail {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  categoryName: string;
  categorySlug: string;
  brandName: string | null;
  media: Array<{ id: string; url: string; altText: string | null; isPrimary: boolean }>;
  variants: StorefrontProductVariant[];
}

export interface StorefrontVitrineProduct extends StorefrontProductDetail {
  imageUrl: string;
  imageAlt: string;
  priceLabel: string;
  compareAtLabel: string | null;
  /** Transparent cut-out used only in the 3D room; catalogue media remains authoritative elsewhere. */
  vitrineImageUrl: string | null;
  /** Three cut-outs already include a wooden hanger; the Ember bomber needs the room hanger. */
  vitrineImageHasHanger: boolean;
}

/**
 * A customer-facing product is publishable only when the selected market has
 * an active default price for at least one active variant and the product has
 * at least one image. Incomplete admin/test records stay out of the storefront.
 */
async function listMarketReadyProductRefs(market: StorefrontMarketSelection | null) {
  if (!market) return [];

  return db.selectDistinct({
    productId: products.id,
    categoryId: products.categoryId,
  })
    .from(products)
    .innerJoin(categories, eq(products.categoryId, categories.id))
    .innerJoin(productVariants, eq(productVariants.productId, products.id))
    .innerJoin(productMedia, eq(productMedia.productId, products.id))
    .innerJoin(marketPriceEntries, eq(marketPriceEntries.variantId, productVariants.id))
    .innerJoin(marketPriceLists, eq(marketPriceLists.id, marketPriceEntries.priceListId))
    .innerJoin(markets, eq(markets.id, marketPriceLists.marketId))
    .innerJoin(currencies, eq(currencies.code, marketPriceLists.currencyCode))
    .innerJoin(marketCurrencies, and(
      eq(marketCurrencies.marketId, marketPriceLists.marketId),
      eq(marketCurrencies.currencyCode, marketPriceLists.currencyCode),
    ))
    .where(and(
      eq(products.status, "active"),
      eq(categories.isActive, true),
      eq(productVariants.isActive, true),
      eq(markets.isActive, true),
      eq(markets.id, market.id),
      eq(marketPriceLists.marketId, market.id),
      eq(marketPriceLists.currencyCode, market.currencyCode),
      eq(marketPriceLists.isDefault, true),
      eq(marketPriceLists.isActive, true),
      eq(currencies.isActive, true),
      eq(marketCurrencies.isEnabled, true),
    ));
}

async function getVariantPriceRows(
  productIds: string[],
  market: StorefrontMarketSelection | null,
) {
  if (productIds.length === 0 || !market) return [];

  return db.select({
    productId: products.id,
    variantId: productVariants.id,
    amountMinor: marketPriceEntries.amountMinor,
    compareAtMinor: marketPriceEntries.compareAtMinor,
  })
    .from(marketPriceEntries)
    .innerJoin(marketPriceLists, eq(marketPriceEntries.priceListId, marketPriceLists.id))
    .innerJoin(markets, eq(marketPriceLists.marketId, markets.id))
    .innerJoin(currencies, eq(marketPriceLists.currencyCode, currencies.code))
    .innerJoin(marketCurrencies, and(
      eq(marketCurrencies.marketId, marketPriceLists.marketId),
      eq(marketCurrencies.currencyCode, marketPriceLists.currencyCode),
    ))
    .innerJoin(productVariants, eq(marketPriceEntries.variantId, productVariants.id))
    .innerJoin(products, eq(productVariants.productId, products.id))
    .where(and(
      inArray(products.id, productIds),
      eq(products.status, "active"),
      eq(productVariants.isActive, true),
      eq(markets.isActive, true),
      eq(marketPriceLists.marketId, market.id),
      eq(marketPriceLists.currencyCode, market.currencyCode),
      eq(marketPriceLists.isDefault, true),
      eq(marketPriceLists.isActive, true),
      eq(currencies.isActive, true),
      eq(marketCurrencies.isEnabled, true),
    ))
    .orderBy(asc(marketPriceEntries.amountMinor));
}

function productMediaOrder<T extends { isPrimary: boolean; sortOrder?: number }>(items: T[]): T[] {
  return [...items].sort((left, right) => {
    if (left.isPrimary !== right.isPrimary) return left.isPrimary ? -1 : 1;
    return (left.sortOrder ?? 0) - (right.sortOrder ?? 0);
  });
}

export async function listStorefrontCategories(
  market: StorefrontMarketSelection | null,
): Promise<StorefrontCategory[]> {
  const publishedRefs = await listMarketReadyProductRefs(market);
  const categoryIds = [...new Set(publishedRefs.map((row) => row.categoryId))];
  if (categoryIds.length === 0) return [];

  return db.select({
    id: categories.id,
    name: categories.name,
    slug: categories.slug,
    description: categories.description,
  })
    .from(categories)
    .where(and(eq(categories.isActive, true), inArray(categories.id, categoryIds)))
    .orderBy(asc(categories.sortOrder), asc(categories.name));
}

export async function getStorefrontCategoryBySlug(
  slug: string,
  market: StorefrontMarketSelection | null,
): Promise<StorefrontCategory | null> {
  const categoriesInStorefront = await listStorefrontCategories(market);
  return categoriesInStorefront.find((category) => category.slug === slug) ?? null;
}

export async function listStorefrontProducts(input: {
  market: StorefrontMarketSelection | null;
  categorySlug?: string;
  searchTerm?: string;
  sort?: StorefrontSort;
  limit?: number;
}): Promise<StorefrontProductCard[]> {
  const publishedRefs = await listMarketReadyProductRefs(input.market);
  const productIds = [...new Set(publishedRefs.map((row) => row.productId))];
  if (productIds.length === 0) return [];

  const conditions = [
    inArray(products.id, productIds),
    eq(products.status, "active"),
    eq(categories.isActive, true),
  ];
  if (input.categorySlug) conditions.push(eq(categories.slug, input.categorySlug));
  const searchTerm = input.searchTerm?.trim().slice(0, 100);
  if (searchTerm) conditions.push(ilike(products.name, `%${searchTerm}%`));

  const productRows = await db.select({
    id: products.id,
    name: products.name,
    slug: products.slug,
    description: products.description,
    categoryName: categories.name,
    categorySlug: categories.slug,
    brandName: brands.name,
  })
    .from(products)
    .innerJoin(categories, eq(products.categoryId, categories.id))
    .leftJoin(brands, and(
      eq(products.brandId, brands.id),
      eq(brands.isActive, true),
    ))
    .where(and(...conditions))
    .orderBy(desc(products.createdAt), asc(products.name))
    .limit(input.limit ?? 48);

  if (productRows.length === 0) return [];

  const selectedProductIds = productRows.map((product) => product.id);
  const [variantRows, mediaRows, priceRows] = await Promise.all([
    db.select({
      id: productVariants.id,
      productId: productVariants.productId,
      sku: productVariants.sku,
      optionValues: productVariants.optionValues,
      isActive: productVariants.isActive,
    })
      .from(productVariants)
      .where(and(
        inArray(productVariants.productId, selectedProductIds),
        eq(productVariants.isActive, true),
      )),
    db.select({
      id: productMedia.id,
      productId: productMedia.productId,
      url: productMedia.url,
      altText: productMedia.altText,
      isPrimary: productMedia.isPrimary,
      sortOrder: productMedia.sortOrder,
    })
      .from(productMedia)
      .where(inArray(productMedia.productId, selectedProductIds))
      .orderBy(desc(productMedia.isPrimary), asc(productMedia.sortOrder)),
    getVariantPriceRows(selectedProductIds, input.market),
  ]);

  const variantsByProduct = new Map<string, typeof variantRows>();
  for (const variant of variantRows) {
    const group = variantsByProduct.get(variant.productId) ?? [];
    group.push(variant);
    variantsByProduct.set(variant.productId, group);
  }
  const mediaByProduct = new Map<string, typeof mediaRows>();
  for (const media of mediaRows) {
    const group = mediaByProduct.get(media.productId) ?? [];
    group.push(media);
    mediaByProduct.set(media.productId, group);
  }
  const pricesByProduct = new Map<string, Array<{ amountMinor: number; compareAtMinor: number | null }>>();
  for (const price of priceRows) {
    const group = pricesByProduct.get(price.productId) ?? [];
    group.push({ amountMinor: price.amountMinor, compareAtMinor: price.compareAtMinor });
    pricesByProduct.set(price.productId, group);
  }

  const cards = productRows.flatMap((product) => {
    const firstMedia = productMediaOrder(mediaByProduct.get(product.id) ?? [])[0];
    const priceSummary = input.market
      ? summarizeStorefrontPrices(
        pricesByProduct.get(product.id) ?? [],
        input.market.currencyCode,
        input.market.minorUnit,
      )
      : null;

    // Never publish a card without real catalogue media and a price in the
    // customer's selected market.
    if (!firstMedia || !priceSummary || !isStorefrontProductReady({
      hasProductMedia: Boolean(firstMedia),
      hasMarketPrice: Boolean(priceSummary),
    })) return [];

    return [{
      ...product,
      imageUrl: firstMedia.url,
      imageAlt: firstMedia.altText ?? product.name,
      priceLabel: priceSummary.label,
      compareAtLabel: priceSummary.compareAtLabel,
      sortPriceMinor: priceSummary.minimumAmountMinor,
    }];
  });

  const sorted = sortStorefrontProducts(cards, input.sort ?? "newest");
  return sorted.map(({ sortPriceMinor: _sortPriceMinor, ...card }) => card);
}

export async function getStorefrontProductBySlug(
  slug: string,
  market: StorefrontMarketSelection | null,
): Promise<StorefrontProductDetail | null> {
  if (!market) return null;

  const [product] = await db.select({
    id: products.id,
    name: products.name,
    slug: products.slug,
    description: products.description,
    categoryName: categories.name,
    categorySlug: categories.slug,
    brandName: brands.name,
  })
    .from(products)
    .innerJoin(categories, eq(products.categoryId, categories.id))
    .leftJoin(brands, and(
      eq(products.brandId, brands.id),
      eq(brands.isActive, true),
    ))
    .where(and(
      eq(products.slug, slug),
      eq(products.status, "active"),
      eq(categories.isActive, true),
    ))
    .limit(1);

  if (!product) return null;

  const publishedRefs = await listMarketReadyProductRefs(market);
  if (!publishedRefs.some((row) => row.productId === product.id)) return null;

  const [variantRows, mediaRows, priceRows] = await Promise.all([
    db.select({
      id: productVariants.id,
      productId: productVariants.productId,
      sku: productVariants.sku,
      optionValues: productVariants.optionValues,
    })
      .from(productVariants)
      .where(and(
        eq(productVariants.productId, product.id),
        eq(productVariants.isActive, true),
      ))
      .orderBy(asc(productVariants.sku)),
    db.select({
      id: productMedia.id,
      url: productMedia.url,
      altText: productMedia.altText,
      isPrimary: productMedia.isPrimary,
      sortOrder: productMedia.sortOrder,
    })
      .from(productMedia)
      .where(eq(productMedia.productId, product.id))
      .orderBy(desc(productMedia.isPrimary), asc(productMedia.sortOrder)),
    getVariantPriceRows([product.id], market),
  ]);

  const priceByVariant = new Map(priceRows.map((price) => [price.variantId, price]));
  const variants = variantRows.map((variant) => {
    const price = priceByVariant.get(variant.id);
    return {
      id: variant.id,
      sku: variant.sku,
      optionValues: variant.optionValues,
      priceLabel: price && market
        ? formatMinorUnits(price.amountMinor, market.currencyCode, market.minorUnit)
        : null,
      compareAtLabel: price?.compareAtMinor !== null && price?.compareAtMinor !== undefined && market
        ? formatMinorUnits(price.compareAtMinor, market.currencyCode, market.minorUnit)
        : null,
      amountMinor: price?.amountMinor ?? null,
      currencyCode: price && market ? market.currencyCode : null,
      minorUnit: price && market ? market.minorUnit : null,
    };
  });

  return {
    ...product,
    media: mediaRows.map(({ id, url, altText, isPrimary }) => ({ id, url, altText, isPrimary })),
    variants,
  };
}

/**
 * Returns the published, market-priced product data needed by the 3D
 * storefront in a small number of bulk queries. The normal product and price
 * services remain the source of truth; the room is only a presentation layer.
 */
export async function listStorefrontVitrineProducts(
  market: StorefrontMarketSelection | null,
  limit = 30,
): Promise<StorefrontVitrineProduct[]> {
  if (!market) return [];

  const publishedRefs = await listMarketReadyProductRefs(market);
  const publishedIds = [...new Set(publishedRefs.map((row) => row.productId))];
  if (publishedIds.length === 0) return [];

  const productRows = await db.select({
    id: products.id,
    name: products.name,
    slug: products.slug,
    description: products.description,
    categoryName: categories.name,
    categorySlug: categories.slug,
    brandName: brands.name,
    createdAt: products.createdAt,
  })
    .from(products)
    .innerJoin(categories, eq(products.categoryId, categories.id))
    .leftJoin(brands, and(
      eq(products.brandId, brands.id),
      eq(brands.isActive, true),
    ))
    .where(and(
      inArray(products.id, publishedIds),
      eq(products.status, "active"),
      eq(categories.isActive, true),
    ))
    .orderBy(desc(products.createdAt), asc(products.name))
    .limit(Math.max(1, Math.min(limit, 48)));

  if (productRows.length === 0) return [];

  const productIds = productRows.map((product) => product.id);
  const [variantRows, mediaRows, priceRows] = await Promise.all([
    db.select({
      id: productVariants.id,
      productId: productVariants.productId,
      sku: productVariants.sku,
      optionValues: productVariants.optionValues,
    })
      .from(productVariants)
      .where(and(
        inArray(productVariants.productId, productIds),
        eq(productVariants.isActive, true),
      ))
      .orderBy(asc(productVariants.sku)),
    db.select({
      id: productMedia.id,
      productId: productMedia.productId,
      url: productMedia.url,
      altText: productMedia.altText,
      isPrimary: productMedia.isPrimary,
      sortOrder: productMedia.sortOrder,
    })
      .from(productMedia)
      .where(inArray(productMedia.productId, productIds))
      .orderBy(desc(productMedia.isPrimary), asc(productMedia.sortOrder)),
    getVariantPriceRows(productIds, market),
  ]);

  const variantsByProduct = new Map<string, typeof variantRows>();
  for (const variant of variantRows) {
    const group = variantsByProduct.get(variant.productId) ?? [];
    group.push(variant);
    variantsByProduct.set(variant.productId, group);
  }

  const mediaByProduct = new Map<string, typeof mediaRows>();
  for (const media of mediaRows) {
    const group = mediaByProduct.get(media.productId) ?? [];
    group.push(media);
    mediaByProduct.set(media.productId, group);
  }

  const pricesByProduct = new Map<string, typeof priceRows>();
  const pricesByVariant = new Map<string, (typeof priceRows)[number]>();
  for (const price of priceRows) {
    const group = pricesByProduct.get(price.productId) ?? [];
    group.push(price);
    pricesByProduct.set(price.productId, group);
    pricesByVariant.set(price.variantId, price);
  }

  return productRows.flatMap((product) => {
    const orderedMedia = productMediaOrder(mediaByProduct.get(product.id) ?? []);
    const firstMedia = orderedMedia[0];
    const priceSummary = summarizeStorefrontPrices(
      (pricesByProduct.get(product.id) ?? []).map((price) => ({
        amountMinor: price.amountMinor,
        compareAtMinor: price.compareAtMinor,
      })),
      market.currencyCode,
      market.minorUnit,
    );

    if (!firstMedia || !priceSummary || !isStorefrontProductReady({
      hasProductMedia: Boolean(firstMedia),
      hasMarketPrice: Boolean(priceSummary),
    })) return [];

    const variants = (variantsByProduct.get(product.id) ?? []).map((variant) => {
      const price = pricesByVariant.get(variant.id);
      return {
        id: variant.id,
        sku: variant.sku,
        optionValues: variant.optionValues,
        priceLabel: price
          ? formatMinorUnits(price.amountMinor, market.currencyCode, market.minorUnit)
          : null,
        compareAtLabel: price?.compareAtMinor !== null && price?.compareAtMinor !== undefined
          ? formatMinorUnits(price.compareAtMinor, market.currencyCode, market.minorUnit)
          : null,
        amountMinor: price?.amountMinor ?? null,
        currencyCode: price ? market.currencyCode : null,
        minorUnit: price ? market.minorUnit : null,
      };
    });

    const roomCutout = getVitrineRoomCutout(product.slug);

    return [{
      id: product.id,
      name: product.name,
      slug: product.slug,
      description: product.description,
      categoryName: product.categoryName,
      categorySlug: product.categorySlug,
      brandName: product.brandName,
      // Keep the merchant's actual product photo for the catalogue, gallery,
      // cart and checkout. Only the Vitrine canvas receives its transparent cut-out.
      imageUrl: firstMedia.url,
      imageAlt: firstMedia.altText ?? product.name,
      vitrineImageUrl: roomCutout?.imageUrl ?? null,
      vitrineImageHasHanger: roomCutout?.hasHanger ?? false,
      priceLabel: priceSummary.label,
      compareAtLabel: priceSummary.compareAtLabel,
      media: orderedMedia.slice(0, 12).map(({ id, url, altText, isPrimary }) => ({
        id,
        url,
        altText,
        isPrimary,
      })),
      variants,
    }];
  });
}

