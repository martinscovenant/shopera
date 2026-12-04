import { defineConfig } from "drizzle-kit";
import { env } from "./src/shared/config/env";

export default defineConfig({
  schema: "./src/shared/database/schema/index.ts",
  out: "./database/migrations",
  dialect: "postgresql",
  dbCredentials: {
    url: env.DATABASE_URL,
  },
  strict: true,
  verbose: true,
});
