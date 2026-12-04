import dotenv from "dotenv";
import { Pool } from "pg";

dotenv.config({ path: ".env.local" });
dotenv.config();

function isLocalShoperaDatabase(rawUrl) {
  if (!rawUrl) return false;
  try {
    const url = new URL(rawUrl);
    const databaseName = decodeURIComponent(url.pathname.replace(/^\/+/, ""));
    return ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname)
      && databaseName === "shopera_dev";
  } catch {
    return false;
  }
}

if (process.env.SHOPERA_RETIRE_E2E_FIXTURES !== "1") {
  throw new Error(
    "Blocked: set SHOPERA_RETIRE_E2E_FIXTURES=1 to retire E2E catalogue fixtures from local shopera_dev.",
  );
}

if (!isLocalShoperaDatabase(process.env.DATABASE_URL)) {
  throw new Error(
    "Blocked: DATABASE_URL must target local shopera_dev. No database writes were attempted.",
  );
}

const pool = new Pool({ connectionString: process.env.DATABASE_URL, max: 1 });
try {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const variants = await client.query(`
      UPDATE product_variants
      SET is_active = false, updated_at = now()
      WHERE product_id IN (
        SELECT id FROM products WHERE name LIKE 'E2E %'
      )
      AND is_active = true
    `);
    const products = await client.query(`
      UPDATE products
      SET status = 'archived', updated_at = now()
      WHERE name LIKE 'E2E %' AND status <> 'archived'
    `);
    const categories = await client.query(`
      UPDATE categories
      SET is_active = false, updated_at = now()
      WHERE name LIKE 'E2E %'
        AND is_active = true
        AND NOT EXISTS (
          SELECT 1 FROM products
          WHERE products.category_id = categories.id
            AND products.status = 'active'
        )
    `);
    const brands = await client.query(`
      UPDATE brands
      SET is_active = false, updated_at = now()
      WHERE name LIKE 'E2E %'
        AND is_active = true
        AND NOT EXISTS (
          SELECT 1 FROM products
          WHERE products.brand_id = brands.id
            AND products.status = 'active'
        )
    `);
    await client.query("COMMIT");
    process.stdout.write(
      [
        "Retired local E2E catalogue fixtures (records preserved; nothing deleted):",
        `  variants deactivated: ${variants.rowCount ?? 0}`,
        `  products archived: ${products.rowCount ?? 0}`,
        `  categories deactivated: ${categories.rowCount ?? 0}`,
        `  brands deactivated: ${brands.rowCount ?? 0}`,
        "Price history, inventory levels, stock movements and stock locations were not modified.",
      ].join("\n") + "\n",
    );
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
} finally {
  await pool.end();
}
