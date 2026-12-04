import { afterEach, expect, test } from "@playwright/test";
import { retireQaCatalogueFixture, type QaCatalogueFixture } from "./support/retire-qa-catalogue";

let qaFixture: QaCatalogueFixture | null = null;

afterEach(async () => {
  if (!qaFixture) return;
  try {
    await retireQaCatalogueFixture(qaFixture);
  } finally {
    qaFixture = null;
  }
});

function targetsLocalShoperaDatabase(): boolean {
  const rawUrl = process.env.DATABASE_URL;
  if (!rawUrl) return false;

  try {
    const databaseUrl = new URL(rawUrl);
    const databaseName = decodeURIComponent(databaseUrl.pathname.replace(/^\/+/, ""));
    return ["localhost", "127.0.0.1", "[::1]"].includes(databaseUrl.hostname)
      && databaseName === "shopera_dev";
  } catch {
    return false;
  }
}

test("Nigeria NGN pricing creates and versions a variant price", async ({ page }) => {
  test.skip(
    process.env.SHOPERA_RUN_MUTATING_E2E !== "1" || !targetsLocalShoperaDatabase(),
    "This test writes QA catalogue and price records. Set SHOPERA_RUN_MUTATING_E2E=1 and use only local shopera_dev.",
  );

  const runId = `${Date.now()}-${process.pid}`;
  const categoryName = `E2E Pricing Category ${runId}`;
  const productName = `E2E Priced Product ${runId}`;
  const sku = `E2E-PRICE-${runId}`;
  qaFixture = { categoryName, productName };

  await page.goto("/admin/catalogue");
  await page.getByLabel("Category name").fill(categoryName);
  await page.getByRole("button", { name: "Create category" }).click();
  await expect(page.locator(".admin-grid-two .admin-panel").first()
    .locator(".admin-record-list strong", { hasText: categoryName })).toBeVisible();

  await page.getByLabel("Product name").fill(productName);
  await page.locator('select[name="categoryId"]').selectOption({ label: categoryName });
  await page.getByLabel("Status").selectOption("active");
  await page.getByRole("button", { name: "Save product" }).click();

  const productCard = page.locator(".admin-product-card").filter({ hasText: productName });
  await expect(productCard).toBeVisible();
  await productCard.getByText("Add variant", { exact: true }).click();
  await productCard.locator('input[name="sku"]').fill(sku);
  await productCard.locator('input[name="size"]').fill("Standard");
  await productCard.locator('input[name="colour"]').fill("Espresso");
  await productCard.getByRole("button", { name: "Save variant" }).click();
  await expect(productCard.getByText(sku, { exact: true })).toBeVisible();

  await page.goto("/admin/pricing");
  await expect(page.getByRole("heading", { name: "Markets & pricing", exact: true })).toBeVisible();
  await expect(page.locator(".admin-record-list").first()).toContainText("Nigeria (NG)");
  await expect(page.locator(".admin-record-list").nth(1)).toContainText("Nigeria retail");

  const priceList = page.locator('select[name="priceListId"]');
  const variant = page.getByLabel("Product variant");
  const amount = page.getByLabel("Selling price");
  const compareAt = page.getByLabel("Compare-at price");
  const savePrice = page.getByRole("button", { name: "Save variant price" });
  const priceRows = page.locator(".admin-table").first().locator("tbody tr");
  const historyRows = page.locator(".admin-table").nth(1).locator("tbody tr");

  async function selectTargetAndSave(value: string, compare: string) {
    await priceList.selectOption({ label: "Nigeria · Nigeria retail (NGN)" });
    await variant.selectOption({
      label: `${productName} — size: Standard · colour: Espresso · ${sku}`,
    });
    await amount.fill(value);
    await compareAt.fill(compare);
    await savePrice.click();
  }

  await selectTargetAndSave("12500.75", "15000.00");
  const currentPriceRow = priceRows.filter({ hasText: sku });
  await expect(currentPriceRow).toBeVisible();
  await expect(currentPriceRow).toContainText("12,500.75");
  await expect(currentPriceRow).toContainText("15,000.00");
  await expect(historyRows.filter({ hasText: sku })).toHaveCount(1);

  await selectTargetAndSave("13000.00", "");
  await expect(priceRows.filter({ hasText: sku })).toContainText("13,000.00");
  await expect(priceRows.filter({ hasText: sku })).toContainText("—");
  const skuHistoryRows = historyRows.filter({ hasText: sku });
  await expect(skuHistoryRows).toHaveCount(2);

  // The audit query returns the newest change first.
  const latestHistoryRow = skuHistoryRows.first();
  await expect(latestHistoryRow).toContainText("12,500.75");
  await expect(latestHistoryRow).toContainText("13,000.00");

  // The original creation event remains directly below the latest update.
  const originalHistoryRow = skuHistoryRows.nth(1);
  await expect(originalHistoryRow).toContainText("—");
  await expect(originalHistoryRow).toContainText("12,500.75");
});
