import { estimateNigeriaPaystackFeeMinor } from "@/modules/payments/paystack-fees";
import Link from "next/link";
import { StorefrontHeader } from "@/components/storefront-header";
import { StorefrontFooter } from "@/components/storefront-footer";
import { CheckoutForm } from "@/modules/checkout/components/checkout-form";

export const dynamic = "force-dynamic";

export default async function CheckoutPage() {
  const [{ env }, { getStorefrontMarketState }] = await Promise.all([
    import("@/shared/config/env"),
    import("@/shared/storefront/market-context"),
  ]);
  const marketState = await getStorefrontMarketState();
  const market = marketState.selected;
  const rawDeliveryFee = env.SHOPERA_DEFAULT_DELIVERY_FEE_NGN_MINOR;
  const parsedDeliveryFee = rawDeliveryFee === undefined ? null : Number(rawDeliveryFee);
  const deliveryFeeMinor = parsedDeliveryFee !== null && Number.isSafeInteger(parsedDeliveryFee)
    ? parsedDeliveryFee
    : null;
  const isNigeriaNaira = market?.code === "NG" && market.currencyCode === "NGN";
  const estimatedPaystackFeeMinor = isNigeriaNaira && deliveryFeeMinor !== null
    ? estimateNigeriaPaystackFeeMinor(deliveryFeeMinor)
    : null;
  const checkoutEnabled = Boolean(isNigeriaNaira && env.PAYSTACK_SECRET_KEY && env.PAYSTACK_PASS_FEES_TO_CUSTOMERS && deliveryFeeMinor !== null);
  const unavailableReason = !isNigeriaNaira
    ? "Online checkout is currently enabled for Nigeria and NGN only. Select Nigeria · NGN to continue."
    : !env.PAYSTACK_SECRET_KEY
      ? "Secure payment is not configured in this environment yet. Checkout will open after Paystack test credentials are configured."
      : !env.PAYSTACK_PASS_FEES_TO_CUSTOMERS
        ? "Customer-paid Paystack fees are not confirmed for this Shopera environment. Enable Pass fees to customers in Paystack Settings > Preferences, then set PAYSTACK_PASS_FEES_TO_CUSTOMERS=true locally."
        : deliveryFeeMinor === null
        ? "The Nigeria delivery fee has not been configured in this environment yet."
        : null;

  return (
    <>
      <div className="announcement-bar">A considered collection, selected for you <span>—</span> Discover Shopera</div>
      <StorefrontHeader returnTo="/checkout" />
      <main className="checkout-page">
        <div className="storefront-breadcrumb">
          <Link href="/">Home</Link><span>/</span><Link href="/shop">Shop</Link><span>/</span><span>Checkout</span>
        </div>
        <header className="checkout-page-heading">
          <p className="eyebrow"><span className="eyebrow-line" /> THE FINAL DETAILS</p>
          <h1>Make it <em>yours.</em></h1>
          <p>Confirm your details and delivery address before continuing to secure payment.</p>
        </header>
        <CheckoutForm
          marketCode={market?.code ?? null}
          currencyCode={market?.currencyCode ?? null}
          marketName={market?.name ?? null}
          minorUnit={market?.minorUnit ?? null}
          deliveryFeeMinor={isNigeriaNaira ? deliveryFeeMinor : null}
          estimatedPaystackFeeMinor={estimatedPaystackFeeMinor}
          checkoutEnabled={checkoutEnabled}
          unavailableReason={unavailableReason}
        />
      </main>
      <StorefrontFooter />
    </>
  );
}
