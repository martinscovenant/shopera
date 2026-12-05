import type { PoolClient } from "pg";

/**
 * Checkout reservation boundary for the inventory module.
 * Call inside the order transaction so order and stock rows commit together.
 */
export async function reserveInventoryForOrder(
  client: PoolClient,
  input: {
    orderId: string;
    orderNumber: string;
    stockLocationId: string;
    items: Array<{ variantId: string; productName: string; quantity: number }>;
  },
) {
  const sorted = [...input.items].sort((a, b) => a.variantId.localeCompare(b.variantId));

  // Lock every balance in a stable order before changing any reservation.
  for (const item of sorted) {
    const result = await client.query<{ on_hand: number; reserved: number }>(
      `SELECT on_hand, reserved FROM public.inventory_levels
       WHERE variant_id = $1 AND stock_location_id = $2 FOR UPDATE`,
      [item.variantId, input.stockLocationId],
    );
    if (!result.rowCount) {
      throw new Error(`There is no stock recorded for ${item.productName} yet.`);
    }
    const row = result.rows[0];
    if (row.on_hand - row.reserved < item.quantity) {
      throw new Error(`There is not enough available stock for ${item.productName}.`);
    }
  }

  for (const item of sorted) {
    const updated = await client.query(
      `UPDATE public.inventory_levels
       SET reserved = reserved + $3, updated_at = now()
       WHERE variant_id = $1 AND stock_location_id = $2
         AND on_hand - reserved >= $3
       RETURNING id`,
      [item.variantId, input.stockLocationId, item.quantity],
    );
    if (updated.rowCount !== 1) {
      throw new Error(`Stock availability changed while reserving ${item.productName}. Please try again.`);
    }

    await client.query(
      `INSERT INTO public.stock_movements
        (variant_id, stock_location_id, movement_type, on_hand_delta, reserved_delta,
         reason, reference, idempotency_key)
       VALUES ($1, $2, 'reservation', 0, $3, 'Customer checkout reservation', $4, $5)`,
      [
        item.variantId,
        input.stockLocationId,
        item.quantity,
        input.orderNumber,
        `shopera:reserve:${input.orderId}:${item.variantId}`,
      ],
    );
  }
}

export async function releaseOrderInventoryReservations(
  client: PoolClient,
  orderId: string,
  reason: string,
) {
  const lines = await client.query<{
    variant_id: string;
    stock_location_id: string;
    quantity: number;
  }>(
    "SELECT variant_id, stock_location_id, quantity FROM public.order_items WHERE order_id = $1 ORDER BY variant_id",
    [orderId],
  );

  for (const line of lines.rows) {
    const updated = await client.query(
      `UPDATE public.inventory_levels
       SET reserved = reserved - $3, updated_at = now()
       WHERE variant_id = $1 AND stock_location_id = $2 AND reserved >= $3
       RETURNING id`,
      [line.variant_id, line.stock_location_id, line.quantity],
    );
    if (updated.rowCount !== 1) {
      throw new Error("A pending order reservation could not be safely released.");
    }

    await client.query(
      `INSERT INTO public.stock_movements
        (variant_id, stock_location_id, movement_type, on_hand_delta, reserved_delta, reason, reference, idempotency_key)
       VALUES ($1, $2, 'reservation_release', 0, $3, $4, $5, $6)
       ON CONFLICT (idempotency_key) WHERE idempotency_key IS NOT NULL DO NOTHING`,
      [
        line.variant_id,
        line.stock_location_id,
        -line.quantity,
        reason,
        orderId,
        `shopera:release:${orderId}:${line.variant_id}`,
      ],
    );
  }
}

export async function commitOrderInventorySale(
  client: PoolClient,
  orderId: string,
  paymentReference: string,
) {
  const lines = await client.query<{
    variant_id: string;
    stock_location_id: string;
    quantity: number;
  }>(
    "SELECT variant_id, stock_location_id, quantity FROM public.order_items WHERE order_id = $1 ORDER BY variant_id",
    [orderId],
  );

  for (const line of lines.rows) {
    const updated = await client.query(
      `UPDATE public.inventory_levels
       SET on_hand = on_hand - $3, reserved = reserved - $3, updated_at = now()
       WHERE variant_id = $1 AND stock_location_id = $2
         AND on_hand >= $3 AND reserved >= $3
       RETURNING id`,
      [line.variant_id, line.stock_location_id, line.quantity],
    );
    if (updated.rowCount !== 1) {
      throw new Error("The reserved stock could not be safely committed to this paid order.");
    }

    await client.query(
      `INSERT INTO public.stock_movements
        (variant_id, stock_location_id, movement_type, on_hand_delta, reserved_delta,
         reason, reference, idempotency_key)
       VALUES ($1, $2, 'sale', $3, $3, 'Paid customer order', $4, $5)`,
      [
        line.variant_id,
        line.stock_location_id,
        -line.quantity,
        paymentReference,
        `shopera:sale:${orderId}:${line.variant_id}`,
      ],
    );
  }
}
