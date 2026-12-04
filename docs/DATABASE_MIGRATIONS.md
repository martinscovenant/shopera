# Database migrations

Drizzle Kit generates ordered PostgreSQL SQL migrations into `database/migrations/` from `src/shared/database/schema/`. Keep this output directory reserved for generated SQL and Drizzle metadata; keep human-authored documentation under `docs/`.

## Generate and review

Install dependencies and provide the required environment variables (`DATABASE_URL` and a `SESSION_SECRET` of at least 32 characters). Drizzle Kit's `generate` command reads the schema and configuration; it does not apply the migration to a database.

For a local generation pass:

```bash
DATABASE_URL='postgresql://postgres:postgres@127.0.0.1:5432/shopera_dev' \
SESSION_SECRET='replace-with-a-local-secret-of-at-least-32-characters' \
npm run db:generate -- --name=descriptive-migration-name
```

Review the generated SQL, journal and snapshot before committing. Check table changes, defaults, nullability, primary keys, foreign keys, deletion behaviour, indexes, constraints and any data transformation.

## Rules

1. Never edit an already-applied migration in a shared environment.
2. Generate a new migration for every subsequent schema change.
3. Review generated SQL before applying it.
4. The `db:migrate` and `db:studio` scripts are guarded to allow only local `shopera_dev` and `shopera_test*` databases.
5. Generate and test migrations locally before considering staging.
6. Apply staging migrations only through a separately reviewed workflow and explicit approval.
7. Never run production migrations without explicit authorization and a verified backup.
8. Do not commit database credentials or populated production data.
