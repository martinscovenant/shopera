import type { StockMovementInput } from "../validation/stock-movement";

type ExistingStockMovement = {
  variantId: string;
  stockLocationId: string;
  movementType: StockMovementInput["movementType"];
  onHandDelta: number;
  reservedDelta: number;
  reason: string | null;
  reference: string | null;
};

export function stockMovementRequestMatches(
  existing: ExistingStockMovement,
  request: StockMovementInput,
): boolean {
  return existing.variantId === request.variantId &&
    existing.stockLocationId === request.stockLocationId &&
    existing.movementType === request.movementType &&
    existing.onHandDelta === request.onHandDelta &&
    existing.reservedDelta === request.reservedDelta &&
    existing.reason === (request.reason ?? null) &&
    existing.reference === (request.reference ?? null);
}
