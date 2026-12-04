import {
  bigint,
  boolean,
  char,
  check,
  index,
  pgTable,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { currencies, markets } from "./markets";
import { productVariants } from "./catalogue";

export const marketPriceLists = pgTable("market_price_lists", {
  id: uuid("id").defaultRandom().primaryKey(),
  marketId: uuid("market_id").notNull().references(
    () => markets.id,
    { onDelete: "cascade" },
  ),
  currencyCode: char("currency_code", { length: 3 }).notNull().references(
    () => currencies.code,
  ),
  code: varchar("code", { length: 48 }).notNull(),
  name: varchar("name", { length: 100 }).notNull(),
  isDefault: boolean("is_default").notNull().default(false),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  uniqueIndex("market_price_lists_code_unique").on(table.code),
  uniqueIndex("market_price_lists_one_default_unique")
    .on(table.marketId, table.currencyCode)
    .where(sql`${table.isDefault} = true`),
  index("market_price_lists_market_currency_idx").on(table.marketId, table.currencyCode),
]);

export const marketPriceEntries = pgTable("market_price_entries", {
  id: uuid("id").defaultRandom().primaryKey(),
  priceListId: uuid("price_list_id").notNull().references(
    () => marketPriceLists.id,
    { onDelete: "cascade" },
  ),
  variantId: uuid("variant_id").notNull().references(
    () => productVariants.id,
    { onDelete: "restrict" },
  ),
  amountMinor: bigint("amount_minor", { mode: "number" }).notNull(),
  compareAtMinor: bigint("compare_at_minor", { mode: "number" }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  uniqueIndex("market_price_entries_list_variant_unique").on(table.priceListId, table.variantId),
  index("market_price_entries_variant_idx").on(table.variantId),
  check("market_price_entries_amount_nonnegative", sql`${table.amountMinor} >= 0`),
  check(
    "market_price_entries_compare_at_greater",
    sql`${table.compareAtMinor} IS NULL OR ${table.compareAtMinor} > ${table.amountMinor}`,
  ),
]);

export const priceChangeHistory = pgTable("price_change_history", {
  id: uuid("id").defaultRandom().primaryKey(),
  priceEntryId: uuid("price_entry_id").notNull().references(
    () => marketPriceEntries.id,
    { onDelete: "restrict" },
  ),
  priceListId: uuid("price_list_id").notNull().references(
    () => marketPriceLists.id,
    { onDelete: "restrict" },
  ),
  variantId: uuid("variant_id").notNull().references(
    () => productVariants.id,
    { onDelete: "restrict" },
  ),
  currencyCode: char("currency_code", { length: 3 }).notNull().references(
    () => currencies.code,
  ),
  previousAmountMinor: bigint("previous_amount_minor", { mode: "number" }),
  newAmountMinor: bigint("new_amount_minor", { mode: "number" }).notNull(),
  previousCompareAtMinor: bigint("previous_compare_at_minor", { mode: "number" }),
  newCompareAtMinor: bigint("new_compare_at_minor", { mode: "number" }),
  changedAt: timestamp("changed_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  index("price_change_history_entry_changed_idx").on(table.priceEntryId, table.changedAt),
  index("price_change_history_variant_changed_idx").on(table.variantId, table.changedAt),
]);
