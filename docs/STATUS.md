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

**Implemented on draft PR #2: `feat/catalogue-stockkeeping-foundation`.**

- Hierarchical categories, brands, products, variants and product media
- Draft, active and archived product lifecycle
- Optional unique SKU/barcode fields and flexible typed variant options
- One-primary-image-per-product database constraint
- Stock locations with at most one default location
- Per-variant/per-location on-hand, reserved and reorder-point balances
- Inventory checks for non-negative quantities and reservation limits
- Stock movement types, direction constraints, optional idempotency keys and append-only service boundary
- Zod validation for catalogue inputs, locations and stock movements
- Catalogue services for creating categories, brands, products, variants, media and archiving products
- Transactional stock movement service with row locking and idempotency handling
- Local-only catalogue and stockkeeping admin preview pages
- Forms for product setup, variant options, image URLs, stock locations and stock movements

GitHub Actions passed on the current feature-branch commit for dependency installation, ESLint, TypeScript, unit tests and production build. Local verification and the Batch 2 migration are still pending.

## Remaining in Batch 2

- Pull the feature branch and run the same quality checks locally
- Generate and review the catalogue/inventory SQL migration against the already-applied Batch 1 migration
- Apply the new migration only to local `shopera_dev` after review and explicit approval
- Exercise the local admin screens against the local database
- Verify category/brand/product creation, variants, product media, stock receipts, adjustments, reservations, write-offs, idempotent retries and low-stock views
- Run full local and GitHub CI checks before merge

## Deferred to later batches

- Customer authentication and production admin authorization
- Market-aware prices and currency conversion
- Shopping cart, checkout, payments and order management
- Purchasing workflows, suppliers, purchase orders and receiving workflows
- Inventory batches, expiry tracking and FEFO allocation
- Courier integrations, fulfilment and returns administration
- Hosting and production infrastructure

The admin preview is intentionally unavailable outside local development until identity and role-based authorization are implemented. No deployment, staging migration or production resource creation is part of Batch 2 without separate approval.
