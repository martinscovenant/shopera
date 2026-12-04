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

**Implementation and local verification completed on draft PR #3: `feat/market-aware-pricing-20261204`. Awaiting final review and explicit merge approval.**

- Added price lists scoped to an active market and enabled currency
- Added variant price entries stored as integer minor units, with exact decimal-string/BigInt parsing and currency-aware formatting
- Added compare-at validation and transactional price updates
- Added append-only price-change history with database protection against UPDATE, DELETE and TRUNCATE
- Added active market resolution from the country allowlist
- Enforced one active market assignment per country with a transaction-scoped advisory lock, including concurrent market-creation requests
- Added market/currency configuration services and a local-only Markets & Pricing admin workspace
- Migration `0003_market-aware-pricing` seeds Nigeria as the initial active market, NGN as its default currency and the Nigeria retail price list
- No automatic foreign-exchange conversion is performed; prices must be entered explicitly for each enabled market currency
- The pricing resolver returns a product/variant/market/currency price snapshot shape for later cart and order use; it does not persist order-line snapshots

### Batch 3 verification

- Migration `0003` was applied to the local `shopera_dev` database after explicit approval. The migration history, Nigeria/NGN seed, price-list tables and price-history protection triggers were checked.
- Local `npm run check`: ESLint passed, Next.js route type generation and TypeScript passed, and all 34 unit tests passed.
- Local production build passed.
- Default Playwright run: 4 read-only smoke tests passed; 2 opt-in mutating tests were skipped by design.
- Dedicated local-only Nigeria NGN pricing workflow: 1/1 passed, covering product/variant setup, initial price creation, price update and both price-history records.
- GitHub Actions CI passed on commit `8235a63060860df422ddc4ef4b3e9d630de672f3` (run #34).

### Final market-assignment safeguard

- Market creation now takes a transaction-scoped advisory lock keyed by the country ISO2 code.
- Within that serialized transaction it rejects a country already assigned to any active market before creating or reactivating the country.
- This prevents concurrent market-creation requests from assigning the same country to two active markets.
- An opt-in local integration test covers concurrent competing requests, a subsequent sequential duplicate request, and the persisted single active assignment. It cleans up its own QA market, country and currency records.

## Deferred to later batches

- Public product listing and product detail pages backed by market-specific prices
- Customer authentication and staff role-based authorization
- Shopping cart, checkout, payment and order management with persistent order-line price snapshots
- Automatic FX rates/conversion (only if a defined provider and business policy are selected)
- Suppliers, purchase orders and receiving workflows
- Inventory batches, expiry tracking and FEFO allocation
- Courier integrations, fulfilment and returns administration
- Hosting, production infrastructure and launch preparation

No staging migration, production resource creation or deployment is part of Batch 3. PR #3 remains a draft and has not been merged.
