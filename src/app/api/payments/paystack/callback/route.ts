import { NextResponse } from "next/server";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const reference = url.searchParams.get("reference") || url.searchParams.get("trxref");
  if (!reference || !/^[A-Za-z0-9.=\-]{1,100}$/.test(reference)) {
    return NextResponse.redirect(new URL("/checkout?payment=reference-missing", request.url), 303);
  }

  const [{ findOrderByPaymentReference, processPaystackVerification }, { verifyPaystackTransaction }] = await Promise.all([
    import("@/modules/orders/services/orders"),
    import("@/modules/payments/paystack"),
  ]);
  const order = await findOrderByPaymentReference(reference);
  if (!order) {
    return NextResponse.redirect(new URL("/checkout?payment=order-not-found", request.url), 303);
  }

  try {
    const verification = await verifyPaystackTransaction(reference);
    await processPaystackVerification(verification);
    return NextResponse.redirect(new URL(`/orders/${order.order_number}`, request.url), 303);
  } catch {
    // A temporary verification outage is not proof of failure; keep the order
    // pending and let the customer retry or let the signed webhook reconcile it.
    return NextResponse.redirect(
      new URL(`/orders/${order.order_number}?payment=verification-pending`, request.url),
      303,
    );
  }
}
