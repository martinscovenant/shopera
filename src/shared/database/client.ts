import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "./schema";
import { env } from "../config/env";

const globalForDb = globalThis as unknown as { shoperaPool?: Pool };

const pool = globalForDb.shoperaPool ?? new Pool({
  connectionString: env.DATABASE_URL,
  max: env.NODE_ENV === "production" ? 10 : 3,
  idleTimeoutMillis: 30_000,
  connectionTimeoutMillis: 5_000,
  application_name: "shopera-web",
  ssl: env.NODE_ENV === "production" ? { rejectUnauthorized: true } : undefined,
});

if (env.NODE_ENV !== "production") globalForDb.shoperaPool = pool;

export const db = drizzle(pool, { schema });
export { pool };
