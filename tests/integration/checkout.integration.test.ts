import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { CheckoutRequest } from "../../src/modules/checkout/validation/checkout";

function isDisposableCheckoutDatabase() {
  if (process.env.SHOPERA_RUN_CHECKOUT_INTEGRATION !== "1") return false;
  const raw = process.env.DATABASE_URL;
  if (!raw) return false;
  try {
    const url = new URL(raw);
    const database = decodeURIComponent(url.pathname.replace(/^\/+/, ""));
    return ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname)
      && /^shopera_test_/.test(database);
  } catch {
    return false;
  }
}

const shouldRun = isDisposableCheckoutDatabase();

if (process.env.SHOPERA_RUN_CHECKOUT_INTEGRATION === "1" && !shouldRun) {
  throw new Error(
    "Blocked checkout integration tests: DATABASE_URL must target a loopback shopera_test_* database. No writes were attempted.",
  );
}

describe.skipIf(!shouldRun)("checkout and order PostgreSQL integration", () => {
  let pool: (typeof import("../../src/shared/database/client"))["pool"];
  let orders: typeof import("../../src/modules/orders/services/orders");
  let market: {
    id: string;
    code: string;
    name: string;
    defaultCurrencyCode: string;
    currencyCode: string;
    currencyName: string;
    minorUnit: number;
  };
  let stockLocationId: string;

  beforeAll(async () => {
    const database = await import("../../src/shared/database/client");
    pool = database.pool;
    orders = await import("../../src/modules/orders/services/orders");

    const marketResult = await pool.query<{
      id: string;
      code: string;
      name: string;
      default_currency_code: string;
      currency_code: string;
      currency_name: string;
      minor_unit: number;
    }>(
      `SELECT m.id, m.code, m.name, m.default_currency_code,
              c.code AS currency_code, c.name AS currency_name, c.minor_unit
       FROM public.markets m
       INNER JOIN public.currencies c ON c.code = m.default_currency_code
       INNER JOIN public.market_currencies mc
         ON mc.market_id = m.id AND mc.currency_code = c.code
       WHERE m.code = 'NG' AND m.is_active = true
         AND c.code = 'NGN' AND c.is_active = true AND mc.is_enabled = true
       LIMIT 1`,
    );
    expect(marketResult.rowCount).toBe(1);
    const row = marketResult.rows[0];
    market = {
      id: row.id,
      code: row.code,
      name: row.name,
      defaultCurrencyCode: row.default_currency_code.trim(),
      currencyCode: row.currency_code.trim(),
      currencyName: row.currency_name,
      minorUnit: row.minor_unit,
    };

    const location = await pool.query<{ id: string }>(
      "SELECT id FROM public.stock_locations WHERE is_active = true AND is_default = true LIMIT 1",
    );
    if (location.rowCount) {
      stockLocationId = location.rows[0].id;
    } else {
      const created = await pool.query<{ id: string }>(
        `INSERT INTO public.stock_locations (code, name, is_active, is_default)
         VALUES ($1, 'CI checkout test location', true, true) RETURNING id`,
        [`CI-CHECKOUT-${randomUUID().slice(0, 8)}`],
      );
      stockLocationId = created.rows[0].id;
    }
  }, 20_000);

  afterAll(async () => {
    if (pool) await pool.end();
  });

  async function createFixture(onHand = 20) {
    const unique = randomUUID().replaceAll("-", "");
    const category = await pool.query<{ id: string }>(
      `INSERT INTO public.categories (name, slug, is_active)
       VALUES ($1, $2, true) RETURNING id`,
      [`CI Checkout ${unique.slice(0, 8)}`, `ci-checkout-${unique}`],
    );
    const product = await pool.query<{ id: string }>(
      `INSERT INTO public.products (category_id, name, slug, status)
       VALUES ($1, $2, $3, 'active') RETURNING id`,
      [category.rows[0].id, `CI Checkout Product ${unique.slice(0, 8)}`, `ci-checkout-product-${unique}`],
    );
    const variant = await pool.query<{ id: string }>(
      `INSERT INTO public.product_variants (product_id, sku, option_values, is_active)
       VALUES ($1, $2, '{"size":"Test"}'::jsonb, true) RETURNING id`,
      [product.rows[0].id, `CI-${unique.slice(0, 20)}`],
    );
    await pool.query(
      `INSERT INTO public.product_media (product_id, url, alt_text, sort_order, is_primary)
       VALUES ($1, $2, 'CI checkout product image', 0, true)`,
      [product.rows[0].id, `/ci-products/${unique}.webp`],
    );
    const priceList = await pool.query<{ id: string }>(
      `SELECT id FROM public.market_price_lists
       WHERE market_id = $1 AND currency_code = 'NGN'
         AND is_default = true AND is_active = true LIMIT 1`,
      [market.id],
    );
    expect(priceList.rowCount).toBe(1);
    await pool.query(
      `INSERT INTO public.market_price_entries (price_list_id, variant_id, amount_minor)
       VALUES ($1, $2, 10000)`,
      [priceList.rows[0].id, variant.rows[0].id],
    );
    await pool.query(
      `INSERT INTO public.inventory_levels (variant_id, stock_location_id, on_hand, reserved, reorder_point)
       VALUES ($1, $2, $3, 0, 0)`,
      [variant.rows[0].id, stockLocationId, onHand],
    );

    const request: CheckoutRequest = {
      idempotencyKey: randomUUID(),
      marketCode: "NG",
      currencyCode: "NGN",
      customer: {
        name: "CI Checkout Customer",
        email: "checkout-ci@example.com",
        phone: "+2348012345678",
      },
      delivery: {
        addressLine1: "12 Integration Test Street",
        addressLine2: "",
        city: "Abuja",
        state: "FCT",
        postalCode: "900001",
        countryCode: "NG",
        notes: "",
      },
      items: [{ variantId: variant.rows[0].id, quantity: 2 }],
    };

    return {
      variantId: variant.rows[0].id,
      request,
    };
  }

  async function inventoryFor(variantId: string) {
    const result = await pool.query<{ on_hand: number; reserved: number }>(
      "SELECT on_hand, reserved FROM public.inventory_levels WHERE variant_id = $1 AND stock_location_id = $2",
      [variantId, stockLocationId],
    );
    return result.rows[0];
  }

  it("creates a price-snapshotted order and reserves stock; retries with the same key return the same order", async () => {
    const fixture = await createFixture();
    const first = await orders.createAndReserveCheckoutOrder(fixture.request, market);
    const second = await orders.createAndReserveCheckoutOrder(fixture.request, market);

    expect(first.existing).toBe(false);
    expect(second.existing).toBe(true);
    expect(second.id).toBe(first.id);
    expect(second.paymentReference).toBe(first.paymentReference);
    expect(second.accessToken).toBe(first.accessToken);
    expect(first.totalMinor).toBe(10_000 * 2 + Number(process.env.SHOPERA_DEFAULT_DELIVERY_FEE_NGN_MINOR));

    const stock = await inventoryFor(fixture.variantId);
    expect(stock.on_hand).toBe(20);
    expect(stock.reserved).toBe(2);

    const snapshot = await pool.query<{ unit_price_minor: string; line_total_minor: string }>(
      "SELECT unit_price_minor::text, line_total_minor::text FROM public.order_items WHERE order_id = $1",
      [first.id],
    );
    expect(snapshot.rows[0]).toEqual({ unit_price_minor: "10000", line_total_minor: "20000" });
  });

  it("commits stock exactly once after a verified Paystack success", async () => {
    const fixture = await createFixture();
    const order = await orders.createAndReserveCheckoutOrder(fixture.request, market);

    const payment = {
      reference: order.paymentReference,
      status: "success",
      amount: order.totalMinor,
      requestedAmount: order.totalMinor,
      fees: 0,
      currency: "NGN",
    };
    await expect(orders.processPaystackVerification(payment)).resolves.toMatchObject({
      found: true,
      paid: true,
    });
    await expect(orders.processPaystackVerification(payment)).resolves.toMatchObject({
      found: true,
      paid: true,
    });

    expect(await inventoryFor(fixture.variantId)).toEqual({ on_hand: 18, reserved: 0 });
    const movements = await pool.query<{ count: string }>(
      `SELECT count(*)::text AS count FROM public.stock_movements
       WHERE reference = $1 AND movement_type = 'sale'`,
      [order.paymentReference],
    );
    expect(movements.rows[0].count).toBe("1");
  });

  it("accepts Paystack fee pass-through and records the actual amount charged", async () => {
    const fixture = await createFixture();
    const order = await orders.createAndReserveCheckoutOrder(fixture.request, market);
    const paymentFee = 60_407;
    const grossAmount = order.totalMinor + paymentFee;

    await expect(orders.processPaystackVerification({
      reference: order.paymentReference,
      status: "success",
      amount: grossAmount,
      requestedAmount: order.totalMinor,
      fees: paymentFee,
      currency: "NGN",
    })).resolves.toMatchObject({ found: true, paid: true });

    const paymentAmounts = await pool.query<{
      paystack_requested_amount_minor: string;
      paystack_fee_minor: string;
      paystack_amount_minor: string;
    }>(
      `SELECT paystack_requested_amount_minor::text, paystack_fee_minor::text,
              paystack_amount_minor::text
       FROM public.orders WHERE id = $1`,
      [order.id],
    );
    expect(paymentAmounts.rows[0]).toEqual({
      paystack_requested_amount_minor: String(order.totalMinor),
      paystack_fee_minor: String(paymentFee),
      paystack_amount_minor: String(grossAmount),
    });
    expect(await inventoryFor(fixture.variantId)).toEqual({ on_hand: 18, reserved: 0 });
  });

  it("does not fulfil a payment whose requested base amount differs from the order", async () => {
    const fixture = await createFixture();
    const order = await orders.createAndReserveCheckoutOrder(fixture.request, market);

    await expect(orders.processPaystackVerification({
      reference: order.paymentReference,
      status: "success",
      amount: order.totalMinor + 1_000,
      requestedAmount: order.totalMinor + 500,
      fees: 500,
      currency: "NGN",
    })).resolves.toMatchObject({ found: true, paid: false, refundRequired: true });

    expect(await inventoryFor(fixture.variantId)).toEqual({ on_hand: 20, reserved: 0 });
  });

  it("releases stock when Paystack verifies a failed payment", async () => {
    const fixture = await createFixture();
    const order = await orders.createAndReserveCheckoutOrder(fixture.request, market);

    await expect(orders.processPaystackVerification({
      reference: order.paymentReference,
      status: "failed",
      amount: order.totalMinor,
      requestedAmount: order.totalMinor,
      fees: 0,
      currency: "NGN",
    })).resolves.toMatchObject({ found: true, paid: false });

    expect(await inventoryFor(fixture.variantId)).toEqual({ on_hand: 20, reserved: 0 });
    const status = await pool.query<{ status: string; payment_status: string }>(
      "SELECT status, payment_status FROM public.orders WHERE id = $1",
      [order.id],
    );
    expect(status.rows[0]).toEqual({ status: "payment_failed", payment_status: "failed" });
  });

  it("flags a successful payment after reservation expiry for refund review without selling stock", async () => {
    const fixture = await createFixture();
    const order = await orders.createAndReserveCheckoutOrder(fixture.request, market);
    await pool.query(
      "UPDATE public.orders SET checkout_expires_at = now() - interval '1 minute' WHERE id = $1",
      [order.id],
    );

    await expect(orders.processPaystackVerification({
      reference: order.paymentReference,
      status: "success",
      amount: order.totalMinor,
      requestedAmount: order.totalMinor,
      fees: 0,
      currency: "NGN",
    })).resolves.toMatchObject({ found: true, paid: false, refundRequired: true });

    expect(await inventoryFor(fixture.variantId)).toEqual({ on_hand: 20, reserved: 0 });
    const status = await pool.query<{ status: string; payment_status: string }>(
      "SELECT status, payment_status FROM public.orders WHERE id = $1",
      [order.id],
    );
    expect(status.rows[0]).toEqual({ status: "refund_required", payment_status: "paid" });
  });

  it("expires overdue reservations and records an append-only release movement", async () => {
    const fixture = await createFixture();
    const order = await orders.createAndReserveCheckoutOrder(fixture.request, market);
    await pool.query(
      "UPDATE public.orders SET checkout_expires_at = now() - interval '1 minute' WHERE id = $1",
      [order.id],
    );

    await expect(orders.expirePendingCheckouts(10)).resolves.toBe(1);
    expect(await inventoryFor(fixture.variantId)).toEqual({ on_hand: 20, reserved: 0 });
    const status = await pool.query<{ status: string; payment_status: string }>(
      "SELECT status, payment_status FROM public.orders WHERE id = $1",
      [order.id],
    );
    expect(status.rows[0]).toEqual({ status: "cancelled", payment_status: "failed" });
    const releases = await pool.query<{ count: string }>(
      `SELECT count(*)::text AS count FROM public.stock_movements
       WHERE reference = $1 AND movement_type = 'reservation_release'`,
      [order.id],
    );
    expect(releases.rows[0].count).toBe("1");
  });

  it("prevents two concurrent checkouts from reserving more than available stock", async () => {
    const fixture = await createFixture(10);
    const secondRequest: CheckoutRequest = {
      ...fixture.request,
      idempotencyKey: randomUUID(),
    };
    const results = await Promise.allSettled([
      orders.createAndReserveCheckoutOrder({
        ...fixture.request,
        items: [{ ...fixture.request.items[0], quantity: 7 }],
      }, market),
      orders.createAndReserveCheckoutOrder({
        ...secondRequest,
        items: [{ ...secondRequest.items[0], quantity: 7 }],
      }, market),
    ]);

    expect(results.filter((result) => result.status === "fulfilled")).toHaveLength(1);
    expect(results.filter((result) => result.status === "rejected")).toHaveLength(1);
    expect(await inventoryFor(fixture.variantId)).toEqual({ on_hand: 10, reserved: 7 });
  });
});
