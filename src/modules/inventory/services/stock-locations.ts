import { and, asc, desc, eq, ne, sql } from "drizzle-orm";
import { db } from "@/shared/database/client";
import {
  inventoryLevels,
  productVariants,
  products,
  stockLocations,
  stockMovements,
} from "@/shared/database/schema";
import { stockLocationInputSchema } from "../validation/stock-movement";
import { resolveStockLocationDefault } from "./stock-location-defaults";

export async function createStockLocation(input: unknown) {
  const values = stockLocationInputSchema.parse(input);

  return db.transaction(async (transaction) => {
    // Serialize default selection so simultaneous first-location requests
    // cannot both observe an empty or default-less table.
    await transaction.execute(
      sql.raw("select pg_advisory_xact_lock(1, hashtext('shopera.stock_locations.default'))"),
    );

    const [existingDefault] = await transaction
      .select({ id: stockLocations.id })
      .from(stockLocations)
      .where(eq(stockLocations.isDefault, true))
      .limit(1);

    const isDefault = resolveStockLocationDefault(values.isDefault, Boolean(existingDefault));

    if (isDefault && existingDefault) {
      await transaction
        .update(stockLocations)
        .set({ isDefault: false, updatedAt: new Date() })
        .where(eq(stockLocations.isDefault, true));
    }

    const [location] = await transaction
      .insert(stockLocations)
      .values({ ...values, isDefault })
      .returning();

    return location;
  });
}

export async function listActiveStockLocations() {
  return db
    .select()
    .from(stockLocations)
    .where(eq(stockLocations.isActive, true))
    .orderBy(asc(stockLocations.name));
}

export async function listInventoryOverview() {
  const rows = await db
    .select({
      inventoryLevelId: inventoryLevels.id,
      variantId: productVariants.id,
      sku: productVariants.sku,
      optionValues: productVariants.optionValues,
      productName: products.name,
      productSlug: products.slug,
      locationId: stockLocations.id,
      locationName: stockLocations.name,
      locationCode: stockLocations.code,
      onHand: inventoryLevels.onHand,
      reserved: inventoryLevels.reserved,
      reorderPoint: inventoryLevels.reorderPoint,
      updatedAt: inventoryLevels.updatedAt,
    })
    .from(inventoryLevels)
    .innerJoin(productVariants, eq(inventoryLevels.variantId, productVariants.id))
    .innerJoin(products, eq(productVariants.productId, products.id))
    .innerJoin(stockLocations, eq(inventoryLevels.stockLocationId, stockLocations.id))
    .orderBy(asc(products.name), asc(stockLocations.name));

  return rows.map((row) => ({
    ...row,
    available: row.onHand - row.reserved,
    isLowStock: row.onHand - row.reserved <= row.reorderPoint,
  }));
}

export async function updateReorderPoint(inventoryLevelId: string, reorderPoint: number) {
  if (!Number.isSafeInteger(reorderPoint) || reorderPoint < 0) {
    throw new Error("Reorder point must be a non-negative whole number");
  }

  const [updated] = await db
    .update(inventoryLevels)
    .set({ reorderPoint, updatedAt: new Date() })
    .where(eq(inventoryLevels.id, inventoryLevelId))
    .returning();

  if (!updated) throw new Error("Inventory level not found");
  return updated;
}

export async function listActiveVariantsForStock() {
  return db
    .select({
      id: productVariants.id,
      productName: products.name,
      sku: productVariants.sku,
      optionValues: productVariants.optionValues,
    })
    .from(productVariants)
    .innerJoin(products, eq(productVariants.productId, products.id))
    .where(and(
      eq(productVariants.isActive, true),
      ne(products.status, "archived"),
    ))
    .orderBy(asc(products.name), asc(productVariants.sku));
}

export async function listRecentStockMovements() {
  return db
    .select({
      id: stockMovements.id,
      movementType: stockMovements.movementType,
      onHandDelta: stockMovements.onHandDelta,
      reservedDelta: stockMovements.reservedDelta,
      reason: stockMovements.reason,
      reference: stockMovements.reference,
      createdAt: stockMovements.createdAt,
      productName: products.name,
      sku: productVariants.sku,
      locationName: stockLocations.name,
    })
    .from(stockMovements)
    .innerJoin(productVariants, eq(stockMovements.variantId, productVariants.id))
    .innerJoin(products, eq(productVariants.productId, products.id))
    .innerJoin(stockLocations, eq(stockMovements.stockLocationId, stockLocations.id))
    .orderBy(desc(stockMovements.createdAt))
    .limit(30);
}
