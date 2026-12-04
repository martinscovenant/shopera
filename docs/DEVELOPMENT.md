# Local development

## Requirements

- Node.js 20.9 or newer (Node 22 LTS recommended)
- npm 10+
- PostgreSQL 16 or a compatible managed PostgreSQL instance

## Setup

1. Copy `.env.example` to `.env`.
2. Set `DATABASE_URL` to a dedicated local development database.
3. Set `SESSION_SECRET` to a random value of at least 32 characters.
4. Install dependencies with `npm install`.
5. Start the app with `npm run dev`.

## Quality checks

- `npm run lint`
- `npm run typecheck`
- `npm run test`
- `npm run test:e2e`
- `npm run build`

Database commands:

- `npm run db:generate`
- Review generated SQL under `database/migrations`.
- `npm run db:migrate` only against a confirmed local development database.

Do not commit `.env` files. Do not point local scripts at staging or production unless a separate, explicit authorization has been given.
