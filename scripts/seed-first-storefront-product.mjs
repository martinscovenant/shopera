import dotenv from "dotenv";
import { access } from "node:fs/promises";
import path from "node:path";
import { Pool } from "pg";

dotenv.config({ path: ".env.local" });
dotenv.config();

const PRODUCT = {
  name: "Patchwork Heritage Denim Jacket",
  slug: "patchwork-heritage-denim-jacket",
  description: "A statement patchwork jacket featuring a mix of denim, plaid and bandana-inspired panels, contrast stitching and a classic button-front silhouette. Its layered textures and distinctive detailing make it an expressive outerwear piece for everyday styling.",
  categoryName: "Jackets & Outerwear",
  categorySlug: "jackets-outerwear",
  variant: {
    sku: "SHOP-PH-DJ-BIG-HARSH",
    optionValues: { size: "Big", colour: "Harsh" },
  },
  imagePath: "public/products/patchwork-heritage-denim-jacket.jpg",
  imageUrl: "/products/patchwork-heritage-denim-jacket.jpg",
  imageAlt: "Patchwork jacket with mixed denim, plaid and bandana-inspired fabric panels",
  priceMinor: 3_000_000,
  priceMajorLabel: "NGN 30,000.00",
};

function getApprovedLocalDatabase(rawUrl) {
  if (!rawUrl) {
    throw new Error("DATABASE_URL is required. No database writes were attempted.");
  }

  let parsed;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new Error("DATABASE_URL must be a valid PostgreSQL URL. No database writes were attempted.");
  }

  const host = parsed.hostname.replace(/^\[|\]$/g, "");
  const databaseName = decodeURIComponent(parsed.pathname.replace(/^\/+/, ""));
  if (!["localhost", "127.0.0.1", "::1"].includes(host) || databaseName !== "shopera_dev") {
    throw new Error(
      "Blocked: this seed command may target only loopback shopera_dev. No database writes were attempted.",
    );
  }
  return parsed;
}

if (process.env.SHOPERA_SEED_FIRST_PRODUCT !== "1") {
  throw new Error(
    "Blocked: set SHOPERA_SEED_FIRST_PRODUCT=1 to create the first Shopera sample product in local shopera_dev.",
  );
}

const databaseUrl = getApprovedLocalDatabase(process.env.DATABASE_URL);
const imageFile = path.resolve(process.cwd(), PRODUCT.imagePath);
await access(imageFile);

const pool = new Pool({
  connectionString: databaseUrl.toString(),
  max: 1,
  application_name: "shopera-first-product-seed",
  connectionTimeoutMillis: 5_000,
});

let client;
try {
  client = await pool.connect();
  await client.query("BEGIN");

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
  const market = marketResult.rows[0];
  if (!market) {
    throw new Error("Active Nigeria / NGN market configuration was not found. No product was created.");
  }

  const priceListResult = await client.query(
    `SELECT id
     FROM market_price_lists
     WHERE market_id = $1
       AND currency_code = 'NGN'
       AND is_default = true
       AND is_active = true
     LIMIT 1`,
    [market.id],
  );
  const priceList = priceListResult.rows[0];
  if (!priceList) {
    throw new Error("The active default Nigeria NGN price list was not found. No product was created.");
  }

  const existingProduct = await client.query(
    "SELECT id FROM products WHERE slug = $1 LIMIT 1",
    [PRODUCT.slug],
  );
  if (existingProduct.rowCount) {
    throw new Error(
      `A product with slug ${PRODUCT.slug} already exists. Nothing was changed; inspect it in /admin/catalogue before retrying.`,
    );
  }

  const categoryResult = await client.query(
    `INSERT INTO categories (name, slug, description, sort_order, is_active)
     VALUES ($1, $2, $3, 20, true)
     ON CONFLICT (slug) DO UPDATE
       SET is_active = true, updated_at = now()
     RETURNING id, name`,
    [
      PRODUCT.categoryName,
      PRODUCT.categorySlug,
      "Jackets, denim layers and statement outerwear.",
    ],
  );
  const category = categoryResult.rows[0];

  const productResult = await client.query(
    `INSERT INTO products (category_id, name, slug, description, status)
     VALUES ($1, $2, $3, $4, 'active')
     RETURNING id, name, slug`,
    [category.id, PRODUCT.name, PRODUCT.slug, PRODUCT.description],
  );
  const product = productResult.rows[0];

  const variantResult = await client.query(
    `INSERT INTO product_variants (product_id, sku, option_values, is_active)
     VALUES ($1, $2, $3::jsonb, true)
     RETURNING id, sku, option_values`,
    [
      product.id,
      PRODUCT.variant.sku,
      JSON.stringify(PRODUCT.variant.optionValues),
    ],
  );
  const variant = variantResult.rows[0];

  await client.query(
    `INSERT INTO product_media
       (product_id, url, alt_text, sort_order, is_primary)
     VALUES ($1, $2, $3, 0, true)`,
    [product.id, PRODUCT.imageUrl, PRODUCT.imageAlt],
  );

  const priceResult = await client.query(
    `INSERT INTO market_price_entries
       (price_list_id, variant_id, amount_minor, compare_at_minor)
     VALUES ($1, $2, $3, NULL)
     RETURNING id`,
    [priceList.id, variant.id, PRODUCT.priceMinor],
  );
  const priceEntry = priceResult.rows[0];

  await client.query(
    `INSERT INTO price_change_history
       (price_entry_id, price_list_id, variant_id, currency_code,
        previous_amount_minor, new_amount_minor,
        previous_compare_at_minor, new_compare_at_minor)
     VALUES ($1, $2, $3, 'NGN', NULL, $4, NULL, NULL)`,
    [priceEntry.id, priceList.id, variant.id, PRODUCT.priceMinor],
  );

  await client.query("COMMIT");

  process.stdout.write(
    [
      "Created first Shopera storefront product in local shopera_dev:",
      `  Category: ${category.name}`,
      `  Product: ${product.name} (/products/${product.slug})`,
      `  Variant: Size ${variant.option_values.size} · Colour ${variant.option_values.colour}`,
      `  SKU: ${variant.sku}`,
      `  Price: ${PRODUCT.priceMajorLabel}`,
      `  Image: ${PRODUCT.imageUrl}`,
      "  Initial price-history entry: recorded",
      "  Inventory quantity: not set (no stock count was provided)",
      "  Staging / production: untouched",
    ].join("\n") + "\n",
  );
} catch (error) {
  if (client) {
    try {
      await client.query("ROLLBACK");
    } catch {
      // Preserve the original failure while still releasing the connection.
    }
  }
  throw error;
} finally {
  if (client) client.release();
  await pool.end();
}
