# Markets module

Owns the country allowlist, active market configuration and enabled market currencies.

- Countries use ISO 3166 alpha-2 and alpha-3 codes.
- A market is an explicitly activated selling region with one default currency.
- Countries are assigned to markets through `market_countries`.
- Additional currencies must be enabled for a market through `market_currencies`.
- The first configured market is Nigeria (`NG`) with NGN as its default currency.
- `resolveActiveMarketForCountry` resolves an active country allowlist entry and rejects ambiguous country-to-market assignments.
- Market and currency configuration writes are exposed through `services/markets.ts`.

Adding a country or enabling a currency does not create or convert product prices. The pricing module requires explicit market/currency price lists and variant price entries. Do not infer an FX conversion from a currency being enabled.
