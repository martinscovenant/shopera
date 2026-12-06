import { and, desc, eq } from "drizzle-orm";
import { db } from "@/shared/database/client";
import {
  brands,
  categories,
  currencies,
  marketCurrencies,
  marketPriceEntries,
  marketPriceLists,
  markets,
  productMedia,
  productVariants,
  products,
} from "@/shared/database/schema";
import {
  brandInputSchema,
  categoryInputSchema,
  productInputSchema,
  productMediaInputSchema,
  productVariantInputSchema,
} from "../validation/catalogue-schemas";
import { getProductPublicationBlockers } from "../utils/product-publication";

export async function createCategory(input: unknown) {
  const values = categoryInputSchema.parse(input);

  if (values.parentId) {
    const [parent] = await db
      .select({ id: categories.id, isActive: categories.isActive })
      .from(categories)
      .where(eq(categories.id, values.parentId))
      .limit(1);

    if (!parent || !parent.isActive) {
      throw new Error("Choose an existing active parent category");
    }
  }

  const [category] = await db.insert(categories).values(values).returning();
  return category;
}

export async function createBrand(input: unknown) {
  const values = brandInputSchema.parse(input);
  const [brand] = await db.insert(brands).values(values).returning();
  return brand;
}

export async function createProduct(input: unknown) {
  const values = productInputSchema.parse(input);

  return db.transaction(async (transaction) => {
    const [category] = await transaction
      .select({ id: categories.id, isActive: categories.isActive })
      .from(categories)
      .where(eq(categories.id, values.categoryId))
      .limit(1);

    if (!category || !category.isActive) {
      throw new Error("Products must belong to an existing active category");
    }

    if (values.brandId) {
      const [brand] = await transaction
        .select({ id: brands.id, isActive: brands.isActive })
        .from(brands)
        .where(eq(brands.id, values.brandId))
        .limit(1);

      if (!brand || !brand.isActive) {
        throw new Error("Choose an existing active brand");
      }
    }

    const [product] = await transaction
      .insert(products)
      .values({ ...values, brandId: values.brandId ?? null })
      .returning();

    return product;
  });
}

export async function createProductVariant(input: unknown) {
  const values = productVariantInputSchema.parse(input);
  const [product] = await db
    .select({ id: products.id, status: products.status })
    .from(products)
    .where(eq(products.id, values.productId))
    .limit(1);

  if (!product || product.status === "archived") {
    throw new Error("Variants can only be added to an existing non-archived product");
  }

  const [variant] = await db
    .insert(productVariants)
    .values({
      ...values,
      sku: values.sku ?? null,
      barcode: values.barcode ?? null,
    })
    .returning();

  return variant;
}

export async function addProductMedia(input: unknown) {
  const values = productMediaInputSchema.parse(input);

  return db.transaction(async (transaction) => {
    const [product] = await transaction
      .select({ id: products.id, status: products.status })
      .from(products)
      .where(eq(products.id, values.productId))
      .limit(1);

    if (!product || product.status === "archived") {
      throw new Error("Media can only be added to an existing non-archived product");
    }

    if (values.isPrimary) {
      await transaction
        .update(productMedia)
        .set({ isPrimary: false })
        .where(eq(productMedia.productId, values.productId));
    }

    const [media] = await transaction
      .insert(productMedia)
      .values(values)
      .returning();

    return media;
  });
}

export async function activateProduct(productId: string) {
  return db.transaction(async (transaction) => {
    const [product] = await transaction
      .select({
        id: products.id,
        status: products.status,
        categoryId: products.categoryId,
      })
      .from(products)
      .where(eq(products.id, productId))
      .for("update")
      .limit(1);

    if (!product) throw new Error("Product not found");
    if (product.status === "archived") {
      throw new Error("Archived products cannot be published");
    }
    if (product.status === "active") return product;

    const [category] = await transaction
      .select({ isActive: categories.isActive })
      .from(categories)
      .where(eq(categories.id, product.categoryId))
      .limit(1);

    const [media] = await transaction
      .select({ id: productMedia.id })
      .from(productMedia)
      .where(eq(productMedia.productId, productId))
      .limit(1);

    const activeVariants = await transaction
      .select({ id: productVariants.id })
      .from(productVariants)
      .where(and(
        eq(productVariants.productId, productId),
        eq(productVariants.isActive, true),
      ));

    const pricedActiveVariants = activeVariants.length === 0
      ? []
      : await transaction
        .selectDistinct({ id: productVariants.id })
        .from(productVariants)
        .innerJoin(marketPriceEntries, eq(marketPriceEntries.variantId, productVariants.id))
        .innerJoin(marketPriceLists, eq(marketPriceLists.id, marketPriceEntries.priceListId))
        .innerJoin(markets, eq(markets.id, marketPriceLists.marketId))
        .innerJoin(currencies, eq(currencies.code, marketPriceLists.currencyCode))
        .innerJoin(marketCurrencies, and(
          eq(marketCurrencies.marketId, marketPriceLists.marketId),
          eq(marketCurrencies.currencyCode, marketPriceLists.currencyCode),
        ))
        .where(and(
          eq(productVariants.productId, productId),
          eq(productVariants.isActive, true),
          eq(marketPriceLists.isDefault, true),
          eq(marketPriceLists.isActive, true),
          eq(markets.code, "NG"),
          eq(markets.isActive, true),
          eq(marketPriceLists.currencyCode, "NGN"),
          eq(currencies.isActive, true),
          eq(marketCurrencies.isEnabled, true),
        ));

    const pricedVariantIds = new Set(pricedActiveVariants.map((variant) => variant.id));
    const hasPricesForAllActiveVariants = activeVariants.length > 0
      && activeVariants.every((variant) => pricedVariantIds.has(variant.id));

    const blockers = getProductPublicationBlockers({
      categoryIsActive: category?.isActive ?? false,
      hasProductImage: Boolean(media),
      hasActiveVariant: activeVariants.length > 0,
      hasPricesForAllActiveVariants,
    });

    if (blockers.length > 0) {
      throw new Error(`Product is not ready to publish: ${blockers.join("; ")}.`);
    }

    const [activated] = await transaction
      .update(products)
      .set({ status: "active", updatedAt: new Date() })
      .where(eq(products.id, productId))
      .returning();

    return activated;
  });
}

export async function archiveProduct(productId: string) {
  const id = productId;
  const [product] = await db
    .update(products)
    .set({ status: "archived", updatedAt: new Date() })
    .where(and(eq(products.id, id), eq(products.status, "active")))
    .returning();

  if (product) return product;

  const [existing] = await db
    .select({ id: products.id, status: products.status })
    .from(products)
    .where(eq(products.id, id))
    .limit(1);

  if (!existing) throw new Error("Product not found");
  if (existing.status === "archived") return existing;

  const [archived] = await db
    .update(products)
    .set({ status: "archived", updatedAt: new Date() })
    .where(eq(products.id, id))
    .returning();

  return archived;
}

export async function listCatalogueProducts() {
  const [productRows, variantRows, mediaRows] = await Promise.all([
    db
      .select({
        id: products.id,
        name: products.name,
        slug: products.slug,
        status: products.status,
        categoryName: categories.name,
        brandName: brands.name,
        createdAt: products.createdAt,
      })
      .from(products)
      .innerJoin(categories, eq(products.categoryId, categories.id))
      .leftJoin(brands, eq(products.brandId, brands.id))
      .orderBy(desc(products.createdAt)),
    db
      .select({
        id: productVariants.id,
        productId: productVariants.productId,
        sku: productVariants.sku,
        barcode: productVariants.barcode,
        optionValues: productVariants.optionValues,
        isActive: productVariants.isActive,
      })
      .from(productVariants),
    db
      .select({
        id: productMedia.id,
        productId: productMedia.productId,
        url: productMedia.url,
        altText: productMedia.altText,
        isPrimary: productMedia.isPrimary,
      })
      .from(productMedia),
  ]);

  return productRows.map((product) => ({
    ...product,
    variants: variantRows.filter((variant) => variant.productId === product.id),
    media: mediaRows.filter((media) => media.productId === product.id),
  }));
}

export async function listActiveCategories() {
  return db
    .select()
    .from(categories)
    .where(eq(categories.isActive, true))
    .orderBy(categories.sortOrder, categories.name);
}

export async function listActiveBrands() {
  return db
    .select()
    .from(brands)
    .where(eq(brands.isActive, true))
    .orderBy(brands.name);
}

export async function setProductVariantActive(variantId: string, isActive: boolean) {
  const [variant] = await db
    .update(productVariants)
    .set({ isActive, updatedAt: new Date() })
    .where(eq(productVariants.id, variantId))
    .returning();

  if (!variant) throw new Error("Product variant not found");
  return variant;
}
