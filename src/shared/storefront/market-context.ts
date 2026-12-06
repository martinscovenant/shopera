import "server-only";

import { cache } from "react";
import { cookies } from "next/headers";
export const getStorefrontMarketState = cache(async () => {
  const cookieJar = await cookies();
  const { listStorefrontMarketOptions, selectStorefrontMarket } =
    await import("@/modules/markets/services/markets");
  const options = await listStorefrontMarketOptions();
  const selected = selectStorefrontMarket(
    options,
    cookieJar.get("shopera_market")?.value,
    cookieJar.get("shopera_currency")?.value,
  );

  return { options, selected };
});
