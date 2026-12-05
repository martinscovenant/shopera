import { and, asc, eq, sql } from "drizzle-orm";
import { db } from "@/shared/database/client";
import {
  countries,
  currencies,
  marketCountries,
  marketCurrencies,
  markets,
} from "@/shared/database/schema";
import {
  createMarketInputSchema,
  enableMarketCurrencyInputSchema,
} from "../validation/market-schemas";

export async function createMarket(input: unknown) {
  const values = createMarketInputSchema.parse(input);

  return db.transaction(async (transaction) => {
    // Serialize country assignments so concurrent requests cannot attach one
    // country to two active markets between the check and the insert.
    await transaction.execute(sql`select pg_advisory_xact_lock(5, hashtext(${values.countryIso2}))`);

    const [existingMarket] = await transaction
      .select({ id: markets.id })
      .from(markets)
      .where(eq(markets.code, values.code))
      .limit(1);

    if (existingMarket) {
      throw new Error(`A market with code ${values.code} already exists`);
    }

    const [existingCountry] = await transaction
      .select()
      .from(countries)
      .where(eq(countries.iso2, values.countryIso2))
      .limit(1);

    if (existingCountry && existingCountry.iso3 !== values.countryIso3) {
      throw new Error("The country ISO2 code is already registered with a different ISO3 code");
    }

    if (existingCountry) {
      const [activeAssignment] = await transaction
        .select({
          code: markets.code,
          name: markets.name,
        })
        .from(marketCountries)
        .innerJoin(markets, eq(marketCountries.marketId, markets.id))
        .where(and(
          eq(marketCountries.countryId, existingCountry.id),
          eq(markets.isActive, true),
        ))
        .limit(1);

      if (activeAssignment) {
        throw new Error(
          `Country ${values.countryIso2} is already assigned to active market ${activeAssignment.name} (${activeAssignment.code})`,
        );
      }
    }

    const [country] = existingCountry
      ? await transaction
        .update(countries)
        .set({ name: values.countryName, isActive: true })
        .where(eq(countries.id, existingCountry.id))
        .returning()
      : await transaction
        .insert(countries)
        .values({
          iso2: values.countryIso2,
          iso3: values.countryIso3,
          name: values.countryName,
          isActive: true,
        })
        .returning();

    const [existingCurrency] = await transaction
      .select()
      .from(currencies)
      .where(eq(currencies.code, values.currencyCode))
      .limit(1);

    if (existingCurrency && existingCurrency.minorUnit !== values.minorUnit) {
      throw new Error(
        `Currency ${values.currencyCode} already exists with ${existingCurrency.minorUnit} minor-unit digits`,
      );
    }

    if (existingCurrency) {
      await transaction
        .update(currencies)
        .set({ name: values.currencyName, isActive: true })
        .where(eq(currencies.code, values.currencyCode));
    } else {
      await transaction.insert(currencies).values({
        code: values.currencyCode,
        name: values.currencyName,
        minorUnit: values.minorUnit,
        isActive: true,
      });
    }

    const [market] = await transaction
      .insert(markets)
      .values({
        code: values.code,
        name: values.name,
        defaultCurrencyCode: values.currencyCode,
        isActive: true,
      })
      .returning();

    await transaction.insert(marketCountries).values({
      marketId: market.id,
      countryId: country.id,
    });
    await transaction.insert(marketCurrencies).values({
      marketId: market.id,
      currencyCode: values.currencyCode,
      isEnabled: true,
    });

    return market;
  });
}

export async function enableMarketCurrency(input: unknown) {
  const values = enableMarketCurrencyInputSchema.parse(input);

  return db.transaction(async (transaction) => {
    const [market] = await transaction
      .select({ id: markets.id, isActive: markets.isActive })
      .from(markets)
      .where(eq(markets.id, values.marketId))
      .limit(1);

    if (!market || !market.isActive) {
      throw new Error("Choose an active market before enabling a currency");
    }

    const [existingCurrency] = await transaction
      .select()
      .from(currencies)
      .where(eq(currencies.code, values.currencyCode))
      .limit(1);

    if (existingCurrency && existingCurrency.minorUnit !== values.minorUnit) {
      throw new Error(
        `Currency ${values.currencyCode} already exists with ${existingCurrency.minorUnit} minor-unit digits`,
      );
    }

    if (existingCurrency) {
      await transaction
        .update(currencies)
        .set({ name: values.currencyName, isActive: true })
        .where(eq(currencies.code, values.currencyCode));
    } else {
      await transaction.insert(currencies).values({
        code: values.currencyCode,
        name: values.currencyName,
        minorUnit: values.minorUnit,
        isActive: true,
      });
    }

    const [link] = await transaction
      .insert(marketCurrencies)
      .values({
        marketId: values.marketId,
        currencyCode: values.currencyCode,
        isEnabled: true,
      })
      .onConflictDoUpdate({
        target: [marketCurrencies.marketId, marketCurrencies.currencyCode],
        set: { isEnabled: true },
      })
      .returning();

    return link;
  });
}

export async function listMarketWorkspace() {
  const [marketRows, countryRows, currencyRows] = await Promise.all([
    db.select({
      id: markets.id,
      code: markets.code,
      name: markets.name,
      defaultCurrencyCode: markets.defaultCurrencyCode,
      isActive: markets.isActive,
      defaultCurrencyName: currencies.name,
      defaultCurrencyMinorUnit: currencies.minorUnit,
    })
      .from(markets)
      .innerJoin(currencies, eq(markets.defaultCurrencyCode, currencies.code))
      .orderBy(asc(markets.name)),
    db.select({
      marketId: marketCountries.marketId,
      iso2: countries.iso2,
      name: countries.name,
    })
      .from(marketCountries)
      .innerJoin(countries, eq(marketCountries.countryId, countries.id))
      .orderBy(asc(countries.name)),
    db.select({
      marketId: marketCurrencies.marketId,
      currencyCode: currencies.code,
      currencyName: currencies.name,
      minorUnit: currencies.minorUnit,
      isEnabled: marketCurrencies.isEnabled,
    })
      .from(marketCurrencies)
      .innerJoin(currencies, eq(marketCurrencies.currencyCode, currencies.code))
      .orderBy(asc(currencies.code)),
  ]);

  return marketRows.map((market) => ({
    ...market,
    countries: countryRows.filter((country) => country.marketId === market.id),
    currencies: currencyRows.filter((currency) => currency.marketId === market.id),
  }));
}

export async function listActiveMarkets() {
  return db.select({
    id: markets.id,
    code: markets.code,
    name: markets.name,
    defaultCurrencyCode: markets.defaultCurrencyCode,
  })
    .from(markets)
    .where(eq(markets.isActive, true))
    .orderBy(asc(markets.name));
}

export async function resolveActiveMarketForCountry(countryIso2: string) {
  const normalizedIso2 = countryIso2.trim().toUpperCase();
  if (!/^[A-Z]{2}$/.test(normalizedIso2)) {
    throw new Error("Country code must be a two-letter ISO code");
  }

  const matches = await db.select({
    id: markets.id,
    code: markets.code,
    name: markets.name,
    defaultCurrencyCode: markets.defaultCurrencyCode,
  })
    .from(countries)
    .innerJoin(marketCountries, eq(marketCountries.countryId, countries.id))
    .innerJoin(markets, eq(marketCountries.marketId, markets.id))
    .where(and(
      eq(countries.iso2, normalizedIso2),
      eq(countries.isActive, true),
      eq(markets.isActive, true),
    ))
    .limit(2);

  if (matches.length > 1) {
    throw new Error(`Country ${normalizedIso2} is assigned to more than one active market`);
  }

  return matches[0] ?? null;
}

export interface StorefrontMarketCurrencyOption {
  code: string;
  name: string;
  minorUnit: number;
}

export interface StorefrontMarketOption {
  id: string;
  code: string;
  name: string;
  defaultCurrencyCode: string;
  currencies: StorefrontMarketCurrencyOption[];
}

export interface StorefrontMarketSelection {
  id: string;
  code: string;
  name: string;
  defaultCurrencyCode: string;
  currencyCode: string;
  currencyName: string;
  minorUnit: number;
}

export async function listStorefrontMarketOptions(): Promise<StorefrontMarketOption[]> {
  const rows = await db.select({
    id: markets.id,
    code: markets.code,
    name: markets.name,
    defaultCurrencyCode: markets.defaultCurrencyCode,
    currencyCode: currencies.code,
    currencyName: currencies.name,
    minorUnit: currencies.minorUnit,
  })
    .from(markets)
    .innerJoin(marketCurrencies, eq(marketCurrencies.marketId, markets.id))
    .innerJoin(currencies, eq(currencies.code, marketCurrencies.currencyCode))
    .where(and(
      eq(markets.isActive, true),
      eq(marketCurrencies.isEnabled, true),
      eq(currencies.isActive, true),
    ))
    .orderBy(asc(markets.name), asc(currencies.code));

  const grouped = new Map<string, StorefrontMarketOption>();
  for (const row of rows) {
    const option = grouped.get(row.id) ?? {
      id: row.id,
      code: row.code,
      name: row.name,
      defaultCurrencyCode: row.defaultCurrencyCode.trim(),
      currencies: [],
    };
    option.currencies.push({
      code: row.currencyCode.trim(),
      name: row.currencyName,
      minorUnit: row.minorUnit,
    });
    grouped.set(row.id, option);
  }

  return [...grouped.values()];
}

export function selectStorefrontMarket(
  options: StorefrontMarketOption[],
  requestedMarketCode?: string | null,
  requestedCurrencyCode?: string | null,
): StorefrontMarketSelection | null {
  if (options.length === 0) return null;

  const normalizedMarketCode = requestedMarketCode?.trim().toUpperCase();
  const market = options.find((option) => option.code.toUpperCase() === normalizedMarketCode)
    ?? options.find((option) => option.code.toUpperCase() === "NG")
    ?? options[0];

  const normalizedCurrencyCode = requestedCurrencyCode?.trim().toUpperCase();
  const currency = market.currencies.find((item) => item.code.toUpperCase() === normalizedCurrencyCode)
    ?? market.currencies.find((item) => item.code === market.defaultCurrencyCode)
    ?? market.currencies[0];

  if (!currency) return null;

  return {
    id: market.id,
    code: market.code,
    name: market.name,
    defaultCurrencyCode: market.defaultCurrencyCode,
    currencyCode: currency.code,
    currencyName: currency.name,
    minorUnit: currency.minorUnit,
  };
}
