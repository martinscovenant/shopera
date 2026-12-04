# Shopera project status

## Batch 1 — Project foundation

**Completed and merged into `main`.**

- Next.js App Router, TypeScript and responsive editorial storefront foundation
- Approved ivory, taupe and espresso design direction
- Modular monolith boundaries and environment validation
- PostgreSQL + Drizzle configuration
- Country, currency and market schema
- Local-only database migration/studio guard
- ESLint, TypeScript, Vitest, Playwright and production build verified

The initial market migration was applied and verified on the dedicated local `shopera_dev` database. No staging or production database has been changed.

## Batch 2 — Catalogue and stockkeeping

**Completed and merged into `main` via PR #2.**

- Hierarchical categories, brands, products, variants and product media
- Draft, active and archived product lifecycle
- Optional unique SKU/barcode fields and flexible variant option values
- Stock locations and per-variant/per-location inventory levels
- Transactional movements, row locking, idempotency and reservation accounting
- Database constraints for inventory balances and movement directions
- Append-only stock movement ledger enforced by database triggers
- Local-only catalogue and stockkeeping admin previews, bound to `127.0.0.1`

Local `shopera_dev` migrations `0000`–`0002` were applied and verified with no staging or production database changes.

Verification:
- Unit tests: 23/23 passed
- Read-only Playwright smoke tests: 3/3 passed
- Mutating catalogue-to-stockkeeping workflow: 1/1 passed
- GitHub Actions on the merged main commit: passed
- Production build passed; npm audit reported 0 vulnerabilities

## Batch 3 — Market-aware pricing

**In progress on draft PR: `feat/market-aware-pricing-20261204`.**

- Added price lists scoped to an active market and an enabled currency
- Added variant price entries stored as integer minor units
- Added compare-at price validation
- Added append-only price change history with database UPDATE/DELETE/TRUNCATE protection
- Added exact decimal-string to minor-unit conversion and locale-aware currency formatting
- Added active market resolution from the country allowlist
- Added market/currency configuration services and a local Markets & Pricing admin workspace
- Migration `0003_market-aware-pricing` seeds Nigeria as the initial active market with NGN and a default Nigeria retail price list
- No automatic foreign-exchange conversion is performed; prices must be explicitly entered for each enabled market currency
- The pricing resolver returns a product/variant/market/currency price snapshot shape for later cart and order use
- Latest GitHub Actions validation passed: ESLint, TypeScript, 34 unit tests and production build

### Batch 3 verification still required

- GitHub Actions lint, typecheck, unit tests and production build
- Review generated SQL, Drizzle snapshot and migration journal
- Local application of migration `0003` to `shopera_dev` only, after a separate explicit approval
- Local admin verification of Nigeria/NGN seed, market creation, currency enablement, price list creation, price writes, history and market price resolution

## Deferred to later batches

- Public product listing and product detail pages backed by market-specific prices
- Customer authentication and staff role-based authorization
- Shopping cart, checkout, payment and order management with persistent order-line price snapshots
- Automatic FX rates/conversion (only if a defined provider and business policy are selected)
- Suppliers, purchase orders and receiving workflows
- Inventory batches, expiry tracking and FEFO allocation
- Courier integrations, fulfilment and returns administration
- Hosting, production infrastructure and launch preparation

No staging migration, production resource creation or deployment is part of the current work.
