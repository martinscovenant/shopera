import dotenv from "dotenv";
import { access, readFile } from "node:fs/promises";
import path from "node:path";
import { Pool } from "pg";

dotenv.config({ path: ".env.local" });
dotenv.config();

const MANIFEST_PATH = path.resolve(process.cwd(), "data/vitrine-draft-catalogue.json");
const IMAGE_DIRECTORY = path.resolve(process.cwd(), "public/products/draft");
const IMPORT_FLAG = "SHOPERA_SEED_AND_PUBLISH_VITRINE_TEST_DATA";

const TEST_NAMES = {
  "white-chunky-platform-sneakers": "Amina Cloud-Lift Platform Sneakers",
  "pink-white-chunky-sneakers": "Zuri Blush Street Sneakers",
  "blush-pointed-toe-stiletto-pumps": "Amara Blush Pointed Pumps",
  "black-embellished-buckle-pumps": "Nia Crystal-Buckle Heels",
  "geometric-pattern-slide-sandals": "Tola Geo-Weave Slides",
  "black-cross-strap-slide-sandals": "Kairo Cross-Strap Slides",
  "white-lilac-court-sneakers": "Lumi Colour-Panel Court Sneakers",
  "white-black-retro-low-top-sneakers": "Sade Retro Low-Top Sneakers",
  "navy-white-panelled-low-top-sneakers": "Dara Panelled Court Sneakers",
  "embroidered-letter-baseball-cap": "City Edit Embroidered Baseball Cap",
  "cranberry-embroidered-dad-cap": "Cranberry Weekend Dad Cap",
  "cream-olive-two-tone-cap": "Safari Two-Tone Baseball Cap",
  "blush-woven-straw-fedora": "Blush Summer Woven Fedora",
  "black-eyelet-bucket-hat": "Midnight Eyelet Bucket Hat",
  "black-sport-knit-beanie": "Core Sport Knit Beanie",
  "black-logo-cuffed-beanie": "Urban Cuffed Knit Beanie",
  "chocolate-felt-cowboy-hat": "Chocolate Felt Ranch Hat",
  "rust-crochet-beanie": "Rust Crochet Beanie",
  "black-gold-hardware-shoulder-bag": "Onyx Gold-Detail Shoulder Bag",
  "black-nylon-shoulder-bag": "Everyday Noir Shoulder Bag",
  "ivory-mini-shoulder-bag": "Ivory Mini City Bag",
  "black-structured-tote": "Noir Structured Tote",
  "blush-mini-backpack": "Blush Mini Day Backpack",
  "ruched-shoulder-bag": "Gathered Duo-Colour Shoulder Bag",
  "polygonal-metal-optical-frames": "Aero Polygonal Optical Frames",
  "black-blush-cat-eye-frames": "Noir & Blush Cat-Eye Frames",
  "floral-chain-optical-frames": "Floral Charm Chain Glasses",
  "decorative-temple-optical-frames": "Orbit Detail Optical Frames",
  "clear-grey-cat-eye-frames": "Mist Grey Cat-Eye Frames",
  "square-acetate-optical-frames": "Classic Square Optical Frames",
  "black-embellished-square-frames": "Noir Embellished Square Frames",
  "gold-green-lens-sunglasses": "Emerald Lens Statement Sunglasses",
  "two-piece-leather-belt-set": "Everyday Belt Duo",
  "oversized-black-satin-bow-clip": "Noir Satin Statement Bow",
  "silver-shark-statement-ring": "Silver Shark Statement Ring",
  "woven-leather-metal-bead-bracelet": "Earthtone Bead & Weave Bracelet",
  "matte-black-skull-bead-bracelet-set": "Matte Skull Bead Bracelet Duo",
  "tree-detail-braided-bracelet": "Rooted Tree-Detail Bracelet",
  "black-ring-pendant-necklace": "Onyx Ring Pendant Necklace",
  "silver-spider-pendant-necklace": "Silver Spider Pendant Necklace",
  "black-cross-pendant-necklace": "Midnight Cross Pendant Necklace",
  "mens-mixed-metal-jewellery-set": "Mixed-Metal Men's Accessory Set",
  "mens-smartwatch": "Steel-Link Digital Watch",
  "mens-bar-pendant-necklace-set": "Minimal Bar Pendant Chain Set",
};

const PRICE_BANDS_NGN = {
  footwear: [28500, 32500, 36500, 42000, 48500, 52500, 57500, 61000, 65500],
  "caps-hats": [8500, 9500, 11500, 12500, 14500, 16500, 18500, 20500, 22500],
  "bags-luggage": [18500, 22500, 26500, 32500, 38500, 44500],
  eyewear: [7500, 8500, 9500, 11500, 13500, 15500, 18500, 20500],
  "jewellery-accessories": [4500, 5500, 6500, 8500, 10500, 12500, 15500, 18500, 22500, 25500, 28500, 32500],
};

const CATEGORY_COPY = {
  footwear: "Footwear sample for testing product discovery, size selection and cart flows. Fit, composition and brand specifications have not been independently verified.",
  "caps-hats": "Headwear sample for testing product discovery and option selection. Fit and material specifications have not been independently verified.",
  "bags-luggage": "Bag sample for testing product discovery, product details and cart flows. Dimensions, capacity and material specifications have not been independently verified.",
  eyewear: "Fashion eyewear sample for testing product discovery and product details. Prescription strength, UV rating and lens protection have not been verified.",
  "jewellery-accessories": "Accessory sample for testing product discovery and option selection. Metal content, plating, material and water-resistance claims have not been verified.",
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

  const host = parsed.hostname.replaceAll("[", "").replaceAll("]", "");
  const databaseName = decodeURIComponent(parsed.pathname.slice(1));
  if (!["localhost", "127.0.0.1", "::1"].includes(host) || databaseName !== "shopera_dev") {
    throw new Error(
      "Blocked: this test-data seeder may target only loopback shopera_dev. No database writes were attempted.",
    );
  }
  return parsed;
}

function stableHash(value) {
  let hash = 2166136261;
  for (const character of value) {
    hash ^= character.charCodeAt(0);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function buildTestSku(productSlug, suffix) {
  const safeSlug = productSlug
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 24);
  const slugHash = stableHash(productSlug).toString(36).toUpperCase();
  return `TEST-${safeSlug}-${slugHash}-${suffix}`.slice(0, 64);
}

function getSamplePriceNgn(product) {
  const prices = PRICE_BANDS_NGN[product.categorySlug];
  if (!prices) throw new Error(`No sample NGN price band for ${product.categorySlug}`);
  return prices[stableHash(product.slug) % prices.length];
}

function getDefaultSize(product) {
  switch (product.categorySlug) {
    case "caps-hats":
    case "bags-luggage":
    case "eyewear":
      return "One Size";
    case "jewellery-accessories":
      if (product.slug === "silver-shark-statement-ring") return "US 8";
      return "One Size";
    default:
      return "One Size";
  }
}

function getDesiredVariants(product) {
  const addSize = (values, size) => ({ ...values, size: values.size ?? size });
  const suggested = Array.isArray(product.variantSuggestions)
    ? product.variantSuggestions.map((entry) => entry.optionValues)
    : [];

  if (product.categorySlug === "footwear") {
    return ["EU 36", "EU 37", "EU 38", "EU 39", "EU 40", "EU 41", "EU 42"]
      .map((size) => ({ size }));
  }

  if (suggested.length > 0) {
    return suggested.map((values) => addSize(values, getDefaultSize(product)));
  }

  if (product.categorySlug === "jewellery-accessories") {
    if (product.slug === "silver-shark-statement-ring") {
      return ["US 7", "US 8", "US 9", "US 10"].map((size) => ({ size }));
    }
    if (product.slug === "two-piece-leather-belt-set") {
      return ["S", "M", "L", "XL"].map((size) => ({ size, pack: "2-piece test set" }));
    }
  }

  return [{ size: getDefaultSize(product) }];
}

function optionKey(values) {
  return JSON.stringify(
    Object.fromEntries(Object.entries(values).sort(([left], [right]) => left.localeCompare(right))),
  );
}

function getTestDescription(product, displayName) {
  const sizeSummary = product.categorySlug === "footwear"
    ? "Sample options: EU 36–42."
    : product.categorySlug === "jewellery-accessories" && product.slug === "silver-shark-statement-ring"
      ? "Sample options: US ring sizes 7–10."
      : product.categorySlug === "jewellery-accessories" && product.slug === "two-piece-leather-belt-set"
        ? "Sample options: S, M, L and XL."
        : "Sample option: One Size.";
  return [
    "TEST LISTING — LOCAL SHOPERA DEMO ONLY.",
    `${displayName} is a sample listing created to test the Shopera storefront, product page, option selection, Nigerian-naira price display and cart integration.`,
    CATEGORY_COPY[product.categorySlug],
    sizeSummary,
    "The listed price and options are fictional test data, not a real offer. Replace this copy and verify the physical product before any real launch.",
  ].join(" ");
}

if (process.env[IMPORT_FLAG] !== "1") {
  throw new Error(
    `Blocked: set ${IMPORT_FLAG}=1 to seed and publish test listings in local shopera_dev.`,
  );
}

const databaseUrl = getApprovedLocalDatabase(process.env.DATABASE_URL);
const manifest = JSON.parse(await readFile(MANIFEST_PATH, "utf8"));

if (
  manifest.schemaVersion !== 1
  || manifest.catalogueStatus !== "draft"
  || !Array.isArray(manifest.products)
  || manifest.products.length !== 44
) {
  throw new Error("Expected the 44-product Shopera draft manifest. No database writes were attempted.");
}

for (const product of manifest.products) {
  if (!TEST_NAMES[product.slug]) {
    throw new Error(`Missing test product name for ${product.slug}. No database writes were attempted.`);
  }
  if (!PRICE_BANDS_NGN[product.categorySlug]) {
    throw new Error(`Unsupported test category ${product.categorySlug}. No database writes were attempted.`);
  }
  for (const media of product.media ?? []) {
    const filename = media.filename;
    if (
      !filename
      || path.basename(filename) !== filename
      || !/^[a-z0-9-]+\.webp$/i.test(filename)
      || media.url !== `/products/draft/${filename}`
    ) {
      throw new Error(`Unsafe image reference in ${product.slug}. No database writes were attempted.`);
    }
    await access(path.join(IMAGE_DIRECTORY, filename));
  }
}

const pool = new Pool({
  connectionString: databaseUrl.toString(),
  max: 1,
  application_name: "shopera-vitrine-local-test-data-seed",
  connectionTimeoutMillis: 5_000,
});

let client;
try {
  client = await pool.connect();
  await client.query("BEGIN");

  const marketResult = await client.query(
    `SELECT m.id, c.code AS currency_code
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
    throw new Error("Active Nigeria / NGN market is not configured. No changes were committed.");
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
    throw new Error("Active default NGN price list was not found. No changes were committed.");
  }

  let variantsCreated = 0;
  let variantsUpdated = 0;
  let pricesCreated = 0;
  let pricesPreserved = 0;
  let productsPublished = 0;

  for (const item of manifest.products) {
    const productResult = await client.query(
      `SELECT p.id, p.status, p.category_id, c.slug AS category_slug, c.is_active AS category_active
       FROM products p
       INNER JOIN categories c ON c.id = p.category_id
       WHERE p.slug = $1
       FOR UPDATE OF p`,
      [item.slug],
    );
    const product = productResult.rows[0];
    if (!product) throw new Error(`Product ${item.slug} is missing. No changes were committed.`);
    if (product.category_slug !== item.categorySlug || !product.category_active) {
      throw new Error(`Category for ${item.slug} does not match the active draft manifest. No changes were committed.`);
    }
    if (product.status === "archived") {
      throw new Error(`Archived product ${item.slug} cannot be published. No changes were committed.`);
    }

    const mediaResult = await client.query(
      `SELECT id
       FROM product_media
       WHERE product_id = $1
       ORDER BY is_primary DESC, sort_order ASC
       LIMIT 1`,
      [product.id],
    );
    if (!mediaResult.rowCount) {
      throw new Error(`Product ${item.slug} has no image. No changes were committed.`);
    }

    const displayName = TEST_NAMES[item.slug];
    await client.query(
      `UPDATE products
       SET name = $2,
           description = $3,
           updated_at = NOW()
       WHERE id = $1`,
      [product.id, displayName, getTestDescription(item, displayName)],
    );

    const existingRows = await client.query(
      `SELECT id, sku, option_values
       FROM product_variants
       WHERE product_id = $1
       ORDER BY created_at ASC
       FOR UPDATE`,
      [product.id],
    );

    const desired = getDesiredVariants(item);
    const current = new Map();
    for (const row of existingRows.rows) {
      const values = { ...row.option_values };
      if (!values.size) {
        values.size = getDefaultSize(item);
        await client.query(
          `UPDATE product_variants
           SET option_values = $2::jsonb,
               sku = COALESCE(sku, $3),
               updated_at = NOW()
           WHERE id = $1`,
          [row.id, JSON.stringify(values), buildTestSku(item.slug, `EX-${row.id.replaceAll("-", "").slice(0, 10).toUpperCase()}`)],
        );
        variantsUpdated += 1;
      } else if (!row.sku) {
        await client.query(
          `UPDATE product_variants
           SET sku = $2, updated_at = NOW()
           WHERE id = $1`,
          [row.id, buildTestSku(item.slug, `EX-${row.id.replaceAll("-", "").slice(0, 10).toUpperCase()}`)],
        );
        variantsUpdated += 1;
      }
      current.set(optionKey(values), row.id);
    }

    let sequence = 0;
    for (const values of desired) {
      const key = optionKey(values);
      if (!current.has(key)) {
        sequence += 1;
        const sku = buildTestSku(item.slug, String(sequence).padStart(2, "0"));
        const inserted = await client.query(
          `INSERT INTO product_variants (product_id, sku, option_values, is_active)
           VALUES ($1, $2, $3::jsonb, true)
           RETURNING id`,
          [product.id, sku, JSON.stringify(values)],
        );
        current.set(key, inserted.rows[0].id);
        variantsCreated += 1;
      }
    }

    const allVariants = await client.query(
      `SELECT id
       FROM product_variants
       WHERE product_id = $1 AND is_active = true
       ORDER BY created_at ASC`,
      [product.id],
    );
    if (!allVariants.rowCount) {
      throw new Error(`No active variants were prepared for ${item.slug}. No changes were committed.`);
    }

    const priceNgn = getSamplePriceNgn(item);
    for (const variant of allVariants.rows) {
      const entry = await client.query(
        `INSERT INTO market_price_entries
          (price_list_id, variant_id, amount_minor, compare_at_minor)
         VALUES ($1, $2, $3, NULL)
         ON CONFLICT (price_list_id, variant_id) DO NOTHING
         RETURNING id`,
        [priceList.id, variant.id, priceNgn * 100],
      );
      if (entry.rowCount) {
        pricesCreated += 1;
        await client.query(
          `INSERT INTO price_change_history
            (price_entry_id, price_list_id, variant_id, currency_code,
             previous_amount_minor, new_amount_minor, previous_compare_at_minor, new_compare_at_minor)
           VALUES ($1, $2, $3, 'NGN', NULL, $4, NULL, NULL)`,
          [entry.rows[0].id, priceList.id, variant.id, priceNgn * 100],
        );
      } else {
        pricesPreserved += 1;
      }
    }

    const readiness = await client.query(
      `SELECT
         c.is_active AS category_active,
         EXISTS (SELECT 1 FROM product_media pm WHERE pm.product_id = p.id) AS has_media,
         COUNT(v.id) FILTER (WHERE v.is_active = true)::int AS active_variants,
         COUNT(v.id) FILTER (
           WHERE v.is_active = true AND mpe.id IS NOT NULL
         )::int AS priced_active_variants
       FROM products p
       INNER JOIN categories c ON c.id = p.category_id
       LEFT JOIN product_variants v ON v.product_id = p.id
       LEFT JOIN market_price_entries mpe
         ON mpe.variant_id = v.id AND mpe.price_list_id = $2
       WHERE p.id = $1
       GROUP BY p.id, c.is_active`,
      [product.id, priceList.id],
    );
    const ready = readiness.rows[0];
    if (
      !ready
      || !ready.category_active
      || !ready.has_media
      || ready.active_variants < 1
      || ready.active_variants !== ready.priced_active_variants
    ) {
      throw new Error(`Publication readiness failed for ${item.slug}. No changes were committed.`);
    }

    await client.query(
      `UPDATE products
       SET status = 'active', updated_at = NOW()
       WHERE id = $1`,
      [product.id],
    );
    productsPublished += 1;
  }

  await client.query("COMMIT");
  process.stdout.write(
    [
      "Shopera Vitrine LOCAL TEST DATA seeded and published successfully.",
      `  Test products published: ${productsPublished}`,
      `  New active variants created: ${variantsCreated}`,
      `  Existing variants completed with test options/SKUs: ${variantsUpdated}`,
      `  Sample NGN prices created: ${pricesCreated}`,
      `  Existing prices preserved: ${pricesPreserved}`,
      "  Product copy: clearly labelled TEST LISTING — LOCAL SHOPERA DEMO ONLY.",
      "  Variants: footwear EU 36–42; category-appropriate One Size, ring and belt options.",
      "  Every active variant: verified to have an active default NGN price.",
      "  Product images: existing linked images retained.",
      "  Inventory quantities: unchanged (no stock was fabricated).",
      "  Brands: left unassigned; no authenticity claims added.",
      "  Database: loopback shopera_dev only.",
      "  Staging / production: untouched.",
    ].join("\n") + "\n",
  );
} catch (error) {
  if (client) {
    try {
      await client.query("ROLLBACK");
    } catch {
      // Preserve the original failure.
    }
  }
  throw error;
} finally {
  if (client) client.release();
  await pool.end();
}
