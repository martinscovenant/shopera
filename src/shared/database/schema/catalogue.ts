import {
  boolean,
  index,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
  integer,
  jsonb,
  type AnyPgColumn,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";

export const productStatusEnum = pgEnum("product_status", [
  "draft",
  "active",
  "archived",
]);

export const categories = pgTable("categories", {
  id: uuid("id").defaultRandom().primaryKey(),
  parentId: uuid("parent_id").references(
    (): AnyPgColumn => categories.id,
    { onDelete: "set null" },
  ),
  name: varchar("name", { length: 80 }).notNull(),
  slug: varchar("slug", { length: 100 }).notNull(),
  description: text("description"),
  sortOrder: integer("sort_order").notNull().default(0),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  uniqueIndex("categories_slug_unique").on(table.slug),
  index("categories_parent_id_idx").on(table.parentId),
  index("categories_active_sort_idx").on(table.isActive, table.sortOrder),
]);

export const brands = pgTable("brands", {
  id: uuid("id").defaultRandom().primaryKey(),
  name: varchar("name", { length: 100 }).notNull(),
  slug: varchar("slug", { length: 120 }).notNull(),
  description: text("description"),
  logoUrl: varchar("logo_url", { length: 2048 }),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  uniqueIndex("brands_slug_unique").on(table.slug),
  index("brands_active_name_idx").on(table.isActive, table.name),
]);

export const products = pgTable("products", {
  id: uuid("id").defaultRandom().primaryKey(),
  categoryId: uuid("category_id").notNull().references(
    () => categories.id,
    { onDelete: "restrict" },
  ),
  brandId: uuid("brand_id").references(
    () => brands.id,
    { onDelete: "set null" },
  ),
  name: varchar("name", { length: 160 }).notNull(),
  slug: varchar("slug", { length: 180 }).notNull(),
  description: text("description"),
  status: productStatusEnum("status").notNull().default("draft"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  uniqueIndex("products_slug_unique").on(table.slug),
  index("products_category_status_idx").on(table.categoryId, table.status),
  index("products_brand_id_idx").on(table.brandId),
  index("products_status_created_idx").on(table.status, table.createdAt),
]);

export const productVariants = pgTable("product_variants", {
  id: uuid("id").defaultRandom().primaryKey(),
  productId: uuid("product_id").notNull().references(
    () => products.id,
    { onDelete: "cascade" },
  ),
  sku: varchar("sku", { length: 64 }),
  barcode: varchar("barcode", { length: 80 }),
  optionValues: jsonb("option_values").$type<Record<string, string>>()
    .notNull()
    .default(sql`'{}'::jsonb`),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  uniqueIndex("product_variants_sku_unique")
    .on(table.sku)
    .where(sql`${table.sku} is not null`),
  uniqueIndex("product_variants_barcode_unique")
    .on(table.barcode)
    .where(sql`${table.barcode} is not null`),
  index("product_variants_product_id_idx").on(table.productId),
  index("product_variants_active_idx").on(table.isActive),
]);

export const productMedia = pgTable("product_media", {
  id: uuid("id").defaultRandom().primaryKey(),
  productId: uuid("product_id").notNull().references(
    () => products.id,
    { onDelete: "cascade" },
  ),
  url: varchar("url", { length: 2048 }).notNull(),
  altText: varchar("alt_text", { length: 255 }),
  sortOrder: integer("sort_order").notNull().default(0),
  isPrimary: boolean("is_primary").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  index("product_media_product_id_idx").on(table.productId),
  uniqueIndex("product_media_one_primary_unique")
    .on(table.productId)
    .where(sql`${table.isPrimary} = true`),
]);
