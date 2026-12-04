# Pricing module

Owns market-specific price lists, variant prices, price resolution and the immutable price-change ledger.

- Each price list belongs to exactly one market and one currency.
- At most one active-default list can be selected per market/currency pair.
- Variant prices are integer minor units; the configured currency record supplies the precision.
- Compare-at prices, when present, must be greater than the selling price.
- Decimal input is parsed with string/BigInt arithmetic. Do not parse money through floating-point multiplication.
- Price updates write an append-only history record in the same transaction.
- The database rejects UPDATE, DELETE and TRUNCATE against `price_change_history`.
- `resolveVariantPrice` returns a price only when the market, currency, default price list, product and variant are active.
- Each enabled market currency requires its own explicit price list and variant prices. No automatic FX conversion is performed.
- The resolver returns a price snapshot shape containing product/variant identity, market, price-list code, currency and integer amounts for later cart/order snapshots.

Order-line price snapshots will be persisted by the later cart/checkout/order batch. Do not treat the current resolver return object as an order record.
