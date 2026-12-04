import { and, eq } from "drizzle-orm";
import { db } from "@/shared/database/client";
import { inventoryLevels, stockMovements } from "@/shared/database/schema";
import {
  calculateInventoryBalance,
  stockMovementInputSchema,
  type StockMovementInput,
} from "../validation/stock-movement";

/**
 * Records a stock change and updates its balance atomically.
 * Movement rows are append-only: historical rows are never updated or deleted.
 */
export async function recordStockMovement(input: StockMovementInput) {
  const movement = stockMovementInputSchema.parse(input);

  return db.transaction(async (transaction) => {
    if (movement.idempotencyKey) {
      const [existing] = await transaction
        .select()
        .from(stockMovements)
        .where(eq(stockMovements.idempotencyKey, movement.idempotencyKey))
        .limit(1);

      if (existing) {
        const sameRequest =
          existing.variantId === movement.variantId &&
          existing.stockLocationId === movement.stockLocationId &&
          existing.movementType === movement.movementType &&
          existing.onHandDelta === movement.onHandDelta &&
          existing.reservedDelta === movement.reservedDelta &&
          existing.reason === (movement.reason ?? null) &&
          existing.reference === (movement.reference ?? null);

        if (!sameRequest) {
          throw new Error("This idempotency key was already used for a different stock movement");
        }

        const [currentLevel] = await transaction
          .select()
          .from(inventoryLevels)
          .where(and(
            eq(inventoryLevels.variantId, movement.variantId),
            eq(inventoryLevels.stockLocationId, movement.stockLocationId),
          ))
          .limit(1);

        return { movement: existing, inventory: currentLevel ?? null, duplicate: true };
      }
    }

    await transaction
      .insert(inventoryLevels)
      .values({
        variantId: movement.variantId,
        stockLocationId: movement.stockLocationId,
      })
      .onConflictDoNothing();

    const [current] = await transaction
      .select()
      .from(inventoryLevels)
      .where(and(
        eq(inventoryLevels.variantId, movement.variantId),
        eq(inventoryLevels.stockLocationId, movement.stockLocationId),
      ))
      .for("update")
      .limit(1);

    if (!current) {
      throw new Error("Inventory balance could not be initialized");
    }

    const next = calculateInventoryBalance(current, movement);

    const [updated] = await transaction
      .update(inventoryLevels)
      .set({
        onHand: next.onHand,
        reserved: next.reserved,
        updatedAt: new Date(),
      })
      .where(eq(inventoryLevels.id, current.id))
      .returning();

    if (!updated) {
      throw new Error("Inventory balance could not be updated");
    }

    const [createdMovement] = await transaction
      .insert(stockMovements)
      .values({
        variantId: movement.variantId,
        stockLocationId: movement.stockLocationId,
        movementType: movement.movementType,
        onHandDelta: movement.onHandDelta,
        reservedDelta: movement.reservedDelta,
        reason: movement.reason ?? null,
        reference: movement.reference ?? null,
        idempotencyKey: movement.idempotencyKey ?? null,
      })
      .returning();

    if (!createdMovement) {
      throw new Error("Stock movement could not be recorded");
    }

    return { movement: createdMovement, inventory: updated, duplicate: false };
  });
}
