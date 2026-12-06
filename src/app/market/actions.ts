"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";

function formString(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value.trim() : "";
}

function safeReturnPath(value: string): string {
  if (!value.startsWith("/") || value.startsWith("//") || value.includes("\\")) {
    return "/shop";
  }
  return value;
}

export async function setStorefrontMarketAction(formData: FormData) {
  const marketCode = formString(formData, "marketCode").toUpperCase();
  const currencyCode = formString(formData, "currencyCode").toUpperCase();
  const { listStorefrontMarketOptions } = await import("@/modules/markets/services/markets");
  const options = await listStorefrontMarketOptions();
  const market = options.find((option) => option.code.toUpperCase() === marketCode);
  const currency = market?.currencies.find((item) => item.code.toUpperCase() === currencyCode);

  if (!market || !currency) {
    throw new Error("Choose a currently active market and a currency enabled for that market.");
  }

  const cookieJar = await cookies();
  const cookieOptions = {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
  };
  cookieJar.set("shopera_market", market.code, cookieOptions);
  cookieJar.set("shopera_currency", currency.code, cookieOptions);

  redirect(safeReturnPath(formString(formData, "returnTo")));
}
