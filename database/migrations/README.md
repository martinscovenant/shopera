# Database migrations

Drizzle Kit generates ordered SQL migrations into this directory from `src/shared/database/schema`.

The initial schema source defines country, currency and market primitives. Generate the first migration with `npm run db:generate` after dependencies are installed and `.env` points to a dedicated local Shopera database. Review the generated SQL before applying it.

Rules:

1. Never edit an already-applied migration in a shared environment.
2. Generate a new migration for every schema change.
3. Review generated SQL before applying it.
4. The default `db:migrate` and `db:studio` scripts are guarded to allow only local `shopera_dev` and `shopera_test*` databases.
5. Apply migrations locally first, then staging only through a separately reviewed workflow and explicit approval.
6. Never run production migrations without explicit authorization and a verified backup.
7. Do not commit database credentials or populated production data.
