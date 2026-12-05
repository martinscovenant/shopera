import {
  bigint,
  char,
  check,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  smallint,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { currencies, countries, markets } from "./markets";
import { products, productVariants } from "./catalogue";
import { stockLocations } from "./inventory";

export const orderStatusEnum = pgEnum("order_status", [
  "pending_payment",
  "payment_failed",
  "refund_required",
  "paid",
  "processing",
  "shipped",
  "delivered",
  "cancelled",
]);

export const orderPaymentStatusEnum = pgEnum("order_payment_status", [
  "pending",
  "paid",
  "failed",
  "refunded",
]);

export const orders = pgTable("orders", {
  id: uuid("id").defaultRandom().primaryKey(),
  orderNumber: varchar("order_number", { length: 32 }).notNull(),
  customerName: varchar("customer_name", { length: 160 }).notNull(),
  customerEmail: varchar("customer_email", { length: 254 }).notNull(),
  customerPhone: varchar("customer_phone", { length: 32 }).notNull(),
  marketId: uuid("market_id").notNull().references(() => markets.id, { onDelete: "restrict" }),
  marketCode: varchar("market_code", { length: 32 }).notNull(),
  currencyCode: char("currency_code", { length: 3 }).notNull().references(() => currencies.code, { onDelete: "restrict" }),
  minorUnit: smallint("minor_unit").notNull(),
  subtotalMinor: bigint("subtotal_minor", { mode: "number" }).notNull(),
  deliveryFeeMinor: bigint("delivery_fee_minor", { mode: "number" }).notNull(),
  totalMinor: bigint("total_minor", { mode: "number" }).notNull(),
  paystackRequestedAmountMinor: bigint("paystack_requested_amount_minor", { mode: "number" }),
  paystackFeeMinor: bigint("paystack_fee_minor", { mode: "number" }),
  paystackAmountMinor: bigint("paystack_amount_minor", { mode: "number" }),
  status: orderStatusEnum("status").notNull().default("pending_payment"),
  paymentStatus: orderPaymentStatusEnum("payment_status").notNull().default("pending"),
  paymentProvider: varchar("payment_provider", { length: 32 }).notNull().default("paystack"),
  paymentReference: varchar("payment_reference", { length: 100 }).notNull(),
  paymentAuthorizationUrl: varchar("payment_authorization_url", { length: 2048 }),
  checkoutIdempotencyKey: varchar("checkout_idempotency_key", { length: 100 }).notNull(),
  checkoutRequestHash: char("checkout_request_hash", { length: 64 }).notNull(),
  accessTokenHash: char("access_token_hash", { length: 64 }).notNull(),
  accessTokenEncrypted: text("access_token_encrypted").notNull(),
  deliveryAddressLine1: varchar("delivery_address_line1", { length: 200 }).notNull(),
  deliveryAddressLine2: varchar("delivery_address_line2", { length: 200 }),
  deliveryCity: varchar("delivery_city", { length: 120 }).notNull(),
  deliveryState: varchar("delivery_state", { length: 120 }).notNull(),
  deliveryPostalCode: varchar("delivery_postal_code", { length: 24 }),
  deliveryCountryCode: char("delivery_country_code", { length: 2 }).notNull().references(() => countries.iso2, { onDelete: "restrict" }),
  deliveryNotes: text("delivery_notes"),
  checkoutExpiresAt: timestamp("checkout_expires_at", { withTimezone: true }).notNull(),
  paidAt: timestamp("paid_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  uniqueIndex("orders_order_number_unique").on(table.orderNumber),
  uniqueIndex("orders_payment_reference_unique").on(table.paymentReference),
  uniqueIndex("orders_checkout_idempotency_key_unique").on(table.checkoutIdempotencyKey),
  index("orders_status_expiry_idx").on(table.status, table.checkoutExpiresAt),
  index("orders_customer_email_created_idx").on(table.customerEmail, table.createdAt),
  check("orders_subtotal_nonnegative", sql`${table.subtotalMinor} >= 0`),
  check("orders_delivery_fee_nonnegative", sql`${table.deliveryFeeMinor} >= 0`),
  check("orders_total_matches_components", sql`${table.totalMinor} = ${table.subtotalMinor} + ${table.deliveryFeeMinor}`),
  check("orders_minor_unit_range", sql`${table.minorUnit} between 0 and 4`),
  check("orders_paystack_amounts_nonnegative", sql`(${table.paystackRequestedAmountMinor} IS NULL AND ${table.paystackFeeMinor} IS NULL AND ${table.paystackAmountMinor} IS NULL) OR (${table.paystackRequestedAmountMinor} IS NOT NULL AND ${table.paystackFeeMinor} IS NOT NULL AND ${table.paystackAmountMinor} IS NOT NULL AND ${table.paystackRequestedAmountMinor} >= 0 AND ${table.paystackFeeMinor} >= 0 AND ${table.paystackAmountMinor} >= 0)`),
  check("orders_paystack_amounts_reconcile", sql`${table.paystackAmountMinor} IS NULL OR ${table.paystackAmountMinor} = ${table.paystackRequestedAmountMinor} + ${table.paystackFeeMinor}`),
]);

export const orderItems = pgTable("order_items", {
  id: uuid("id").defaultRandom().primaryKey(),
  orderId: uuid("order_id").notNull().references(() => orders.id, { onDelete: "restrict" }),
  productId: uuid("product_id").notNull().references(() => products.id, { onDelete: "restrict" }),
  variantId: uuid("variant_id").notNull().references(() => productVariants.id, { onDelete: "restrict" }),
  stockLocationId: uuid("stock_location_id").notNull().references(() => stockLocations.id, { onDelete: "restrict" }),
  productName: varchar("product_name", { length: 160 }).notNull(),
  productSlug: varchar("product_slug", { length: 180 }).notNull(),
  sku: varchar("sku", { length: 64 }),
  optionValues: jsonb("option_values").$type<Record<string, string>>().notNull().default(sql`'{}'::jsonb`),
  imageUrl: varchar("image_url", { length: 2048 }).notNull(),
  imageAlt: varchar("image_alt", { length: 255 }),
  quantity: integer("quantity").notNull(),
  unitPriceMinor: bigint("unit_price_minor", { mode: "number" }).notNull(),
  lineTotalMinor: bigint("line_total_minor", { mode: "number" }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  index("order_items_order_id_idx").on(table.orderId),
  index("order_items_variant_id_idx").on(table.variantId),
  check("order_items_quantity_positive", sql`${table.quantity} between 1 and 99`),
  check("order_items_unit_price_nonnegative", sql`${table.unitPriceMinor} >= 0`),
  check("order_items_line_total_matches", sql`${table.lineTotalMinor} = ${table.unitPriceMinor} * ${table.quantity}`),
]);

export const paymentEvents = pgTable("payment_events", {
  id: uuid("id").defaultRandom().primaryKey(),
  orderId: uuid("order_id").notNull().references(() => orders.id, { onDelete: "restrict" }),
  provider: varchar("provider", { length: 32 }).notNull(),
  providerReference: varchar("provider_reference", { length: 100 }).notNull(),
  eventType: varchar("event_type", { length: 64 }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  uniqueIndex("payment_events_provider_reference_type_unique")
    .on(table.provider, table.providerReference, table.eventType),
  index("payment_events_order_id_idx").on(table.orderId),
]);
