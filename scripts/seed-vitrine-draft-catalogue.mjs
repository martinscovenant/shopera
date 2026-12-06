import dotenv from "dotenv";
import { access, readFile } from "node:fs/promises";
import path from "node:path";
import { Pool } from "pg";

dotenv.config({ path: ".env.local" });
dotenv.config();

const MANIFEST_PATH = path.resolve(
  process.cwd(),
  "data/vitrine-draft-catalogue.json",
);
const IMAGE_DIRECTORY = path.resolve(process.cwd(), "public/products/draft");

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

  const host = parsed.hostname.replaceAll("[", "").replaceAll("]", "");
  const databaseName = decodeURIComponent(parsed.pathname.slice(1));
  if (!["localhost", "127.0.0.1", "::1"].includes(host) || databaseName !== "shopera_dev") {
    throw new Error(
      "Blocked: this importer may target only loopback shopera_dev. No database writes were attempted.",
    );
  }
  return parsed;
}

if (process.env.SHOPERA_IMPORT_VITRINE_DRAFTS !== "1") {
  throw new Error(
    "Blocked: set SHOPERA_IMPORT_VITRINE_DRAFTS=1 to import unpublished Vitrine drafts into local shopera_dev.",
  );
}

const databaseUrl = getApprovedLocalDatabase(process.env.DATABASE_URL);
const manifestText = await readFile(MANIFEST_PATH, "utf8");
const manifest = JSON.parse(manifestText);

if (
  manifest.schemaVersion !== 1
  || manifest.catalogueStatus !== "draft"
  || !Array.isArray(manifest.categories)
  || !Array.isArray(manifest.products)
  || manifest.products.length === 0
  || manifest.products.length > 64
) {
  throw new Error("The Vitrine draft manifest has an unsupported or unsafe structure. No database writes were attempted.");
}

for (const product of manifest.products) {
  if (
    product.status !== "draft"
    || !product.name
    || !product.slug
    || !product.categorySlug
    || !Array.isArray(product.media)
    || product.media.length === 0
  ) {
    throw new Error(`Invalid draft product entry: ${product.slug ?? "(missing slug)"}. No database writes were attempted.`);
  }

  for (const media of product.media) {
    const filename = media.filename;
    if (
      !filename
      || path.basename(filename) !== filename
      || !/^[a-z0-9-]+\.webp$/i.test(filename)
      || media.url !== `/products/draft/${filename}`
    ) {
      throw new Error(`Unsafe media reference in ${product.slug}. No database writes were attempted.`);
    }
    await access(path.join(IMAGE_DIRECTORY, filename));
  }
}

const pool = new Pool({
  connectionString: databaseUrl.toString(),
  max: 1,
  application_name: "shopera-vitrine-draft-catalogue-import",
  connectionTimeoutMillis: 5_000,
});

let client;
try {
  client = await pool.connect();
  await client.query("BEGIN");

  const categoryIds = new Map();
  let categoriesCreated = 0;
  for (const category of manifest.categories) {
    const found = await client.query(
      "SELECT id, name FROM categories WHERE slug = $1 FOR UPDATE",
      [category.slug],
    );

    if (found.rowCount) {
      if (found.rows[0].name !== category.name) {
        throw new Error(
          `Category slug ${category.slug} is already used by ${found.rows[0].name}. No changes were committed.`,
        );
      }
      categoryIds.set(category.slug, found.rows[0].id);
      continue;
    }

    const inserted = await client.query(
      `INSERT INTO categories (name, slug, description, sort_order, is_active)
       VALUES ($1, $2, $3, $4, true)
       RETURNING id`,
      [
        category.name,
        category.slug,
        category.description ?? null,
        Number.isInteger(category.sortOrder) ? category.sortOrder : 0,
      ],
    );
    categoryIds.set(category.slug, inserted.rows[0].id);
    categoriesCreated += 1;
  }

  let productsCreated = 0;
  let productsAlreadyPresent = 0;
  let mediaCreated = 0;
  let variantsCreated = 0;

  for (const product of manifest.products) {
    const categoryId = categoryIds.get(product.categorySlug);
    if (!categoryId) {
      throw new Error(`Missing category ${product.categorySlug} for ${product.slug}. No changes were committed.`);
    }

    const existingProduct = await client.query(
      "SELECT id, status FROM products WHERE slug = $1 FOR UPDATE",
      [product.slug],
    );
    if (existingProduct.rowCount) {
      // Never alter or replace an existing product, especially a live one.
      productsAlreadyPresent += 1;
      continue;
    }

    const insertedProduct = await client.query(
      `INSERT INTO products (category_id, name, slug, description, status)
       VALUES ($1, $2, $3, $4, 'draft')
       RETURNING id`,
      [categoryId, product.name, product.slug, product.description ?? null],
    );
    const productId = insertedProduct.rows[0].id;

    for (let index = 0; index < product.media.length; index += 1) {
      const media = product.media[index];
      await client.query(
        `INSERT INTO product_media
          (product_id, url, alt_text, sort_order, is_primary)
         VALUES ($1, $2, $3, $4, $5)`,
        [
          productId,
          media.url,
          String(media.altText ?? product.name).slice(0, 255),
          index,
          index === 0,
        ],
      );
      mediaCreated += 1;
    }

    // Create colour variants only for groups explicitly reviewed as the same
    // model in the manifest. All other size/colour options stay for admin
    // completion rather than being guessed from one photograph.
    if (product.createVariantRecords === true) {
      const suggestions = product.variantSuggestions ?? [];
      if (suggestions.length === 0) {
        throw new Error(`Product ${product.slug} requests variant creation but has no variant suggestions.`);
      }
      const seenOptions = new Set();
      for (const suggestion of suggestions) {
        const optionValues = suggestion.optionValues;
        if (
          !optionValues
          || typeof optionValues !== "object"
          || Array.isArray(optionValues)
          || Object.keys(optionValues).length === 0
          || Object.values(optionValues).some((value) => typeof value !== "string" || !value.trim())
        ) {
          throw new Error(`Invalid variant suggestion for ${product.slug}. No changes were committed.`);
        }
        const optionKey = JSON.stringify(optionValues);
        if (seenOptions.has(optionKey)) {
          throw new Error(`Duplicate variant suggestion for ${product.slug}. No changes were committed.`);
        }
        seenOptions.add(optionKey);
        await client.query(
          `INSERT INTO product_variants (product_id, sku, option_values, is_active)
           VALUES ($1, NULL, $2::jsonb, true)`,
          [productId, JSON.stringify(optionValues)],
        );
      }
      variantsCreated += suggestions.length;
    }
    productsCreated += 1;
  }

  await client.query("COMMIT");

  process.stdout.write(
    [
      "Shopera Vitrine draft catalogue import complete.",
      `  Categories created: ${categoriesCreated}`,
      `  Draft products created: ${productsCreated}`,
      `  Existing product slugs left unchanged: ${productsAlreadyPresent}`,
      `  Product images linked: ${mediaCreated}`,
      `  Confirmed colour variants created: ${variantsCreated}`,
      "  Product status: draft (not visible to customers).",
      "  Size variants and unconfirmed options: not created; complete them in the catalogue editor.",
      "  Prices: not created; add actual NGN prices in the price list.",
      "  Inventory: not changed; enter real stock quantities in Stockkeeping.",
      "  Brands: not assigned; verify authenticity/authorisation before using branded names.",
      "  Staging / production: untouched.",
    ].join("\n") + "\n",
  );
} catch (error) {
  if (client) {
    try {
      await client.query("ROLLBACK");
    } catch {
      // Preserve the original error while releasing the connection.
    }
  }
  throw error;
} finally {
  if (client) client.release();
  await pool.end();
}
