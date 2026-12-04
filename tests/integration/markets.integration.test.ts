import { describe, expect, it } from "vitest";

function targetsLocalShoperaDatabase(): boolean {
  const rawUrl = process.env.DATABASE_URL;
  if (!rawUrl) return false;

  try {
    const databaseUrl = new URL(rawUrl);
    const databaseName = decodeURIComponent(databaseUrl.pathname.replace(/^\/+/, ""));
    return ["localhost", "127.0.0.1", "[::1]"].includes(databaseUrl.hostname)
      && databaseName === "shopera_dev";
  } catch {
    return false;
  }
}

const integrationRequested = process.env.SHOPERA_RUN_MARKET_INTEGRATION === "1";
const localDatabaseTarget = targetsLocalShoperaDatabase();

if (integrationRequested && !localDatabaseTarget) {
  throw new Error(
    "Blocked market integration test: DATABASE_URL must target local shopera_dev. No database writes were attempted.",
  );
}

const runMarketIntegration = integrationRequested && localDatabaseTarget;

function availableCountryCode(usedCodes: Set<string>): string {
  const letters = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
  const prefixes = "QXZABCDEFGHIJKLMNOPQRSTUVWY";
  for (const prefix of prefixes) {
    for (const suffix of letters) {
      const candidate = prefix + suffix;
      if (!usedCodes.has(candidate)) return candidate;
    }
  }
  throw new Error("No free two-letter test country code was found");
}

function availableThreeLetterCode(usedCodes: Set<string>, prefix: string): string {
  const letters = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
  for (const first of letters) {
    for (const second of letters) {
      const candidate = prefix + first + second;
      if (!usedCodes.has(candidate)) return candidate;
    }
  }
  throw new Error(`No free three-letter test code was found for prefix ${prefix}`);
}

describe.skipIf(!runMarketIntegration)("market country assignment integration", () => {
  it("allows only one active market per country, including concurrent creation", async () => {
    const [{ createMarket }, { pool }] = await Promise.all([
      import("../../src/modules/markets/services/markets"),
      import("../../src/shared/database/client"),
    ]);

    const [{ rows: countryRows }, { rows: currencyRows }] = await Promise.all([
      pool.query<{ iso2: string; iso3: string }>("SELECT iso2, iso3 FROM public.countries"),
      pool.query<{ code: string }>("SELECT code FROM public.currencies"),
    ]);

    const usedIso2 = new Set(countryRows.map((row) => row.iso2.trim()));
    const usedIso3 = new Set(countryRows.map((row) => row.iso3.trim()));
    const usedCurrencies = new Set(currencyRows.map((row) => row.code.trim()));
    const countryIso2 = availableCountryCode(usedIso2);
    const countryIso3 = availableThreeLetterCode(usedIso3, "Q");
    const currencyCode = availableThreeLetterCode(usedCurrencies, "X");
    const runId = Date.now().toString(36).toUpperCase();
    const marketCodes = [
      `E2E-${runId}-A`,
      `E2E-${runId}-B`,
      `E2E-${runId}-C`,
    ];

    const baseInput = {
      countryName: `E2E Test Country ${runId}`,
      countryIso2,
      countryIso3,
      currencyCode,
      currencyName: `E2E Test Currency ${runId}`,
      minorUnit: 2,
    };

    try {
      const concurrentResults = await Promise.allSettled([
        createMarket({ ...baseInput, name: `E2E Market A ${runId}`, code: marketCodes[0] }),
        createMarket({ ...baseInput, name: `E2E Market B ${runId}`, code: marketCodes[1] }),
      ]);

      const successes = concurrentResults.filter(
        (result): result is PromiseFulfilledResult<Awaited<ReturnType<typeof createMarket>>> =>
          result.status === "fulfilled",
      );
      const failures = concurrentResults.filter(
        (result): result is PromiseRejectedResult => result.status === "rejected",
      );

      expect(successes).toHaveLength(1);
      expect(failures).toHaveLength(1);
      expect(String(failures[0].reason)).toContain(
        `Country ${countryIso2} is already assigned to active market`,
      );

      await expect(createMarket({
        ...baseInput,
        name: `E2E Sequential Duplicate ${runId}`,
        code: marketCodes[2],
      })).rejects.toThrow(
        `Country ${countryIso2} is already assigned to active market`,
      );

      const { rows: assignments } = await pool.query<{ code: string }>(
        `SELECT m.code
         FROM public.market_countries mc
         INNER JOIN public.countries c ON c.id = mc.country_id
         INNER JOIN public.markets m ON m.id = mc.market_id
         WHERE c.iso2 = $1 AND m.is_active = true`,
        [countryIso2],
      );

      expect(assignments).toHaveLength(1);
      expect(assignments[0].code).toBe(successes[0].value.code);
    } finally {
      try {
        await pool.query(
          "DELETE FROM public.markets WHERE code = ANY($1::varchar[])",
          [marketCodes],
        );
        await pool.query(
          `DELETE FROM public.countries c
           WHERE c.iso2 = $1
             AND NOT EXISTS (
               SELECT 1 FROM public.market_countries mc WHERE mc.country_id = c.id
             )`,
          [countryIso2],
        );
        await pool.query(
          `DELETE FROM public.currencies AS cur
           WHERE cur.code = $1
             AND NOT EXISTS (
               SELECT 1 FROM public.markets market
               WHERE market.default_currency_code = cur.code
             )
             AND NOT EXISTS (
               SELECT 1 FROM public.market_currencies market_currency
               WHERE market_currency.currency_code = cur.code
             )`,
          [currencyCode],
        );
      } finally {
        await pool.end();
      }
    }
  });
});
