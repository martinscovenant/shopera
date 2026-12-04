import { and, asc, desc, eq } from "drizzle-orm";
import { sql } from "drizzle-orm";
import { db } from "@/shared/database/client";
import {
  currencies,
  marketCurrencies,
  marketPriceEntries,
  marketPriceLists,
  markets,
  priceChangeHistory,
  productVariants,
  products,
} from "@/shared/database/schema";
import {
  createMarketPriceListInputSchema,
  setVariantPriceInputSchema,
} from "../validation/pricing-schemas";
import { formatMinorUnits } from "../utils/money";

export async function createMarketPriceList(input: unknown) {
  const values = createMarketPriceListInputSchema.parse(input);

  return db.transaction(async (transaction) => {
    await transaction.execute(sql`select pg_advisory_xact_lock(4, hashtext(${`${values.marketId}:${values.currencyCode}`}))`);

    const [market] = await transaction
      .select({ id: markets.id, isActive: markets.isActive })
      .from(markets)
      .where(eq(markets.id, values.marketId))
      .limit(1);

    if (!market || !market.isActive) {
      throw new Error("Choose an active market for the price list");
    }

    const [enabledCurrency] = await transaction
      .select({
        code: currencies.code,
        isActive: currencies.isActive,
      })
      .from(marketCurrencies)
      .innerJoin(currencies, eq(marketCurrencies.currencyCode, currencies.code))
      .where(and(
        eq(marketCurrencies.marketId, values.marketId),
        eq(marketCurrencies.currencyCode, values.currencyCode),
        eq(marketCurrencies.isEnabled, true),
      ))
      .limit(1);

    if (!enabledCurrency || !enabledCurrency.isActive) {
      throw new Error("Enable this currency for the market before creating a price list");
    }

    const [existingDefault] = await transaction
      .select({ id: marketPriceLists.id })
      .from(marketPriceLists)
      .where(and(
        eq(marketPriceLists.marketId, values.marketId),
        eq(marketPriceLists.currencyCode, values.currencyCode),
        eq(marketPriceLists.isDefault, true),
      ))
      .limit(1);

    const makeDefault = values.isDefault || !existingDefault;
    if (makeDefault && existingDefault) {
      await transaction
        .update(marketPriceLists)
        .set({ isDefault: false, updatedAt: new Date() })
        .where(eq(marketPriceLists.id, existingDefault.id));
    }

    const [priceList] = await transaction
      .insert(marketPriceLists)
      .values({
        marketId: values.marketId,
        currencyCode: values.currencyCode,
        code: values.code,
        name: values.name,
        isDefault: makeDefault,
        isActive: true,
      })
      .returning();

    return priceList;
  });
}

export async function setVariantPrice(input: unknown) {
  const values = setVariantPriceInputSchema.parse(input);

  return db.transaction(async (transaction) => {
    const [priceList] = await transaction
      .select({
        id: marketPriceLists.id,
        marketId: marketPriceLists.marketId,
        currencyCode: marketPriceLists.currencyCode,
        isActive: marketPriceLists.isActive,
        marketIsActive: markets.isActive,
        currencyMinorUnit: currencies.minorUnit,
        currencyIsActive: currencies.isActive,
        currencyIsEnabled: marketCurrencies.isEnabled,
      })
      .from(marketPriceLists)
      .innerJoin(markets, eq(marketPriceLists.marketId, markets.id))
      .innerJoin(currencies, eq(marketPriceLists.currencyCode, currencies.code))
      .innerJoin(marketCurrencies, and(
        eq(marketCurrencies.marketId, marketPriceLists.marketId),
        eq(marketCurrencies.currencyCode, marketPriceLists.currencyCode),
      ))
      .where(eq(marketPriceLists.id, values.priceListId))
      .limit(1);

    if (!priceList || !priceList.isActive || !priceList.marketIsActive ||
        !priceList.currencyIsActive || !priceList.currencyIsEnabled) {
      throw new Error("The selected price list is not active for its market and currency");
    }

    const [variant] = await transaction
      .select({ id: productVariants.id })
      .from(productVariants)
      .innerJoin(products, eq(productVariants.productId, products.id))
      .where(and(
        eq(productVariants.id, values.variantId),
        eq(productVariants.isActive, true),
        eq(products.status, "active"),
      ))
      .limit(1);

    if (!variant) {
      throw new Error("Choose an active variant belonging to an active product");
    }

    const [existing] = await transaction
      .select()
      .from(marketPriceEntries)
      .where(and(
        eq(marketPriceEntries.priceListId, values.priceListId),
        eq(marketPriceEntries.variantId, values.variantId),
      ))
      .for("update")
      .limit(1);

    if (existing) {
      const compareAtMinor = values.compareAtMinor ?? null;
      if (existing.amountMinor === values.amountMinor &&
          existing.compareAtMinor === compareAtMinor) {
        return existing;
      }

      const [updated] = await transaction
        .update(marketPriceEntries)
        .set({
          amountMinor: values.amountMinor,
          compareAtMinor,
          updatedAt: new Date(),
        })
        .where(eq(marketPriceEntries.id, existing.id))
        .returning();

      await transaction.insert(priceChangeHistory).values({
        priceEntryId: existing.id,
        priceListId: values.priceListId,
        variantId: values.variantId,
        currencyCode: priceList.currencyCode,
        previousAmountMinor: existing.amountMinor,
        newAmountMinor: values.amountMinor,
        previousCompareAtMinor: existing.compareAtMinor,
        newCompareAtMinor: compareAtMinor,
      });

      return updated;
    }

    const [created] = await transaction
      .insert(marketPriceEntries)
      .values({
        priceListId: values.priceListId,
        variantId: values.variantId,
        amountMinor: values.amountMinor,
        compareAtMinor: values.compareAtMinor ?? null,
      })
      .onConflictDoNothing()
      .returning();

    if (created) {
      await transaction.insert(priceChangeHistory).values({
        priceEntryId: created.id,
        priceListId: values.priceListId,
        variantId: values.variantId,
        currencyCode: priceList.currencyCode,
        previousAmountMinor: null,
        newAmountMinor: values.amountMinor,
        previousCompareAtMinor: null,
        newCompareAtMinor: values.compareAtMinor ?? null,
      });
      return created;
    }

    // Another request inserted the same list/variant pair after our first read.
    const [concurrent] = await transaction
      .select()
      .from(marketPriceEntries)
      .where(and(
        eq(marketPriceEntries.priceListId, values.priceListId),
        eq(marketPriceEntries.variantId, values.variantId),
      ))
      .for("update")
      .limit(1);

    if (!concurrent) {
      throw new Error("The price entry could not be created");
    }

    const compareAtMinor = values.compareAtMinor ?? null;
    if (concurrent.amountMinor === values.amountMinor &&
        concurrent.compareAtMinor === compareAtMinor) {
      return concurrent;
    }

    const [updated] = await transaction
      .update(marketPriceEntries)
      .set({
        amountMinor: values.amountMinor,
        compareAtMinor,
        updatedAt: new Date(),
      })
      .where(eq(marketPriceEntries.id, concurrent.id))
      .returning();

    await transaction.insert(priceChangeHistory).values({
      priceEntryId: concurrent.id,
      priceListId: values.priceListId,
      variantId: values.variantId,
      currencyCode: priceList.currencyCode,
      previousAmountMinor: concurrent.amountMinor,
      newAmountMinor: values.amountMinor,
      previousCompareAtMinor: concurrent.compareAtMinor,
      newCompareAtMinor: compareAtMinor,
    });

    return updated;
  });
}

export async function getPriceListCurrencyDetails(priceListId: string) {
  const [result] = await db.select({
    currencyCode: currencies.code,
    minorUnit: currencies.minorUnit,
    isActive: marketPriceLists.isActive,
  })
    .from(marketPriceLists)
    .innerJoin(currencies, eq(marketPriceLists.currencyCode, currencies.code))
    .where(eq(marketPriceLists.id, priceListId))
    .limit(1);

  if (!result || !result.isActive) {
    throw new Error("Choose an active price list");
  }

  return { currencyCode: result.currencyCode, minorUnit: result.minorUnit };
}

export async function listMarketPriceLists() {
  return db.select({
    id: marketPriceLists.id,
    marketId: marketPriceLists.marketId,
    marketCode: markets.code,
    marketName: markets.name,
    currencyCode: currencies.code,
    currencyName: currencies.name,
    minorUnit: currencies.minorUnit,
    code: marketPriceLists.code,
    name: marketPriceLists.name,
    isDefault: marketPriceLists.isDefault,
    isActive: marketPriceLists.isActive,
  })
    .from(marketPriceLists)
    .innerJoin(markets, eq(marketPriceLists.marketId, markets.id))
    .innerJoin(currencies, eq(marketPriceLists.currencyCode, currencies.code))
    .orderBy(asc(markets.name), asc(currencies.code), asc(marketPriceLists.name));
}

export async function listEnabledMarketCurrencies() {
  return db.select({
    marketId: marketCurrencies.marketId,
    marketCode: markets.code,
    marketName: markets.name,
    currencyCode: currencies.code,
    currencyName: currencies.name,
    minorUnit: currencies.minorUnit,
  })
    .from(marketCurrencies)
    .innerJoin(markets, eq(marketCurrencies.marketId, markets.id))
    .innerJoin(currencies, eq(marketCurrencies.currencyCode, currencies.code))
    .where(and(
      eq(marketCurrencies.isEnabled, true),
      eq(markets.isActive, true),
      eq(currencies.isActive, true),
    ))
    .orderBy(asc(markets.name), asc(currencies.code));
}

export async function listActiveVariantsForPricing() {
  return db.select({
    id: productVariants.id,
    productName: products.name,
    sku: productVariants.sku,
    optionValues: productVariants.optionValues,
  })
    .from(productVariants)
    .innerJoin(products, eq(productVariants.productId, products.id))
    .where(and(
      eq(productVariants.isActive, true),
      eq(products.status, "active"),
    ))
    .orderBy(asc(products.name), asc(productVariants.sku));
}

export async function listPriceEntries() {
  return db.select({
    id: marketPriceEntries.id,
    priceListId: marketPriceLists.id,
    priceListName: marketPriceLists.name,
    priceListCode: marketPriceLists.code,
    marketCode: markets.code,
    marketName: markets.name,
    currencyCode: currencies.code,
    minorUnit: currencies.minorUnit,
    variantId: productVariants.id,
    productName: products.name,
    sku: productVariants.sku,
    optionValues: productVariants.optionValues,
    amountMinor: marketPriceEntries.amountMinor,
    compareAtMinor: marketPriceEntries.compareAtMinor,
    updatedAt: marketPriceEntries.updatedAt,
  })
    .from(marketPriceEntries)
    .innerJoin(marketPriceLists, eq(marketPriceEntries.priceListId, marketPriceLists.id))
    .innerJoin(markets, eq(marketPriceLists.marketId, markets.id))
    .innerJoin(currencies, eq(marketPriceLists.currencyCode, currencies.code))
    .innerJoin(productVariants, eq(marketPriceEntries.variantId, productVariants.id))
    .innerJoin(products, eq(productVariants.productId, products.id))
    .orderBy(desc(marketPriceEntries.updatedAt));
}

export async function listRecentPriceChanges() {
  return db.select({
    id: priceChangeHistory.id,
    changedAt: priceChangeHistory.changedAt,
    marketCode: markets.code,
    marketName: markets.name,
    priceListName: marketPriceLists.name,
    currencyCode: currencies.code,
    minorUnit: currencies.minorUnit,
    productName: products.name,
    sku: productVariants.sku,
    previousAmountMinor: priceChangeHistory.previousAmountMinor,
    newAmountMinor: priceChangeHistory.newAmountMinor,
  })
    .from(priceChangeHistory)
    .innerJoin(marketPriceLists, eq(priceChangeHistory.priceListId, marketPriceLists.id))
    .innerJoin(markets, eq(marketPriceLists.marketId, markets.id))
    .innerJoin(currencies, eq(priceChangeHistory.currencyCode, currencies.code))
    .innerJoin(productVariants, eq(priceChangeHistory.variantId, productVariants.id))
    .innerJoin(products, eq(productVariants.productId, products.id))
    .orderBy(desc(priceChangeHistory.changedAt))
    .limit(50);
}

export async function resolveVariantPrice(input: {
  variantId: string;
  marketCode: string;
  currencyCode?: string;
}) {
  const normalizedMarketCode = input.marketCode.trim().toUpperCase();
  const [market] = await db.select({
    id: markets.id,
    code: markets.code,
    name: markets.name,
    defaultCurrencyCode: markets.defaultCurrencyCode,
  })
    .from(markets)
    .where(and(
      eq(markets.code, normalizedMarketCode),
      eq(markets.isActive, true),
    ))
    .limit(1);

  if (!market) throw new Error("The requested market is not active");

  const currencyCode = (input.currencyCode ?? market.defaultCurrencyCode).trim().toUpperCase();
  const [enabledCurrency] = await db.select({
    code: currencies.code,
    name: currencies.name,
    minorUnit: currencies.minorUnit,
  })
    .from(marketCurrencies)
    .innerJoin(currencies, eq(marketCurrencies.currencyCode, currencies.code))
    .where(and(
      eq(marketCurrencies.marketId, market.id),
      eq(marketCurrencies.currencyCode, currencyCode),
      eq(marketCurrencies.isEnabled, true),
      eq(currencies.isActive, true),
    ))
    .limit(1);

  if (!enabledCurrency) {
    throw new Error(`Currency ${currencyCode} is not enabled for market ${market.code}`);
  }

  const [price] = await db.select({
    entryId: marketPriceEntries.id,
    priceListId: marketPriceLists.id,
    priceListCode: marketPriceLists.code,
    variantId: productVariants.id,
    productId: products.id,
    productName: products.name,
    sku: productVariants.sku,
    optionValues: productVariants.optionValues,
    amountMinor: marketPriceEntries.amountMinor,
    compareAtMinor: marketPriceEntries.compareAtMinor,
    updatedAt: marketPriceEntries.updatedAt,
  })
    .from(marketPriceEntries)
    .innerJoin(marketPriceLists, eq(marketPriceEntries.priceListId, marketPriceLists.id))
    .innerJoin(productVariants, eq(marketPriceEntries.variantId, productVariants.id))
    .innerJoin(products, eq(productVariants.productId, products.id))
    .where(and(
      eq(marketPriceLists.marketId, market.id),
      eq(marketPriceLists.currencyCode, currencyCode),
      eq(marketPriceLists.isDefault, true),
      eq(marketPriceLists.isActive, true),
      eq(productVariants.id, input.variantId),
      eq(productVariants.isActive, true),
      eq(products.status, "active"),
    ))
    .limit(1);

  if (!price) return null;

  const formattedAmount = formatMinorUnits(
    price.amountMinor, enabledCurrency.code, enabledCurrency.minorUnit,
  );
  const formattedCompareAt = price.compareAtMinor === null
    ? null
    : formatMinorUnits(price.compareAtMinor, enabledCurrency.code, enabledCurrency.minorUnit);

  return {
    ...price,
    marketCode: market.code,
    marketName: market.name,
    currencyCode: enabledCurrency.code,
    currencyName: enabledCurrency.name,
    minorUnit: enabledCurrency.minorUnit,
    formattedAmount,
    formattedCompareAt,
    snapshot: {
      productName: price.productName,
      sku: price.sku,
      optionValues: price.optionValues,
      marketCode: market.code,
      currencyCode: enabledCurrency.code,
      amountMinor: price.amountMinor,
      compareAtMinor: price.compareAtMinor,
      priceListCode: price.priceListCode,
    },
  };
}
