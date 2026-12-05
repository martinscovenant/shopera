import { NextResponse } from "next/server";
import { checkoutRequestSchema } from "@/modules/checkout/validation/checkout";
import {
  createAndReserveCheckoutOrder,
  checkoutAccessCookie,
  savePaymentAuthorizationUrl,
  releasePendingOrder,
} from "@/modules/orders/services/orders";
import { initializePaystackTransaction } from "@/modules/payments/paystack";
import { getStorefrontMarketState } from "@/shared/storefront/market-context";
import { env } from "@/shared/config/env";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const origin = request.headers.get("origin");
  if (origin && origin !== new URL(request.url).origin) {
    return NextResponse.json({ error: "This checkout request is not allowed." }, { status: 403 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Enter your checkout details and try again." }, { status: 400 });
  }

  const parsed = checkoutRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Some checkout details are missing or invalid." }, { status: 400 });
  }

  if (!env.PAYSTACK_SECRET_KEY) {
    return NextResponse.json({ error: "Online payment is not configured in this environment yet." }, { status: 503 });
  }

  try {
    const marketState = await getStorefrontMarketState();
    const market = marketState.selected;
    if (!market || market.code !== parsed.data.marketCode ||
        market.currencyCode !== parsed.data.currencyCode) {
      return NextResponse.json({
        error: "Your selected market changed. Review your bag and try checkout again.",
      }, { status: 409 });
    }

    const order = await createAndReserveCheckoutOrder(parsed.data, market);
    let authorizationUrl = order.authorizationUrl;

    if (order.existing && !authorizationUrl) {
      return NextResponse.json({
        error: "Your payment session is still being prepared. Submit again in a moment.",
      }, { status: 409 });
    }

    if (!authorizationUrl) {
      try {
        authorizationUrl = await initializePaystackTransaction({
          email: parsed.data.customer.email,
          amountMinor: order.totalMinor,
          currency: order.currencyCode,
          reference: order.paymentReference,
          callbackUrl: `${env.APP_URL.replace(/\/$/, "")}/api/payments/paystack/callback`,
          orderNumber: order.orderNumber,
        });
        await savePaymentAuthorizationUrl(order.id, authorizationUrl);
      } catch (error) {
        await releasePendingOrder(order.id, "Paystack transaction initialization failed");
        throw error;
      }
    }

    const response = NextResponse.json({
      authorizationUrl,
      orderNumber: order.orderNumber,
    });
    response.cookies.set(checkoutAccessCookie.name(order.orderNumber), order.accessToken, {
      httpOnly: true,
      secure: env.NODE_ENV === "production",
      sameSite: "lax",
      path: `/orders/${order.orderNumber}`,
      maxAge: checkoutAccessCookie.maxAgeSeconds,
    });
    return response;
  } catch (error) {
    const message = error instanceof Error ? error.message : "Checkout could not be started. Please try again.";
    const status = /not configured|currently available|not active|no active default|no stock|not enough available|no longer available|too large|invalid|already been|already used|expired|reserved/i.test(message)
      ? 409
      : 502;
    return NextResponse.json({ error: message }, { status });
  }
}
