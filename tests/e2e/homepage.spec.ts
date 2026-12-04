import { expect, test } from "@playwright/test";

test("homepage presents the Shopera brand and departments", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveTitle(/Shopera/);
  await expect(page.getByRole("heading", { name: /Discover more/i })).toBeVisible();
  await expect(page.getByRole("heading", { name: /Find your favourite/i })).toBeVisible();
});
