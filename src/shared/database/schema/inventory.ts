import {
  boolean,
  check,
  index,
  integer,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { productVariants } from "./catalogue";

export const stockMovementTypeEnum = pgEnum("stock_movement_type", [
  "opening_balance",
  "purchase_receipt",
  "sale",
  "reservation",
  "reservation_release",
  "adjustment",
  "write_off",
  "customer_return_restock",
]);

export const stockLocations = pgTable("stock_locations", {
  id: uuid("id").defaultRandom().primaryKey(),
  code: varchar("code", { length: 32 }).notNull(),
  name: varchar("name", { length: 120 }).notNull(),
  description: text("description"),
  isActive: boolean("is_active").notNull().default(true),
  isDefault: boolean("is_default").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  uniqueIndex("stock_locations_code_unique").on(table.code),
  uniqueIndex("stock_locations_one_default_unique")
    .on(table.isDefault)
    .where(sql`${table.isDefault} = true`),
]);

export const inventoryLevels = pgTable("inventory_levels", {
  id: uuid("id").defaultRandom().primaryKey(),
  variantId: uuid("variant_id").notNull().references(
    () => productVariants.id,
    { onDelete: "restrict" },
  ),
  stockLocationId: uuid("stock_location_id").notNull().references(
    () => stockLocations.id,
    { onDelete: "restrict" },
  ),
  onHand: integer("on_hand").notNull().default(0),
  reserved: integer("reserved").notNull().default(0),
  reorderPoint: integer("reorder_point").notNull().default(0),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  uniqueIndex("inventory_levels_variant_location_unique").on(table.variantId, table.stockLocationId),
  index("inventory_levels_stock_location_idx").on(table.stockLocationId),
  check("inventory_levels_on_hand_nonnegative", sql`${table.onHand} >= 0`),
  check("inventory_levels_reserved_nonnegative", sql`${table.reserved} >= 0`),
  check("inventory_levels_reserved_not_over_on_hand", sql`${table.reserved} <= ${table.onHand}`),
  check("inventory_levels_reorder_point_nonnegative", sql`${table.reorderPoint} >= 0`),
]);

export const stockMovements = pgTable("stock_movements", {
  id: uuid("id").defaultRandom().primaryKey(),
  variantId: uuid("variant_id").notNull().references(
    () => productVariants.id,
    { onDelete: "restrict" },
  ),
  stockLocationId: uuid("stock_location_id").notNull().references(
    () => stockLocations.id,
    { onDelete: "restrict" },
  ),
  movementType: stockMovementTypeEnum("movement_type").notNull(),
  onHandDelta: integer("on_hand_delta").notNull().default(0),
  reservedDelta: integer("reserved_delta").notNull().default(0),
  reason: text("reason"),
  reference: varchar("reference", { length: 120 }),
  idempotencyKey: varchar("idempotency_key", { length: 160 }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  index("stock_movements_variant_created_idx").on(table.variantId, table.createdAt),
  index("stock_movements_location_created_idx").on(table.stockLocationId, table.createdAt),
  uniqueIndex("stock_movements_idempotency_key_unique")
    .on(table.idempotencyKey)
    .where(sql`${table.idempotencyKey} is not null`),
  check(
    "stock_movements_nonzero_delta",
    sql`${table.onHandDelta} <> 0 or ${table.reservedDelta} <> 0`,
  ),
  check(
    "stock_movements_type_direction",
    sql`(
      (${table.movementType} in ('opening_balance', 'purchase_receipt', 'customer_return_restock')
        and ${table.onHandDelta} > 0 and ${table.reservedDelta} = 0)
      or (${table.movementType} = 'sale'
        and ${table.onHandDelta} < 0
        and ${table.reservedDelta} <= 0
        and ${table.reservedDelta} >= ${table.onHandDelta})
      or (${table.movementType} = 'reservation'
        and ${table.onHandDelta} = 0 and ${table.reservedDelta} > 0)
      or (${table.movementType} = 'reservation_release'
        and ${table.onHandDelta} = 0 and ${table.reservedDelta} < 0)
      or (${table.movementType} = 'adjustment'
        and ${table.onHandDelta} <> 0 and ${table.reservedDelta} = 0)
      or (${table.movementType} = 'write_off'
        and ${table.onHandDelta} < 0 and ${table.reservedDelta} = 0)
    )`,
  ),
]);

/**
 * Stock movement rows are an append-only audit ledger.
 * Update inventoryLevels and insert stockMovements in the same transaction.
 * Never edit or delete historical movement rows.
 */
