import dotenv from "dotenv";
import { Pool } from "pg";

dotenv.config({ path: ".env.local" });
dotenv.config();

function getApprovedLocalDatabase(rawUrl) {
  if (!rawUrl) {
    throw new Error("DATABASE_URL is required. No database connection was opened.");
  }

  let parsed;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new Error("DATABASE_URL must be a valid PostgreSQL URL. No database connection was opened.");
  }

  const host = parsed.hostname.replaceAll("[", "").replaceAll("]", "");
  const databaseName = decodeURIComponent(parsed.pathname.slice(1));
  if (!["localhost", "127.0.0.1", "::1"].includes(host) || databaseName !== "shopera_dev") {
    throw new Error(
      "Blocked: this read-only audit may target only loopback shopera_dev. No database connection was opened.",
    );
  }
  return parsed;
}

const databaseUrl = getApprovedLocalDatabase(process.env.DATABASE_URL);
const pool = new Pool({
  connectionString: databaseUrl.toString(),
  max: 1,
  application_name: "shopera-vitrine-catalogue-audit",
  connectionTimeoutMillis: 5_000,
});

let client;
try {
  client = await pool.connect();

  const marketResult = await client.query(
    `SELECT m.id, m.code, c.code AS currency_code
     FROM markets m
     INNER JOIN currencies c ON c.code = m.default_currency_code
     INNER JOIN market_currencies mc
       ON mc.market_id = m.id AND mc.currency_code = c.code
     WHERE m.code = 'NG'
       AND m.is_active = true
       AND c.code = 'NGN'
       AND c.is_active = true
       AND mc.is_enabled = true
     LIMIT 1`,
  );
  const market = marketResult.rows[0] ?? null;

  let priceList = null;
  if (market) {
    const priceListResult = await client.query(
      `SELECT id
       FROM market_price_lists
       WHERE market_id = $1
         AND currency_code = $2
         AND is_default = true
         AND is_active = true
       LIMIT 1`,
      [market.id, market.currency_code],
    );
    priceList = priceListResult.rows[0] ?? null;
  }

  const productsResult = await client.query(
    `SELECT
       c.name AS category_name,
       c.slug AS category_slug,
       c.is_active AS category_active,
       p.name AS product_name,
       p.slug AS product_slug,
       p.status AS product_status,
       EXISTS (
         SELECT 1
         FROM product_variants pv
         WHERE pv.product_id = p.id
           AND pv.is_active = true
       ) AS has_active_variant,
       EXISTS (
         SELECT 1
         FROM product_media pm
         WHERE pm.product_id = p.id
       ) AS has_product_image,
       CASE
         WHEN $1::uuid IS NULL THEN false
         ELSE EXISTS (
           SELECT 1
           FROM product_variants pv
           INNER JOIN market_price_entries mpe ON mpe.variant_id = pv.id
           WHERE pv.product_id = p.id
             AND pv.is_active = true
             AND mpe.price_list_id = $1
         )
       END AS has_market_price
     FROM products p
     INNER JOIN categories c ON c.id = p.category_id
     ORDER BY c.sort_order, c.name, p.created_at DESC, p.name`,
    [priceList?.id ?? null],
  );

  const rows = productsResult.rows;
  const grouped = new Map();
  for (const row of rows) {
    const key = row.category_slug;
    const group = grouped.get(key) ?? {
      name: row.category_name,
      slug: row.category_slug,
      total: 0,
      ready: 0,
      products: [],
    };
    const missing = [];
    if (row.product_status !== "active") missing.push("product is not active");
    if (!row.category_active) missing.push("category is not active");
    if (!row.has_active_variant) missing.push("no active variant");
    if (!row.has_product_image) missing.push("no product image");
    if (!row.has_market_price) missing.push("no active default NGN price");

    const isReady = missing.length === 0 && Boolean(market && priceList);
    group.total += 1;
    if (isReady) group.ready += 1;
    group.products.push({
      name: row.product_name,
      slug: row.product_slug,
      ready: isReady,
      missing,
    });
    grouped.set(key, group);
  }

  process.stdout.write("Shopera Vitrine catalogue audit (read only)\n");
  process.stdout.write("Database: loopback shopera_dev\n");
  process.stdout.write(
    market && priceList
      ? `Market: ${market.code} / ${market.currency_code} (active default price list found)\n`
      : "Market: Nigeria / NGN is not fully configured; no product can pass the market-price check.\n",
  );
  process.stdout.write(`Products inspected: ${rows.length}\n\n`);

  if (grouped.size === 0) {
    process.stdout.write("No catalogue products were found.\n");
  }

  for (const group of grouped.values()) {
    process.stdout.write(
      `${group.name} [${group.slug}]: ${group.ready}/${group.total} ready for Vitrine\n`,
    );
    for (const product of group.products) {
      process.stdout.write(
        product.ready
          ? `  READY  ${product.name} (${product.slug})\n`
          : `  NEEDS  ${product.name} (${product.slug}) — ${product.missing.join("; ")}\n`,
      );
    }
  }

  process.stdout.write(
    "\nThis audit did not create, update, delete, or publish any catalogue records.\n",
  );
} finally {
  if (client) client.release();
  await pool.end();
}
