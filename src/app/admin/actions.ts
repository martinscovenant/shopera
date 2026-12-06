"use server";

import { revalidatePath } from "next/cache";
import { assertLocalAdminAccess } from "@/shared/config/local-admin-guard";

function formString(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value.trim() : "";
}

function optionalFormString(formData: FormData, key: string): string | null {
  return formString(formData, key) || null;
}

export async function createCategoryAction(formData: FormData) {
  assertLocalAdminAccess();
  const { createCategory } = await import("@/modules/catalogue/services/catalogue");
  const name = formString(formData, "name");
  const { slugify } = await import("@/modules/catalogue/validation/catalogue-schemas");

  await createCategory({
    name,
    slug: slugify(formString(formData, "slug") || name),
    description: optionalFormString(formData, "description"),
    parentId: optionalFormString(formData, "parentId"),
    sortOrder: Number(formData.get("sortOrder") || 0),
  });
  revalidatePath("/admin/catalogue");
}

export async function createBrandAction(formData: FormData) {
  assertLocalAdminAccess();
  const { createBrand } = await import("@/modules/catalogue/services/catalogue");
  const { slugify } = await import("@/modules/catalogue/validation/catalogue-schemas");
  const name = formString(formData, "name");

  await createBrand({
    name,
    slug: slugify(formString(formData, "slug") || name),
    description: optionalFormString(formData, "description"),
    logoUrl: optionalFormString(formData, "logoUrl"),
  });
  revalidatePath("/admin/catalogue");
}

export async function createProductAction(formData: FormData) {
  assertLocalAdminAccess();
  const { createProduct } = await import("@/modules/catalogue/services/catalogue");
  const { slugify } = await import("@/modules/catalogue/validation/catalogue-schemas");
  const name = formString(formData, "name");

  await createProduct({
    name,
    slug: slugify(formString(formData, "slug") || name),
    categoryId: formString(formData, "categoryId"),
    brandId: optionalFormString(formData, "brandId"),
    description: optionalFormString(formData, "description"),
    status: formString(formData, "status") || "draft",
  });
  revalidatePath("/admin/catalogue");
}

export async function createProductVariantAction(formData: FormData) {
  assertLocalAdminAccess();
  const { createProductVariant } = await import("@/modules/catalogue/services/catalogue");
  const optionValues = Object.fromEntries(
    ["size", "colour", "material"].flatMap((key) => {
      const value = formString(formData, key);
      return value ? [[key, value]] : [];
    }),
  );

  await createProductVariant({
    productId: formString(formData, "productId"),
    sku: optionalFormString(formData, "sku"),
    barcode: optionalFormString(formData, "barcode"),
    optionValues,
  });
  revalidatePath("/admin/catalogue");
  revalidatePath("/admin/stockkeeping");
}

export async function addProductMediaAction(formData: FormData) {
  assertLocalAdminAccess();
  const { addProductMedia } = await import("@/modules/catalogue/services/catalogue");

  await addProductMedia({
    productId: formString(formData, "productId"),
    url: formString(formData, "url"),
    altText: optionalFormString(formData, "altText"),
    isPrimary: formData.get("isPrimary") === "on",
    sortOrder: Number(formData.get("sortOrder") || 0),
  });
  revalidatePath("/admin/catalogue");
}

export async function activateProductAction(formData: FormData) {
  assertLocalAdminAccess();
  const { activateProduct } = await import("@/modules/catalogue/services/catalogue");
  await activateProduct(formString(formData, "productId"));
  revalidatePath("/admin/catalogue");
  revalidatePath("/admin/pricing");
  revalidatePath("/vitrine");
}

export async function archiveProductAction(formData: FormData) {
  assertLocalAdminAccess();
  const { archiveProduct } = await import("@/modules/catalogue/services/catalogue");
  await archiveProduct(formString(formData, "productId"));
  revalidatePath("/admin/catalogue");
}

export async function createStockLocationAction(formData: FormData) {
  assertLocalAdminAccess();
  const { createStockLocation } = await import("@/modules/inventory/services/stock-locations");

  await createStockLocation({
    code: formString(formData, "code"),
    name: formString(formData, "name"),
    description: optionalFormString(formData, "description"),
    isDefault: formData.get("isDefault") === "on",
  });
  revalidatePath("/admin/stockkeeping");
}

export async function recordStockMovementAction(formData: FormData) {
  assertLocalAdminAccess();
  const { recordStockMovement } = await import("@/modules/inventory/services/record-stock-movement");
  const movementType = formString(formData, "movementType");
  const quantity = Number(formData.get("quantity"));

  let onHandDelta = 0;
  let reservedDelta = 0;

  switch (movementType) {
    case "opening_balance":
    case "purchase_receipt":
    case "customer_return_restock":
      if (!Number.isSafeInteger(quantity) || quantity <= 0) {
        throw new Error("Quantity must be a positive whole number.");
      }
      onHandDelta = quantity;
      break;
    case "sale":
      if (!Number.isSafeInteger(quantity) || quantity <= 0) {
        throw new Error("Quantity must be a positive whole number.");
      }
      onHandDelta = -quantity;
      reservedDelta = formData.get("consumeReserved") === "on" ? -quantity : 0;
      break;
    case "reservation":
      if (!Number.isSafeInteger(quantity) || quantity <= 0) {
        throw new Error("Quantity must be a positive whole number.");
      }
      reservedDelta = quantity;
      break;
    case "reservation_release":
      if (!Number.isSafeInteger(quantity) || quantity <= 0) {
        throw new Error("Quantity must be a positive whole number.");
      }
      reservedDelta = -quantity;
      break;
    case "adjustment":
      onHandDelta = Number(formData.get("adjustmentDelta"));
      if (!Number.isSafeInteger(onHandDelta) || onHandDelta === 0) {
        throw new Error("Enter a non-zero whole-number adjustment.");
      }
      break;
    case "write_off":
      if (!Number.isSafeInteger(quantity) || quantity <= 0) {
        throw new Error("Quantity must be a positive whole number.");
      }
      onHandDelta = -quantity;
      break;
    default:
      throw new Error("Select a supported stock movement type.");
  }

  await recordStockMovement({
    variantId: formString(formData, "variantId"),
    stockLocationId: formString(formData, "stockLocationId"),
    movementType,
    onHandDelta,
    reservedDelta,
    reason: optionalFormString(formData, "reason"),
    reference: optionalFormString(formData, "reference"),
    idempotencyKey: optionalFormString(formData, "idempotencyKey"),
  });
  revalidatePath("/admin/stockkeeping");
}
