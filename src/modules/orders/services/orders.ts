import {
  createCipheriv,
  createDecipheriv,
  createHash,
  randomBytes,
  randomUUID,
  timingSafeEqual,
} from "node:crypto";
import { pool } from "@/shared/database/client";
import { env } from "@/shared/config/env";
import type { CheckoutRequest } from "@/modules/checkout/validation/checkout";
import type { StorefrontMarketSelection } from "@/modules/markets/services/markets";
import {
  commitOrderInventorySale,
  releaseOrderInventoryReservations,
  reserveInventoryForOrder,
} from "@/modules/inventory/services/order-reservations";

function hashToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

function encryptionKey() {
  return createHash("sha256").update(env.SESSION_SECRET).digest();
}

function encryptToken(token: string) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", encryptionKey(), iv);
  const encrypted = Buffer.concat([cipher.update(token, "utf8"), cipher.final()]);
  return [iv.toString("base64url"), cipher.getAuthTag().toString("base64url"), encrypted.toString("base64url")].join(".");
}

function decryptToken(value: string) {
  const [ivPart, tagPart, contentPart] = value.split(".");
  if (!ivPart || !tagPart || !contentPart) throw new Error("Stored order access token is invalid");
  const decipher = createDecipheriv("aes-256-gcm", encryptionKey(), Buffer.from(ivPart, "base64url"));
  decipher.setAuthTag(Buffer.from(tagPart, "base64url"));
  return Buffer.concat([
    decipher.update(Buffer.from(contentPart, "base64url")),
    decipher.final(),
  ]).toString("utf8");
}

export function orderAccessCookieName(orderNumber: string) {
  return `shopera_order_${orderNumber.replace(/[^a-zA-Z0-9]/g, "_").toLowerCase()}`;
}

export function orderAccessTokenMatches(token: string, storedHash: string) {
  const actual = Buffer.from(hashToken(token), "hex");
  const expected = Buffer.from(storedHash, "hex");
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

export const checkoutAccessCookie = {
  name: orderAccessCookieName,
  maxAgeSeconds: 60 * 60 * 24 * 30,
};

function deliveryFeeMinor() {
  const raw = env.SHOPERA_DEFAULT_DELIVERY_FEE_NGN_MINOR;
  if (raw === undefined) {
    throw new Error("Checkout is not configured yet: set the Nigeria delivery fee before accepting orders.");
  }
  const amount = Number(raw);
  if (!Number.isSafeInteger(amount) || amount < 0) {
    throw new Error("The configured delivery fee is invalid.");
  }
  return amount;
}

function canonicalItems(request: CheckoutRequest) {
  const quantities = new Map<string, number>();
  for (const item of request.items) {
    quantities.set(item.variantId, (quantities.get(item.variantId) ?? 0) + item.quantity);
  }
  return [...quantities.entries()]
    .map(([variantId, quantity]) => ({ variantId, quantity }))
    .sort((a, b) => a.variantId.localeCompare(b.variantId));
}

function requestHash(request: CheckoutRequest) {
  return createHash("sha256").update(JSON.stringify({
    marketCode: request.marketCode,
    currencyCode: request.currencyCode,
    customer: request.customer,
    delivery: request.delivery,
    items: canonicalItems(request),
  })).digest("hex");
}

type PricedVariant = {
  variant_id: string;
  product_id: string;
  product_name: string;
  product_slug: string;
  sku: string | null;
  option_values: Record<string, string>;
  image_url: string;
  image_alt: string | null;
  amount_minor: string;
};

export interface CreatedCheckoutOrder {
  id: string;
  orderNumber: string;
  accessToken: string;
  paymentReference: string;
  currencyCode: string;
  totalMinor: number;
  authorizationUrl: string | null;
  existing: boolean;
}

export async function createAndReserveCheckoutOrder(
  request: CheckoutRequest,
  market: StorefrontMarketSelection,
): Promise<CreatedCheckoutOrder> {
  if (market.code !== "NG" || market.currencyCode !== "NGN" ||
      request.marketCode !== market.code || request.currencyCode !== market.currencyCode) {
    throw new Error("Online checkout is currently available for the Nigeria market in NGN only.");
  }
  const deliveryAmount = deliveryFeeMinor();
  const digest = requestHash(request);
  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    const prior = await client.query<{
      id: string;
      order_number: string;
      payment_reference: string;
      currency_code: string;
      total_minor: string;
      status: string;
      checkout_request_hash: string;
      access_token_encrypted: string;
      payment_authorization_url: string | null;
    }>(
      `SELECT id, order_number, payment_reference, currency_code, total_minor::text,
              status, checkout_request_hash, access_token_encrypted, payment_authorization_url
       FROM public.orders WHERE checkout_idempotency_key = $1 FOR UPDATE`,
      [request.idempotencyKey],
    );

    if (prior.rowCount) {
      const order = prior.rows[0];
      if (order.checkout_request_hash !== digest) {
        throw new Error("This checkout key was already used for a different order. Refresh checkout and try again.");
      }
      if (order.status !== "pending_payment") {
        throw new Error("This checkout has already been completed or expired. Start a new checkout.");
      }
      const existingOrder: CreatedCheckoutOrder = {
        id: order.id,
        orderNumber: order.order_number,
        accessToken: decryptToken(order.access_token_encrypted),
        paymentReference: order.payment_reference,
        currencyCode: order.currency_code.trim(),
        totalMinor: Number(order.total_minor),
        authorizationUrl: order.payment_authorization_url,
        existing: true,
      };
      await client.query("COMMIT");
      return existingOrder;
    }

    const marketResult = await client.query<{
      id: string;
      code: string;
      currency_code: string;
      minor_unit: number;
    }>(
      `SELECT m.id, m.code, c.code AS currency_code, c.minor_unit
       FROM public.markets m
       INNER JOIN public.market_currencies mc
         ON mc.market_id = m.id AND mc.currency_code = m.default_currency_code
       INNER JOIN public.currencies c ON c.code = mc.currency_code
       WHERE m.id = $1 AND m.code = $2 AND c.code = $3
         AND m.is_active = true AND mc.is_enabled = true AND c.is_active = true`,
      [market.id, market.code, market.currencyCode],
    );
    if (marketResult.rowCount !== 1) {
      throw new Error("The selected market or currency is no longer active.");
    }
    const selectedMarket = marketResult.rows[0];

    const priceListResult = await client.query<{ id: string }>(
      `SELECT id FROM public.market_price_lists
       WHERE market_id = $1 AND currency_code = $2
         AND is_default = true AND is_active = true LIMIT 1`,
      [selectedMarket.id, selectedMarket.currency_code],
    );
    if (priceListResult.rowCount !== 1) {
      throw new Error("This market has no active default price list.");
    }

    const items = canonicalItems(request);
    const variants = await client.query<PricedVariant>(
      `SELECT pv.id AS variant_id, p.id AS product_id,
              p.name AS product_name, p.slug AS product_slug,
              pv.sku, pv.option_values, media.url AS image_url,
              media.alt_text AS image_alt, mpe.amount_minor::text AS amount_minor
       FROM public.product_variants pv
       INNER JOIN public.products p ON p.id = pv.product_id
       INNER JOIN public.categories cat ON cat.id = p.category_id
       INNER JOIN public.market_price_entries mpe
         ON mpe.variant_id = pv.id AND mpe.price_list_id = $2
       INNER JOIN LATERAL (
         SELECT url, alt_text FROM public.product_media
         WHERE product_id = p.id
         ORDER BY is_primary DESC, sort_order ASC, created_at ASC
         LIMIT 1
       ) media ON true
       WHERE pv.id = ANY($1::uuid[])
         AND pv.is_active = true AND p.status = 'active' AND cat.is_active = true
       ORDER BY pv.id`,
      [items.map((item) => item.variantId), priceListResult.rows[0].id],
    );
    if (variants.rowCount !== items.length) {
      throw new Error("One or more bag items are no longer available at the selected market price.");
    }

    const variantById = new Map(variants.rows.map((item) => [item.variant_id, item]));
    let subtotal = 0;
    const pricedItems = items.map((item) => {
      const variant = variantById.get(item.variantId);
      if (!variant) throw new Error("A selected product is no longer available.");
      const unitPrice = Number(variant.amount_minor);
      const lineTotal = unitPrice * item.quantity;
      if (!Number.isSafeInteger(unitPrice) || unitPrice < 0 || !Number.isSafeInteger(lineTotal)) {
        throw new Error("A product price is outside the supported amount range.");
      }
      subtotal += lineTotal;
      if (!Number.isSafeInteger(subtotal)) throw new Error("The order total is too large.");
      return { ...item, variant, unitPrice, lineTotal };
    });

    const stockLocation = await client.query<{ id: string }>(
      "SELECT id FROM public.stock_locations WHERE is_active = true AND is_default = true LIMIT 1",
    );
    if (stockLocation.rowCount !== 1) {
      throw new Error("Checkout is unavailable until an active default stock location is configured.");
    }
    const stockLocationId = stockLocation.rows[0].id;

    const total = subtotal + deliveryAmount;
    if (!Number.isSafeInteger(total)) throw new Error("The order total is too large.");

    const orderId = randomUUID();
    const orderNumber = `SH-${new Date().toISOString().slice(0, 10).replaceAll("-", "")}-${randomBytes(3).toString("hex").toUpperCase()}`;
    const paymentReference = `SH-${Date.now()}-${randomBytes(6).toString("hex")}`;
    const accessToken = randomBytes(32).toString("base64url");

    await client.query(
      `INSERT INTO public.orders (
        id, order_number, customer_name, customer_email, customer_phone,
        market_id, market_code, currency_code, minor_unit,
        subtotal_minor, delivery_fee_minor, total_minor,
        payment_provider, payment_reference, checkout_idempotency_key,
        checkout_request_hash, access_token_hash, access_token_encrypted,
        delivery_address_line1, delivery_address_line2, delivery_city,
        delivery_state, delivery_postal_code, delivery_country_code, delivery_notes,
        checkout_expires_at
      ) VALUES (
        $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12,
        'paystack', $13, $14, $15, $16, $17, $18, $19, $20, $21, $22, 'NG', $23,
        now() + interval '20 minutes'
      )`,
      [
        orderId, orderNumber, request.customer.name, request.customer.email.toLowerCase(),
        request.customer.phone, selectedMarket.id, selectedMarket.code, selectedMarket.currency_code,
        selectedMarket.minor_unit, subtotal, deliveryAmount, total, paymentReference,
        request.idempotencyKey, digest, hashToken(accessToken), encryptToken(accessToken),
        request.delivery.addressLine1, request.delivery.addressLine2 || null,
        request.delivery.city, request.delivery.state, request.delivery.postalCode || null,
        request.delivery.notes || null,
      ],
    );

    for (const item of pricedItems) {
      await client.query(
        `INSERT INTO public.order_items (
          order_id, product_id, variant_id, stock_location_id,
          product_name, product_slug, sku, option_values, image_url, image_alt,
          quantity, unit_price_minor, line_total_minor
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8::jsonb, $9, $10, $11, $12, $13)`,
        [
          orderId, item.variant.product_id, item.variantId, stockLocationId,
          item.variant.product_name, item.variant.product_slug, item.variant.sku,
          JSON.stringify(item.variant.option_values ?? {}), item.variant.image_url,
          item.variant.image_alt, item.quantity, item.unitPrice, item.lineTotal,
        ],
      );
    }

    await reserveInventoryForOrder(client, {
      orderId,
      orderNumber,
      stockLocationId,
      items: pricedItems.map((item) => ({
        variantId: item.variantId,
        productName: item.variant.product_name,
        quantity: item.quantity,
      })),
    });

    await client.query("COMMIT");
    return {
      id: orderId,
      orderNumber,
      accessToken,
      paymentReference,
      currencyCode: selectedMarket.currency_code.trim(),
      totalMinor: total,
      authorizationUrl: null,
      existing: false,
    };
  } catch (error) {
    await client.query("ROLLBACK").catch(() => undefined);
    if ((error as { code?: string }).code === "23505") {
      throw new Error("This checkout has already been submitted. Retry using the same checkout session.");
    }
    throw error;
  } finally {
    client.release();
  }
}

export async function savePaymentAuthorizationUrl(orderId: string, url: string) {
  await pool.query(
    `UPDATE public.orders SET payment_authorization_url = $2, updated_at = now()
     WHERE id = $1 AND status = 'pending_payment'`,
    [orderId, url],
  );
}

export async function releasePendingOrder(orderId: string, reason: string) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const result = await client.query<{ id: string; status: string }>(
      "SELECT id, status FROM public.orders WHERE id = $1 FOR UPDATE",
      [orderId],
    );
    if (result.rowCount && result.rows[0].status === "pending_payment") {
      await releaseOrderInventoryReservations(client, orderId, reason);
      await client.query(
        `UPDATE public.orders SET status = 'payment_failed', payment_status = 'failed', updated_at = now()
         WHERE id = $1`,
        [orderId],
      );
    }
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK").catch(() => undefined);
    throw error;
  } finally {
    client.release();
  }
}

export async function findOrderByPaymentReference(reference: string) {
  const result = await pool.query<{ id: string; order_number: string }>(
    "SELECT id, order_number FROM public.orders WHERE payment_reference = $1 LIMIT 1",
    [reference],
  );
  return result.rows[0] ?? null;
}

export async function processPaystackVerification(input: {
  reference: string;
  status: string;
  amount: number;
  requestedAmount: number;
  fees: number;
  currency: string;
}) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const result = await client.query<{
      id: string;
      status: string;
      payment_status: string;
      total_minor: string;
      currency_code: string;
      checkout_expires_at: Date;
    }>(
      `SELECT id, status, payment_status, total_minor::text, currency_code, checkout_expires_at
       FROM public.orders WHERE payment_reference = $1 FOR UPDATE`,
      [input.reference],
    );
    if (!result.rowCount) {
      await client.query("COMMIT");
      return { found: false, paid: false };
    }
    const order = result.rows[0];
    if (order.payment_status === "paid") {
      await client.query("COMMIT");
      return order.status === "refund_required"
        ? { found: true, paid: false, refundRequired: true }
        : { found: true, paid: true };
    }

    const normalizedStatus = input.status.trim().toLowerCase().slice(0, 40) || "unknown";
    const eventType = `verification.${normalizedStatus}`.slice(0, 64);
    const event = await client.query(
      `INSERT INTO public.payment_events (order_id, provider, provider_reference, event_type)
       VALUES ($1, 'paystack', $2, $3)
       ON CONFLICT (provider, provider_reference, event_type) DO NOTHING
       RETURNING id`,
      [order.id, input.reference, eventType],
    );
    if (!event.rowCount) {
      await client.query("COMMIT");
      return { found: true, paid: false };
    }

    const requestedAmountMatches = Number(order.total_minor) === input.requestedAmount;
    const feeBreakdownMatches = input.fees >= 0 &&
      input.amount === input.requestedAmount + input.fees;
    const currencyMatches = order.currency_code.trim() === input.currency.trim().toUpperCase();
    const open = order.status === "pending_payment" &&
      new Date(order.checkout_expires_at).getTime() > Date.now();

    if (normalizedStatus === "success") {
      if (requestedAmountMatches && feeBreakdownMatches && currencyMatches && open) {
        await commitOrderInventorySale(client, order.id, input.reference);
        await client.query(
          `UPDATE public.orders
           SET status = 'paid', payment_status = 'paid',
               paystack_requested_amount_minor = $2,
               paystack_fee_minor = $3,
               paystack_amount_minor = $4,
               paid_at = now(), updated_at = now()
           WHERE id = $1`,
          [order.id, input.requestedAmount, input.fees, input.amount],
        );
        await client.query("COMMIT");
        return { found: true, paid: true };
      }

      // Funds were received, but the order can no longer be safely fulfilled
      // (expired/released reservation or unexpected amount/currency). Flag for
      // an operator to reconcile/refund; never sell unreserved stock.
      if (order.status === "pending_payment") {
        await releaseOrderInventoryReservations(
          client,
          order.id,
          "Payment succeeded but the order requires manual refund reconciliation",
        );
      }
      await client.query(
        `UPDATE public.orders
         SET status = 'refund_required', payment_status = 'paid',
             paystack_requested_amount_minor = $2,
             paystack_fee_minor = $3,
             paystack_amount_minor = $4,
             paid_at = COALESCE(paid_at, now()), updated_at = now()
         WHERE id = $1`,
        [order.id, input.requestedAmount, input.fees, input.amount],
      );
      await client.query("COMMIT");
      return { found: true, paid: false, refundRequired: true };
    }

    if (["failed", "abandoned", "reversed"].includes(normalizedStatus)) {
      if (order.status === "pending_payment") {
        await releaseOrderInventoryReservations(
          client,
          order.id,
          "Paystack payment was not successful",
        );
        await client.query(
          `UPDATE public.orders
           SET status = 'payment_failed', payment_status = 'failed', updated_at = now()
           WHERE id = $1`,
          [order.id],
        );
      }
    }

    await client.query("COMMIT");
    return { found: true, paid: false };
  } catch (error) {
    await client.query("ROLLBACK").catch(() => undefined);
    throw error;
  } finally {
    client.release();
  }
}

export async function getOrderForAccessToken(orderNumber: string, accessToken: string) {
  const orderResult = await pool.query<{
    id: string;
    order_number: string;
    customer_name: string;
    currency_code: string;
    minor_unit: number;
    subtotal_minor: string;
    delivery_fee_minor: string;
    total_minor: string;
    status: string;
    payment_status: string;
    delivery_city: string;
    delivery_state: string;
    delivery_address_line1: string;
    payment_reference: string;
    paystack_requested_amount_minor: string | null;
    paystack_fee_minor: string | null;
    paystack_amount_minor: string | null;
    access_token_hash: string;
  }>(
    `SELECT id, order_number, customer_name, currency_code, minor_unit,
            subtotal_minor::text, delivery_fee_minor::text, total_minor::text,
            status, payment_status, delivery_city, delivery_state,
            delivery_address_line1, payment_reference,
            paystack_requested_amount_minor::text,
            paystack_fee_minor::text, paystack_amount_minor::text,
            access_token_hash
     FROM public.orders WHERE order_number = $1 LIMIT 1`,
    [orderNumber],
  );
  const order = orderResult.rows[0];
  if (!order || !orderAccessTokenMatches(accessToken, order.access_token_hash)) return null;

  const items = await pool.query<{
    id: string;
    product_name: string;
    product_slug: string;
    sku: string | null;
    option_values: Record<string, string>;
    image_url: string;
    quantity: number;
    unit_price_minor: string;
    line_total_minor: string;
  }>(
    `SELECT id, product_name, product_slug, sku, option_values, image_url,
            quantity, unit_price_minor::text, line_total_minor::text
     FROM public.order_items WHERE order_id = $1 ORDER BY created_at, id`,
    [order.id],
  );
  return { ...order, items: items.rows };
}

export async function expirePendingCheckouts(limit = 100) {
  const client = await pool.connect();
  let expired = 0;
  try {
    await client.query("BEGIN");
    const orders = await client.query<{ id: string }>(
      `SELECT id FROM public.orders
       WHERE status = 'pending_payment' AND checkout_expires_at <= now()
       ORDER BY checkout_expires_at ASC LIMIT $1 FOR UPDATE SKIP LOCKED`,
      [Math.max(1, Math.min(500, limit))],
    );
    for (const order of orders.rows) {
      await releaseOrderInventoryReservations(client, order.id, "Checkout reservation expired");
      await client.query(
        `UPDATE public.orders
         SET status = 'cancelled', payment_status = 'failed', updated_at = now()
         WHERE id = $1 AND status = 'pending_payment'`,
        [order.id],
      );
      expired += 1;
    }
    await client.query("COMMIT");
    return expired;
  } catch (error) {
    await client.query("ROLLBACK").catch(() => undefined);
    throw error;
  } finally {
    client.release();
  }
}
