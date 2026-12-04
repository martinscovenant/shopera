# Shopera project status

## Batch 1 — Project foundation

**Completed and merged into `main`.**

- Next.js App Router, TypeScript and responsive editorial storefront foundation
- Approved ivory, taupe and espresso design direction
- Modular monolith boundaries and environment validation
- PostgreSQL + Drizzle configuration
- Country, currency and market schema
- Local-only migration/studio guard
- npm lockfile, zero-vulnerability audit at last verification
- ESLint, TypeScript, Vitest, Playwright and production build verified locally
- GitHub Actions CI passed for the foundation PR and main branch merge

The initial market migration was applied and verified on the dedicated local `shopera_dev` database. No staging or production database has been changed.

## Batch 2 — Catalogue and stockkeeping

**In progress on `feat/catalogue-stockkeeping-foundation`.**

Implemented on the feature branch:

- Categories, category hierarchy, brands, products, variants and product media schema
- Draft, active and archived product lifecycle
- Optional unique SKU and barcode fields
- Flexible variant options for size, colour, material and other product-specific attributes
- One-primary-image-per-product database constraint
- Stock locations with at most one default location
- Per-variant/per-location inventory balances with non-negative and reservation checks
- Append-only stock movement ledger with movement direction checks and idempotency key
- Catalogue validation and catalogue service functions
- Transactional stock movement service and inventory overview/location services
- Unit tests for catalogue validation and inventory balance invariants

## Remaining in Batch 2

- Generate and review the catalogue/inventory SQL migration locally
- Apply that migration only to local `shopera_dev` after review and explicit approval
- Build the local admin catalogue and stockkeeping workflows
- Verify product creation, variants, media, stock receipt, adjustment, reservation, write-off and low-stock views
- Run full local and GitHub CI checks before merge

## Deferred to later batches

- Customer authentication and production admin authorization
- Market-aware prices and currency conversion
- Shopping cart, checkout, payments and order management
- Purchasing workflows and supplier management
- Courier integrations, fulfilment and returns administration
- Hosting and production infrastructure

No deployment, staging migration or production resource creation is part of Batch 2 without separate approval.
