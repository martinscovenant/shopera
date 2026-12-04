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

test("catalogue-to-stockkeeping workflow persists products and applies stock movements safely", async ({ page }) => {
  test.skip(
    process.env.SHOPERA_RUN_MUTATING_E2E !== "1" || !targetsLocalShoperaDatabase(),
    "This test writes QA records. Set SHOPERA_RUN_MUTATING_E2E=1 and use only the local shopera_dev database.",
  );

  const runId = `${Date.now()}-${process.pid}`;
  const categoryName = `E2E Accessories ${runId}`;
  const brandName = `E2E Atelier ${runId}`;
  const productName = `E2E Everyday Tote ${runId}`;
  const sku = `E2E-${runId}`;
  const locationCode = `E2E-${runId}`;
  const locationName = `E2E Main Stockroom ${runId}`;
  const openingReference = `E2E-OPENING-${runId}`;
  const openingKey = `shopera-e2e-${runId}-opening`;
  qaFixture = { categoryName, productName, brandName };

  // Catalogue: category -> brand -> active product -> variant -> product image.
  await page.goto("/admin/catalogue");

  await page.getByLabel("Category name").fill(categoryName);
  await page.getByRole("button", { name: "Create category" }).click();
  await expect(page.locator(".admin-grid-two .admin-panel").first().locator(".admin-record-list strong", { hasText: categoryName })).toBeVisible();

  await page.getByLabel("Brand name").fill(brandName);
  await page.getByRole("button", { name: "Create brand" }).click();
  await expect(page.locator(".admin-grid-two .admin-panel").nth(1).locator(".admin-record-list strong", { hasText: brandName })).toBeVisible();

  await page.getByLabel("Product name").fill(productName);
  await page.locator('select[name="categoryId"]').selectOption({ label: categoryName });
  await page.locator('select[name="brandId"]').selectOption({ label: brandName });
  await page.getByLabel("Status").selectOption("active");
  await page.getByRole("button", { name: "Save product" }).click();

  const productCard = page.locator(".admin-product-card").filter({ hasText: productName });
  await expect(productCard).toBeVisible();

  await productCard.getByText("Add variant", { exact: true }).click();
  await productCard.locator('input[name="sku"]').fill(sku);
  await productCard.locator('input[name="size"]').fill("Medium");
  await productCard.locator('input[name="colour"]').fill("Espresso");
  await productCard.getByRole("button", { name: "Save variant" }).click();
  await expect(productCard.getByText(sku, { exact: true })).toBeVisible();

  await productCard.getByText("Add image URL", { exact: true }).click();
  await productCard.locator('input[name="url"]').fill("https://example.com/shopera-e2e-product.jpg");
  await productCard.locator('input[name="altText"]').fill("E2E test product image");
  await productCard.locator('input[name="isPrimary"]').check();
  await productCard.getByRole("button", { name: "Add image" }).click();
  await expect(productCard.getByText("1 images", { exact: true })).toBeVisible();

  // Stockkeeping: create the first location and select the new variant/location.
  await page.goto("/admin/stockkeeping");
  const locationPanel = page.locator(".admin-grid-two .admin-panel").first();
  const hadDefaultLocation = await locationPanel.getByText("Default", { exact: true }).count() > 0;
  await page.getByLabel("Location code").fill(locationCode);
  await page.getByLabel("Location name").fill(locationName);
  // Do not replace an existing real default location with a QA location.
  await page.getByRole("button", { name: "Create location" }).click();
  await expect(locationPanel.locator(".admin-record-list strong", { hasText: locationName })).toBeVisible();
  if (!hadDefaultLocation) {
    await expect(locationPanel.getByText("Default", { exact: true })).toBeVisible();
  }

  await page.getByLabel("Product variant").selectOption({
    label: `${productName} — size: Medium · colour: Espresso · ${sku}`,
  });
  await page.getByLabel("Stock location").selectOption({ label: locationName });

  const movementType = page.getByLabel("Movement type");
  const quantity = page.getByLabel("Quantity");
  const adjustmentDelta = page.getByLabel("Adjustment delta");
  const reference = page.getByLabel("Reference");
  const idempotencyKey = page.getByLabel("Idempotency key");
  const consumeReserved = page.getByLabel("Sale consumes previously reserved units");
  const recordButton = page.getByRole("button", { name: "Record movement" });
  const inventoryRow = page.locator(".admin-table").first().locator("tbody tr")
    .filter({ hasText: productName })
    .filter({ hasText: locationName });
  const movementRows = page.locator(".admin-table").nth(1).locator("tbody tr");

  async function expectBalance(onHand: number, reserved: number, available: number) {
    await expect(inventoryRow).toBeVisible();
    await expect(inventoryRow.locator("td").nth(2)).toHaveText(String(onHand));
    await expect(inventoryRow.locator("td").nth(3)).toHaveText(String(reserved));
    await expect(inventoryRow.locator("td").nth(4)).toHaveText(String(available));
  }

  async function recordMovement(input: {
    type: string;
    quantity: number;
    reference: string;
    key: string;
    adjustment?: number;
    consumeReserved?: boolean;
  }) {
    // Server actions revalidate the page after each movement. Re-select both
    // required relations because the variant select returns to its placeholder.
    await page.getByLabel("Product variant").selectOption({
      label: `${productName} — size: Medium · colour: Espresso · ${sku}`,
    });
    await page.getByLabel("Stock location").selectOption({ label: locationName });
    await movementType.selectOption(input.type);
    await quantity.fill(String(input.quantity));
    await adjustmentDelta.fill(input.adjustment === undefined ? "" : String(input.adjustment));
    await reference.fill(input.reference);
    await idempotencyKey.fill(input.key);
    if (input.consumeReserved) {
      await consumeReserved.check();
    } else {
      await consumeReserved.uncheck();
    }

    // Verify the browser is about to submit the intended form values. This catches
    // a reset/stale select before it becomes an apparently successful stock action.
    const submitted = await recordButton.evaluate((button) => {
      const form = (button as HTMLButtonElement).form;
      if (!form) throw new Error("Record movement button is not attached to a form");
      return Object.fromEntries(new FormData(form).entries());
    });
    expect(submitted.variantId).toBeTruthy();
    expect(submitted.stockLocationId).toBeTruthy();
    expect(submitted.movementType).toBe(input.type);
    expect(submitted.quantity).toBe(String(input.quantity));
    expect(submitted.reference).toBe(input.reference);
    expect(submitted.idempotencyKey).toBe(input.key);
    expect(submitted.consumeReserved === "on").toBe(Boolean(input.consumeReserved));

    // A React Server Action is a POST request, not necessarily a document navigation.
    // Wait for that response before asserting that the refreshed inventory has changed.
    const [actionResponse] = await Promise.all([
      page.waitForResponse(
        (response) => response.request().method() === "POST"
          && Boolean(response.request().headers()["next-action"]),
        { timeout: 20_000 },
      ),
      recordButton.click(),
    ]);
    const actionBody = actionResponse.ok() ? "" : await actionResponse.text();
    expect(
      actionResponse.ok(),
      `Stock movement server action returned HTTP ${actionResponse.status()}: ${actionBody}`,
    ).toBe(true);
  }

  // Opening stock: 10 units.
  await recordMovement({
    type: "opening_balance",
    quantity: 10,
    reference: openingReference,
    key: openingKey,
  });
  await expectBalance(10, 0, 10);

  // Exact retry: the ledger keeps one movement and the balance is not incremented twice.
  await recordMovement({
    type: "opening_balance",
    quantity: 10,
    reference: openingReference,
    key: openingKey,
  });
  await expectBalance(10, 0, 10);
  await expect(movementRows.filter({ hasText: openingReference })).toHaveCount(1);

  // Supplier receipt +5, sale -3, then a positive stock-count adjustment +2.
  await recordMovement({
    type: "purchase_receipt",
    quantity: 5,
    reference: `E2E-RECEIPT-${runId}`,
    key: `shopera-e2e-${runId}-receipt`,
  });
  await expectBalance(15, 0, 15);

  await recordMovement({
    type: "sale",
    quantity: 3,
    reference: `E2E-SALE-${runId}`,
    key: `shopera-e2e-${runId}-sale`,
  });
  await expectBalance(12, 0, 12);

  await recordMovement({
    type: "adjustment",
    quantity: 1,
    adjustment: 2,
    reference: `E2E-ADJUSTMENT-${runId}`,
    key: `shopera-e2e-${runId}-adjustment`,
  });
  await expectBalance(14, 0, 14);

  // Reservation and release preserve the distinction between on-hand and available units.
  await recordMovement({
    type: "reservation",
    quantity: 4,
    reference: `E2E-RESERVE-${runId}`,
    key: `shopera-e2e-${runId}-reservation`,
  });
  await expectBalance(14, 4, 10);

  await recordMovement({
    type: "reservation_release",
    quantity: 1,
    reference: `E2E-RELEASE-${runId}`,
    key: `shopera-e2e-${runId}-release`,
  });
  await expectBalance(14, 3, 11);

  await recordMovement({
    type: "sale",
    quantity: 2,
    reference: `E2E-RESERVED-SALE-${runId}`,
    key: `shopera-e2e-${runId}-reserved-sale`,
    consumeReserved: true,
  });
  await expectBalance(12, 1, 11);

  // The form's whole-unit/minimum rule must reject zero before a server action is submitted.
  await movementType.selectOption("purchase_receipt");
  await quantity.fill("0");
  await reference.fill(`E2E-INVALID-${runId}`);
  await idempotencyKey.fill(`shopera-e2e-${runId}-invalid`);
  expect(await quantity.evaluate((input) => (input as HTMLInputElement).checkValidity())).toBe(false);
  await recordButton.click();
  await expectBalance(12, 1, 11);
  await expect(movementRows.filter({ hasText: `E2E-INVALID-${runId}` })).toHaveCount(0);

  // Seven distinct movements should remain in the audit trail; the opening retry added none.
  await expect(movementRows.filter({ hasText: `E2E-${runId}` })).toHaveCount(7);
});
