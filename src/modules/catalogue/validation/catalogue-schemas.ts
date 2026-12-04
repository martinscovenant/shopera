import { z } from "zod";

const slugSchema = z.string()
  .trim()
  .toLowerCase()
  .min(1)
  .max(180)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Use lowercase letters, numbers and hyphens");

const optionalText = (max: number) => z.string().trim().max(max).nullable().optional();

export const categoryInputSchema = z.object({
  name: z.string().trim().min(1).max(80),
  slug: slugSchema.max(100),
  description: optionalText(2000),
  parentId: z.uuid().nullable().optional(),
  sortOrder: z.number().int().min(0).max(100_000).default(0),
  isActive: z.boolean().default(true),
});

export const brandInputSchema = z.object({
  name: z.string().trim().min(1).max(100),
  slug: slugSchema.max(120),
  description: optionalText(2000),
  logoUrl: z.url().max(2048).nullable().optional(),
  isActive: z.boolean().default(true),
});

export const productInputSchema = z.object({
  categoryId: z.uuid(),
  brandId: z.uuid().nullable().optional(),
  name: z.string().trim().min(1).max(160),
  slug: slugSchema,
  description: optionalText(10_000),
  status: z.enum(["draft", "active", "archived"]).default("draft"),
});

export const productVariantInputSchema = z.object({
  productId: z.uuid(),
  sku: z.string().trim().min(1).max(64).regex(/^[A-Za-z0-9._-]+$/).nullable().optional(),
  barcode: z.string().trim().min(1).max(80).nullable().optional(),
  optionValues: z.record(z.string(), z.string().trim().min(1).max(80)).default({}),
  isActive: z.boolean().default(true),
});

export const productMediaInputSchema = z.object({
  productId: z.uuid(),
  url: z.url().max(2048),
  altText: optionalText(255),
  sortOrder: z.number().int().min(0).max(100_000).default(0),
  isPrimary: z.boolean().default(false),
});

export const slugify = (value: string): string =>
  value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
