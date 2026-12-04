"use server";

import { revalidatePath } from "next/cache";
import { assertLocalAdminAccess } from "@/shared/config/local-admin-guard";
import { parseMoneyToMinorUnits } from "@/modules/pricing/utils/money";

function formString(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value.trim() : "";
}

function requiredNumber(formData: FormData, key: string): number {
  const raw = formData.get(key);
  if (typeof raw !== "string" || !/^\\d+$/.test(raw.trim())) {
    throw new Error(`${key} must be a whole number`);
  }
  const value = Number(raw);
  if (!Number.isSafeInteger(value)) throw new Error(`${key} must be a safe whole number`);
  return value;
}

export async function createMarketAction(formData: FormData) {
  assertLocalAdminAccess();

  const { createMarket } = await import("@/modules/markets/services/markets");

  await createMarket({
    name: formString(formData, "name"),
    code: formString(formData, "code"),
    countryName: formString(formData, "countryName"),
    countryIso2: formString(formData, "countryIso2"),
    countryIso3: formString(formData, "countryIso3"),
    currencyCode: formString(formData, "currencyCode"),
    currencyName: formString(formData, "currencyName"),
    minorUnit: requiredNumber(formData, "minorUnit"),
  });

  revalidatePath("/admin/pricing");
}

export async function enableMarketCurrencyAction(formData: FormData) {
  assertLocalAdminAccess();

  const { enableMarketCurrency } = await import("@/modules/markets/services/markets");

  await enableMarketCurrency({
    marketId: formString(formData, "marketId"),
    currencyCode: formString(formData, "currencyCode"),
    currencyName: formString(formData, "currencyName"),
    minorUnit: requiredNumber(formData, "minorUnit"),
  });

  revalidatePath("/admin/pricing");
}

export async function createMarketPriceListAction(formData: FormData) {
  assertLocalAdminAccess();
  const { createMarketPriceList } = await import("@/modules/pricing/services/pricing");
  const [marketId, currencyCode] = formString(formData, "marketCurrency").split("|");
  if (!marketId || !currencyCode) throw new Error("Select a market and enabled currency");

  const { createMarketPriceList } = await import("@/modules/pricing/services/pricing");

  await createMarketPriceList({
    marketId,
    currencyCode,
    code: formString(formData, "code"),
    name: formString(formData, "name"),
    isDefault: formData.get("isDefault") === "on",
  });

  revalidatePath("/admin/pricing");
}

export async function setVariantPriceAction(formData: FormData) {
  assertLocalAdminAccess();

  const priceListId = formString(formData, "priceListId");
  const { getPriceListCurrencyDetails, setVariantPrice } = await import("@/modules/pricing/services/pricing");
  const currency = await getPriceListCurrencyDetails(priceListId);
  const rawAmount = formString(formData, "amount");
  const rawCompareAt = formString(formData, "compareAt");

  const amountMinor = parseMoneyToMinorUnits(rawAmount, currency.minorUnit);
  const compareAtMinor = rawCompareAt
    ? parseMoneyToMinorUnits(rawCompareAt, currency.minorUnit)
    : null;

  await setVariantPrice({
    priceListId,
    variantId: formString(formData, "variantId"),
    amountMinor,
    compareAtMinor,
  });

  revalidatePath("/admin/pricing");
}
