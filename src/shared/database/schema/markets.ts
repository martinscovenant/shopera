import {
  boolean,
  char,
  check,
  index,
  pgTable,
  smallint,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";

export const countries = pgTable("countries", {
  id: uuid("id").defaultRandom().primaryKey(),
  iso2: char("iso2", { length: 2 }).notNull(),
  iso3: char("iso3", { length: 3 }).notNull(),
  name: varchar("name", { length: 120 }).notNull(),
  isActive: boolean("is_active").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  uniqueIndex("countries_iso2_unique").on(table.iso2),
  uniqueIndex("countries_iso3_unique").on(table.iso3),
]);

export const currencies = pgTable("currencies", {
  code: char("code", { length: 3 }).primaryKey(),
  name: varchar("name", { length: 80 }).notNull(),
  minorUnit: smallint("minor_unit").notNull().default(2),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  check("currencies_minor_unit_check", sql`${table.minorUnit} between 0 and 4`),
]);

export const markets = pgTable("markets", {
  id: uuid("id").defaultRandom().primaryKey(),
  code: varchar("code", { length: 32 }).notNull(),
  name: varchar("name", { length: 100 }).notNull(),
  defaultCurrencyCode: char("default_currency_code", { length: 3 })
    .notNull()
    .references(() => currencies.code),
  isActive: boolean("is_active").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  uniqueIndex("markets_code_unique").on(table.code),
  index("markets_default_currency_code_idx").on(table.defaultCurrencyCode),
]);

export const marketCountries = pgTable("market_countries", {
  id: uuid("id").defaultRandom().primaryKey(),
  marketId: uuid("market_id")
    .notNull()
    .references(() => markets.id, { onDelete: "cascade" }),
  countryId: uuid("country_id")
    .notNull()
    .references(() => countries.id),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  uniqueIndex("market_countries_pair_unique").on(table.marketId, table.countryId),
  index("market_countries_country_id_idx").on(table.countryId),
]);

export const marketCurrencies = pgTable("market_currencies", {
  id: uuid("id").defaultRandom().primaryKey(),
  marketId: uuid("market_id")
    .notNull()
    .references(() => markets.id, { onDelete: "cascade" }),
  currencyCode: char("currency_code", { length: 3 })
    .notNull()
    .references(() => currencies.code),
  isEnabled: boolean("is_enabled").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  uniqueIndex("market_currencies_pair_unique").on(table.marketId, table.currencyCode),
  index("market_currencies_currency_code_idx").on(table.currencyCode),
]);
