import { NextResponse } from "next/server";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const rawBody = await request.text();
  const { verifyPaystackWebhookSignature } = await import("@/modules/payments/paystack");
  const signature = request.headers.get("x-paystack-signature")
    || request.headers.get("paystack-signature");
  if (!verifyPaystackWebhookSignature(rawBody, signature)) {
    return NextResponse.json({ error: "Invalid webhook signature." }, { status: 401 });
  }

  let payload: { event?: string; data?: { reference?: string } };
  try {
    payload = JSON.parse(rawBody) as typeof payload;
  } catch {
    return NextResponse.json({ error: "Invalid webhook payload." }, { status: 400 });
  }

  if (payload.event !== "charge.success" && payload.event !== "charge.failed") {
    return NextResponse.json({ received: true });
  }
  const reference = payload.data?.reference;
  if (!reference || !/^[A-Za-z0-9.=\-]{1,100}$/.test(reference)) {
    return NextResponse.json({ error: "Payment reference is missing." }, { status: 400 });
  }

  try {
    const [{ verifyPaystackTransaction }, { processPaystackVerification }] = await Promise.all([
      import("@/modules/payments/paystack"),
      import("@/modules/orders/services/orders"),
    ]);
    // Never trust a webhook body alone. Verify the transaction directly with Paystack.
    const verification = await verifyPaystackTransaction(reference);
    await processPaystackVerification(verification);
    return NextResponse.json({ received: true });
  } catch {
    return NextResponse.json({ error: "Payment event could not be reconciled yet." }, { status: 502 });
  }
}
