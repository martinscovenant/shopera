import { z } from "zod";

const iso2 = z.string().trim().toUpperCase().regex(/^[A-Z]{2}$/);
const iso3 = z.string().trim().toUpperCase().regex(/^[A-Z]{3}$/);
const currencyCode = z.string().trim().toUpperCase().regex(/^[A-Z]{3}$/);
const marketCode = z.string().trim().toUpperCase().min(2).max(32)
  .regex(/^[A-Z0-9][A-Z0-9_-]*$/);

export const createMarketInputSchema = z.object({
  name: z.string().trim().min(2).max(100),
  code: marketCode,
  countryName: z.string().trim().min(2).max(120),
  countryIso2: iso2,
  countryIso3: iso3,
  currencyCode,
  currencyName: z.string().trim().min(2).max(80),
  minorUnit: z.number().int().min(0).max(4),
});

export const enableMarketCurrencyInputSchema = z.object({
  marketId: z.uuid(),
  currencyCode,
  currencyName: z.string().trim().min(2).max(80),
  minorUnit: z.number().int().min(0).max(4),
});

export type CreateMarketInput = z.infer<typeof createMarketInputSchema>;
export type EnableMarketCurrencyInput = z.infer<typeof enableMarketCurrencyInputSchema>;
