# Shopera architecture

## Business model

Shopera is an inventory-owning retailer. It purchases products from suppliers, receives and inspects stock, owns the customer relationship, collects customer payments, and manages fulfilment. Third-party couriers are delivery providers, not marketplace sellers.

## Initial operating configuration

- Markets: Nigeria and selected international destinations, activated through an allowlist.
- Inventory: one initial physical stock location.
- Fulfilment: Shopera-managed, with optional courier integrations.
- Currency: NGN is the initial operating currency in the Nigeria market; additional markets and explicitly enabled currencies are configured through the market allowlist.
- Infrastructure: free/low-cost development and staging choices until actual usage justifies upgrades.

## Architecture style

A modular monolith with Next.js App Router, TypeScript, PostgreSQL and Drizzle ORM. Business domains live under `src/modules`; shared infrastructure lives under `src/shared`.

## Module boundaries

- Identity and access
- Catalogue and product variants
- Market and pricing
- Suppliers and purchasing
- Inventory and stock ledger
- Cart and checkout
- Orders and payments
- Fulfilment, shipping and returns
- Promotions, notifications and analytics

Modules should not write directly to another module's tables. Cross-domain operations should use explicit service interfaces and database transactions.

## Financial and inventory invariants

- Store prices and money as integer minor units with an ISO currency code and the currency's configured minor-unit precision.
- A market can display only currencies explicitly enabled for that market; each enabled currency requires its own price list and explicit variant prices.
- Never silently convert a price using an assumed or stale exchange rate. FX conversion requires a separately selected provider, rate timestamp and business policy.
- Snapshot order item names, SKUs, variant details, market, currency, price-list code, compare-at amount and selling amount at purchase time.
- Store the exchange-rate snapshot used for each priced order.
- Verify payment status server-side; browser redirects are not proof of payment.
- Process payment events idempotently.
- Reserve and allocate stock atomically to prevent overselling.
- Record all stock changes in an append-only movement ledger.
- Returned products require inspection before re-entering sellable stock.

## Environments

Development, staging and production must use separate credentials and databases. No production resource creation, deployment or migration is part of Batch 1.
