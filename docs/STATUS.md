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

**Completed and squash-merged into `main` via PR #3 on 2026-12-04.**

Merge commit: `9752c35741f5e3e411251d2c81ae4e00b052153c`.

- Added price lists scoped to an active market and enabled currency
- Added variant price entries stored as integer minor units, with exact decimal-string/BigInt parsing and currency-aware formatting
- Added compare-at validation and transactional price updates
- Added append-only price-change history with database protection against UPDATE, DELETE and TRUNCATE
- Added active market resolution from the country allowlist
- Enforced one active market assignment per country with a transaction-scoped advisory lock, including concurrent market-creation requests
- Added market/currency configuration services and a local-only Markets & Pricing admin workspace
- Migration `0003-market-aware-pricing` seeds Nigeria as the initial active market, NGN as its default currency and the Nigeria retail price list
- No automatic foreign-exchange conversion is performed; prices must be entered explicitly for each enabled market currency
- The pricing resolver returns a product/variant/market/currency price snapshot shape for later cart and order use; it does not persist order-line snapshots

### Batch 3 verification

- Migration `0003` was applied to the local `shopera_dev` database after explicit approval. The migration history, Nigeria/NGN seed, price-list tables and price-history protection triggers were checked. No staging or production database was changed.
- Local `npm run check`: ESLint, Next.js route type generation, TypeScript and all 34 unit tests passed.
- Local production build passed.
- Default Playwright run: 4 read-only smoke tests passed; 2 opt-in mutating tests were skipped by design.
- Dedicated local-only Nigeria NGN pricing workflow: 1/1 passed, covering product/variant setup, initial price creation, price update and both price-history records.
- Dedicated market assignment integration test passed against local `shopera_dev` (1/1), covering concurrent competing requests, a later sequential duplicate request, and the single persisted active assignment. Test data was cleaned up.
- GitHub Actions CI passed on PR head commit `fb80d06b1c8fb08fa66de90c5f33a6fd34ac561c` (run #40) and on merge commit `9752c35741f5e3e411251d2c81ae4e00b052153c` (post-merge run #41).
- The default test suite reports 34 passed and skips the opt-in market integration test unless explicitly enabled.
- Vite prints a non-blocking config-loader compatibility warning; it did not fail lint, tests or the production build.

## Batch 4 — Customer-facing catalogue

**Next planned batch; implementation has not started.**

- Public product listing and category browsing for active products only
- Product detail pages with product media, descriptions and variant options
- Market-aware prices resolved from the selected active market and enabled currency
- Clear handling when a product variant has no price in the selected market; never show a placeholder or automatically converted price
- Responsive storefront experience consistent with the approved ivory, taupe and espresso design direction

## Deferred to later batches

- Customer authentication and staff role-based authorization
- Shopping cart, checkout, payment and order management with persistent order-line price snapshots
- Automatic FX rates/conversion (only if a defined provider and business policy are selected)
- Suppliers, purchase orders and receiving workflows
- Inventory batches, expiry tracking and FEFO allocation
- Courier integrations, fulfilment and returns administration
- Hosting, production infrastructure and launch preparation

No staging migration, production resource creation or deployment was performed as part of Batch 3. Batch 3 is merged into `main`; Batch 4 is the next planned development batch.
