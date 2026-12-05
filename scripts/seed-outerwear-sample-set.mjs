import dotenv from "dotenv";
import { access } from "node:fs/promises";
import path from "node:path";
import { Pool } from "pg";

dotenv.config({ path: ".env.local" });
dotenv.config();

const SIZES = ["Small", "Medium", "Large", "Extra Large"];
const PRICE_MINOR = 3_000_000; // NGN 30,000.00 with two minor-unit digits

const PRODUCTS = [
  {
    name: "Carnival Patchwork Denim Jacket",
    slug: "carnival-patchwork-denim-jacket",
    description: "A colourful patchwork denim jacket combining richly patterned fabric panels, embroidered motifs, contrast stitching and classic denim structure. A bold statement layer with an expressive, handcrafted-inspired finish.",
    skuPrefix: "SHOP-CPDJ",
    colour: "Multicolour",
    imagePath: "public/products/carnival-patchwork-denim-jacket.webp",
    imageUrl: "/products/carnival-patchwork-denim-jacket.webp",
    imageAlt: "Multicolour patchwork denim jacket with embroidered and patterned fabric panels",
  },
  {
    name: "Ember Splash Bomber Jacket",
    slug: "ember-splash-bomber-jacket",
    description: "A black zip-front bomber jacket with vivid orange abstract splashes, a ribbed collar and a strong statement silhouette. Designed to bring graphic contrast and streetwear energy to everyday outfits.",
    skuPrefix: "SHOP-ESBJ",
    colour: "Black & Orange",
    imagePath: "public/products/ember-splatter-bomber-jacket.webp",
    imageUrl: "/products/ember-splatter-bomber-jacket.webp",
    imageAlt: "Black bomber jacket with vivid orange abstract splatter pattern",
  },
  {
    name: "Jazz Club Patchwork Hooded Jacket",
    slug: "jazz-club-patchwork-hooded-jacket",
    description: "A music-inspired patchwork hooded jacket decorated with playful jazz motifs, record-inspired details, musical notes and colourful fabric panels. A distinctive statement layer for creative everyday styling.",
    skuPrefix: "SHOP-JCPHJ",
    colour: "Cream & Multicolour",
    imagePath: "public/products/jazz-club-patchwork-hooded-jacket.webp",
    imageUrl: "/products/jazz-club-patchwork-hooded-jacket.webp",
    imageAlt: "Cream patchwork hooded jacket decorated with jazz, record and musical-note motifs",
  },
];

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

if (process.env.SHOPERA_SEED_OUTERWEAR_SET !== "1") {
  throw new Error(
    "Blocked: set SHOPERA_SEED_OUTERWEAR_SET=1 to add the three sample outerwear products to local shopera_dev.",
  );
}

const databaseUrl = getApprovedLocalDatabase(process.env.DATABASE_URL);
for (const product of PRODUCTS) {
  await access(path.resolve(process.cwd(), product.imagePath));
}

const pool = new Pool({
  connectionString: databaseUrl.toString(),
  max: 1,
  application_name: "shopera-outerwear-sample-seed",
  connectionTimeoutMillis: 5_000,
});

let client;
try {
  client = await pool.connect();
  await client.query("BEGIN");

  const marketResult = await client.query(
    `SELECT m.id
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
    throw new Error("Active Nigeria / NGN market configuration was not found. No products were created.");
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
    throw new Error("The active default Nigeria NGN price list was not found. No products were created.");
  }

  const slugs = PRODUCTS.map((product) => product.slug);
  const existingProducts = await client.query(
    "SELECT slug FROM products WHERE slug = ANY($1::text[])",
    [slugs],
  );
  if (existingProducts.rowCount === PRODUCTS.length) {
    await client.query("ROLLBACK");
    process.stdout.write("All three sample outerwear products already exist. Nothing was changed.\n");
    process.exitCode = 0;
  } else if ((existingProducts.rowCount ?? 0) > 0) {
    throw new Error(
      "Some, but not all, sample outerwear products already exist. No changes were made; inspect the three product slugs before retrying.",
    );
  } else {
    const skus = PRODUCTS.flatMap((product) =>
      SIZES.map((size) => `${product.skuPrefix}-${size.replace(/ /g, "").toUpperCase()}`),
    );
    const existingSkus = await client.query(
      "SELECT sku FROM product_variants WHERE sku = ANY($1::text[])",
      [skus],
    );
    if ((existingSkus.rowCount ?? 0) > 0) {
      throw new Error("One or more sample SKUs already exist. No products were created.");
    }

    const categoryResult = await client.query(
      "SELECT id, name FROM categories WHERE slug = 'jackets-outerwear' FOR UPDATE",
    );
    let category = categoryResult.rows[0];
    if (category && category.name !== "Jackets & Outerwear") {
      throw new Error("The Jackets & Outerwear category slug is already used by another category.");
    }
    if (category) {
      await client.query(
        "UPDATE categories SET is_active = true, updated_at = now() WHERE id = $1",
        [category.id],
      );
    } else {
      const createdCategory = await client.query(
        `INSERT INTO categories (name, slug, description, sort_order, is_active)
         VALUES ('Jackets & Outerwear', 'jackets-outerwear',
           'Jackets, denim layers and statement outerwear.', 20, true)
         RETURNING id, name`,
      );
      category = createdCategory.rows[0];
    }

    for (const product of PRODUCTS) {
      const productResult = await client.query(
        `INSERT INTO products (category_id, name, slug, description, status)
         VALUES ($1, $2, $3, $4, 'active')
         RETURNING id`,
        [category.id, product.name, product.slug, product.description],
      );
      const productId = productResult.rows[0].id;

      await client.query(
        `INSERT INTO product_media
           (product_id, url, alt_text, sort_order, is_primary)
         VALUES ($1, $2, $3, 0, true)`,
        [productId, product.imageUrl, product.imageAlt],
      );

      for (const size of SIZES) {
        const sku = `${product.skuPrefix}-${size.replace(/ /g, "").toUpperCase()}`;
        const variantResult = await client.query(
          `INSERT INTO product_variants (product_id, sku, option_values, is_active)
           VALUES ($1, $2, $3::jsonb, true)
           RETURNING id`,
          [
            productId,
            sku,
            JSON.stringify({ size, colour: product.colour }),
          ],
        );
        const variantId = variantResult.rows[0].id;

        const priceResult = await client.query(
          `INSERT INTO market_price_entries
             (price_list_id, variant_id, amount_minor, compare_at_minor)
           VALUES ($1, $2, $3, NULL)
           RETURNING id`,
          [priceList.id, variantId, PRICE_MINOR],
        );
        const priceEntryId = priceResult.rows[0].id;

        await client.query(
          `INSERT INTO price_change_history
             (price_entry_id, price_list_id, variant_id, currency_code,
              previous_amount_minor, new_amount_minor,
              previous_compare_at_minor, new_compare_at_minor)
           VALUES ($1, $2, $3, 'NGN', NULL, $4, NULL, NULL)`,
          [priceEntryId, priceList.id, variantId, PRICE_MINOR],
        );
      }
    }

    await client.query("COMMIT");
    process.stdout.write(
      [
        "Created three sample outerwear products in local shopera_dev:",
        ...PRODUCTS.map((product) => `  ${product.name} — ${SIZES.length} sizes — NGN 30,000 each`),
        `  Variants created: ${PRODUCTS.length * SIZES.length}`,
        `  Price-history records created: ${PRODUCTS.length * SIZES.length}`,
        "  Category: Jackets & Outerwear",
        "  Inventory quantity: not set (no stock count was provided)",
        "  Staging / production: untouched",
      ].join("\n") + "\n",
    );
  }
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
