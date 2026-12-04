import { z } from "zod";

export const stockMovementTypes = [
  "opening_balance",
  "purchase_receipt",
  "sale",
  "reservation",
  "reservation_release",
  "adjustment",
  "write_off",
  "customer_return_restock",
] as const;

export const stockMovementInputSchema = z.object({
  variantId: z.uuid(),
  stockLocationId: z.uuid(),
  movementType: z.enum(stockMovementTypes),
  onHandDelta: z.number().int().default(0),
  reservedDelta: z.number().int().default(0),
  reason: z.string().trim().max(2000).nullable().optional(),
  reference: z.string().trim().max(120).nullable().optional(),
  idempotencyKey: z.string().trim().min(1).max(160).nullable().optional(),
}).superRefine((movement, context) => {
  const { movementType, onHandDelta, reservedDelta } = movement;
  const invalid =
    (movementType === "opening_balance" || movementType === "purchase_receipt" ||
      movementType === "customer_return_restock")
      ? onHandDelta <= 0 || reservedDelta !== 0
      : movementType === "sale"
        ? onHandDelta >= 0 || reservedDelta > 0 || reservedDelta < onHandDelta
        : movementType === "reservation"
          ? onHandDelta !== 0 || reservedDelta <= 0
          : movementType === "reservation_release"
            ? onHandDelta !== 0 || reservedDelta >= 0
            : movementType === "adjustment"
              ? onHandDelta === 0 || reservedDelta !== 0
              : onHandDelta >= 0 || reservedDelta !== 0;

  if (onHandDelta === 0 && reservedDelta === 0) {
    context.addIssue({
      code: "custom",
      path: ["onHandDelta"],
      message: "A stock movement must change on-hand or reserved quantity",
    });
  } else if (invalid) {
    context.addIssue({
      code: "custom",
      path: ["movementType"],
      message: "The quantity changes do not match this movement type",
    });
  }
});

export type StockMovementInput = z.infer<typeof stockMovementInputSchema>;

export interface InventoryQuantity {
  onHand: number;
  reserved: number;
}

export interface InventoryDelta {
  onHandDelta: number;
  reservedDelta: number;
}

export interface InventoryBalance extends InventoryQuantity {
  available: number;
}

export function calculateInventoryBalance(
  current: InventoryQuantity,
  delta: InventoryDelta,
): InventoryBalance {
  const onHand = current.onHand + delta.onHandDelta;
  const reserved = current.reserved + delta.reservedDelta;

  if (!Number.isSafeInteger(onHand) || !Number.isSafeInteger(reserved)) {
    throw new Error("Inventory quantities must remain safe integers");
  }
  if (onHand < 0) {
    throw new Error("A stock movement cannot make on-hand quantity negative");
  }
  if (reserved < 0) {
    throw new Error("A stock movement cannot make reserved quantity negative");
  }
  if (reserved > onHand) {
    throw new Error("Reserved quantity cannot exceed on-hand quantity");
  }

  return { onHand, reserved, available: onHand - reserved };
}


export const stockLocationInputSchema = z.object({
  code: z.string().trim().toUpperCase().min(2).max(32)
    .regex(/^[A-Z0-9][A-Z0-9_-]*$/, "Use uppercase letters, numbers, underscores or hyphens"),
  name: z.string().trim().min(1).max(120),
  description: z.string().trim().max(2000).nullable().optional(),
  isActive: z.boolean().default(true),
  isDefault: z.boolean().default(false),
});

export type StockLocationInput = z.infer<typeof stockLocationInputSchema>;
