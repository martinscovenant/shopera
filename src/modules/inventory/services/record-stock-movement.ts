import { and, eq } from "drizzle-orm";
import { db } from "@/shared/database/client";
import { inventoryLevels, stockMovements } from "@/shared/database/schema";
import {
  calculateInventoryBalance,
  stockMovementInputSchema,
  type StockMovementInput,
} from "../validation/stock-movement";
import { stockMovementRequestMatches } from "./stock-movement-idempotency";

/**
 * Records a stock change and updates its balance atomically.
 * Movement rows are treated as append-only here; the database trigger migration is still pending.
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
        if (!stockMovementRequestMatches(existing, movement)) {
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

    // Claim the idempotency key before changing the balance. If a concurrent
    // transaction already claimed it, this insert waits for that transaction
    // and returns no row without aborting the current transaction.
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
      .onConflictDoNothing()
      .returning();

    if (!createdMovement) {
      if (!movement.idempotencyKey) {
        throw new Error("Stock movement could not be recorded");
      }

      const [existing] = await transaction
        .select()
        .from(stockMovements)
        .where(eq(stockMovements.idempotencyKey, movement.idempotencyKey))
        .limit(1);

      if (!existing) {
        throw new Error("The stock movement conflicted with an unexpected unique constraint");
      }
      if (!stockMovementRequestMatches(existing, movement)) {
        throw new Error("This idempotency key was already used for a different stock movement");
      }

      return { movement: existing, inventory: current, duplicate: true };
    }

    // Any balance validation or update failure rolls back the movement insert.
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

    return { movement: createdMovement, inventory: updated, duplicate: false };
  });
}
