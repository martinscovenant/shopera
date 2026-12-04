import { expect, test } from "@playwright/test";

test("catalogue admin exposes category, brand and product setup", async ({ page }) => {
  await page.goto("/admin/catalogue");

  await expect(page.getByRole("heading", { name: "Catalogue", exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Categories", exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Brands", exact: true })).toBeVisible();
  await expect(page.getByLabel("Category name")).toBeVisible();
  await expect(page.getByLabel("Brand name")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Current catalogue", exact: true })).toBeVisible();

  const productName = page.getByLabel("Product name");
  if (await productName.count()) {
    await expect(productName).toBeVisible();
  } else {
    await expect(page.getByText(/Create at least one active category/)).toBeVisible();
  }
});

test("stockkeeping admin exposes location setup and inventory workflows", async ({ page }) => {
  await page.goto("/admin/stockkeeping");

  await expect(page.getByRole("heading", { name: "Stockkeeping", exact: true })).toBeVisible();
  await expect(page.getByLabel("Location code")).toBeVisible();
  await expect(page.getByLabel("Location name")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Inventory levels", exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Recent stock movements", exact: true })).toBeVisible();

  const movementType = page.getByLabel("Movement type");
  if (await movementType.count()) {
    await expect(movementType).toBeVisible();
    await expect(page.getByLabel("Product variant")).toBeVisible();
    await expect(page.getByLabel("Stock location")).toBeVisible();
    await expect(page.getByLabel("Quantity")).toBeVisible();
    await expect(page.getByLabel("Adjustment delta")).toBeVisible();
  } else {
    await expect(page.getByText(/Create a stock location and at least one product variant/)).toBeVisible();
  }
});
