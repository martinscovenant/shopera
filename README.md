# SHOPERA

A curated international shopping destination for fashion, shoes, bags, accessories, beauty and skincare.

## Brand direction

- Positioning: premium online shopping destination
- Palette: warm ivory, taupe, espresso and ink
- Experience: editorial, contemporary, welcoming and motion-conscious
- Business model: Shopera purchases products from suppliers and sells directly to customers

## Project status

**Batch 1 — Project Foundation (scaffold prepared)**

Included:
- Next.js App Router and TypeScript foundation
- Tailwind CSS v4 design tokens and responsive editorial homepage
- Modular monolith folder boundaries
- PostgreSQL + Drizzle configuration
- Initial country, currency and market schema
- Environment validation and secret-handling baseline
- Vitest and Playwright configuration
- GitHub Actions CI workflow
- Architecture and local development documentation

Not included yet:
- Customer/admin authentication
- Product catalogue and inventory workflows
- Supplier purchasing
- Cart, checkout and payments
- Shipping integrations
- Production hosting or database resources

## Start locally

Create a private local environment file first. Do not commit `.env.local`.

```bash
# Run from the Shopera repository root.
[ -f .env.local ] || cp .env.example .env.local

# Generate a private session secret, then copy its output into SESSION_SECRET in .env.local.
openssl rand -hex 32

# Edit DATABASE_URL to match your local PostgreSQL username, password and shopera_dev database.
nano .env.local

npm install
npm run dev
```

The required local values are `DATABASE_URL` and `SESSION_SECRET`. The example database URL is only a template; it must match a PostgreSQL server and an existing local `shopera_dev` database on your machine. Shopera validates these values at startup and will not silently invent a database connection or session secret.

Open http://localhost:3000. The virtual store is at http://localhost:3000/vitrine.

## Quality checks

```bash
npm run lint
npm run typecheck
npm run test
npm run test:e2e
npm run build
```

See [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md) and [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).
