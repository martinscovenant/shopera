# Shopera project status

## Batch 1 — Project foundation

**Completed and merged into `main`.**

- Next.js App Router, TypeScript and responsive editorial storefront foundation
- Approved ivory, taupe and espresso design direction
- Modular monolith boundaries and environment validation
- PostgreSQL + Drizzle configuration
- Country, currency and market schema
- Local-only migration/studio guard
- ESLint, TypeScript, Vitest, Playwright and production build verified locally
- GitHub Actions CI passed for the foundation PR and main branch merge

The initial market migration was applied and verified on the dedicated local `shopera_dev` database. No staging or production database has been changed.

## Batch 2 — Catalogue and stockkeeping

**Implemented on open draft PR #2: `feat/catalogue-stockkeeping-foundation`.**

- Hierarchical categories, brands, products, variants and product media
- Draft, active and archived product lifecycle
- Optional unique SKU/barcode fields and flexible variant option values
- One-primary-image-per-product database constraint
- Stock locations with at most one default location
- Per-variant/per-location on-hand, reserved and reorder-point balances
- Inventory checks for non-negative quantities and reservation limits
- Stock movement types, direction constraints, optional idempotency keys and append-only audit ledger
- Zod validation for catalogue inputs, locations and stock movements
- Catalogue services for creating categories, brands, products, variants, media and archiving products
- Transactional stock movement service with row locking and idempotency handling
- Database-level protection against UPDATE, DELETE and TRUNCATE of stock movement rows
- Local-only catalogue and stockkeeping admin preview pages
- Development server bound to loopback (`127.0.0.1`) so the unauthenticated local preview is not exposed on the LAN
- Forms for product setup, variant options, image URLs, stock locations and stock movements

### Local database verification

The user approved applying migrations to the dedicated local `shopera_dev` database only.

- Migrations `0000`, `0001` and `0002` are applied and present in migration history
- Catalogue and inventory tables, indexes, foreign keys and check constraints were verified
- Append-only ledger behavior was tested: INSERT permitted; UPDATE, DELETE and TRUNCATE rejected
- Test records used for the ledger trigger check were rolled back
- No staging or production database was changed

### Application and test verification

- ESLint passed
- TypeScript passed
- Unit tests: 23/23 passed
- Read-only Playwright smoke tests: 3/3 passed (homepage, catalogue and stockkeeping)
- Mutating catalogue-to-stockkeeping Playwright workflow: 1/1 passed against local `shopera_dev`
- The workflow verified category, brand, active product, variant, media URL, stock location, opening balance, duplicate idempotency, receipt, sale, adjustment, reservation, release, reserved-stock sale and zero-quantity rejection
- Final test balance verified: 12 on hand, 1 reserved, 11 available
- Next.js production build passed
- npm audit reported 0 vulnerabilities
- GitHub Actions CI passed on the latest application/test commit

### Remaining before merge

- Final human review of PR #2 and its documented limitations
- Explicit approval is still required before merging

### Known preview limitations

- Product media currently accepts an image URL; a local file-upload provider is not configured
- The catalogue shows an image count but does not currently render image previews
- Admin forms revalidate and refresh their lists after successful submission, but do not yet provide dedicated inline success/error messages
- The admin preview remains local-only and is not production staff authentication
- Failed E2E attempts left clearly labelled QA records in the local database; these are not customer data

## Deferred to later batches

- Customer authentication and production staff authorization
- Market-aware prices and currency conversion
- Public product listing and product detail experiences backed by the catalogue
- Shopping cart, checkout, payments and order management
- Purchasing workflows, suppliers, purchase orders and receiving workflows
- Inventory batches, expiry tracking and FEFO allocation
- Courier integrations, fulfilment and returns administration
- Hosting and production infrastructure

The admin preview is intentionally unavailable outside local development until identity and role-based authorization are implemented. No deployment, staging migration or production resource creation is part of Batch 2 without separate approval.
