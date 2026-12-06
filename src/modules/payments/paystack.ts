import { createHmac, timingSafeEqual } from "node:crypto";
import { env } from "@/shared/config/env";

interface PaystackApiResult<T> {
  status: boolean;
  message?: string;
  data?: T;
}

export interface PaystackVerification {
  reference: string;
  status: string;
  amount: number;
  requestedAmount: number;
  fees: number;
  currency: string;
}

function requireSecretKey() {
  if (!env.PAYSTACK_SECRET_KEY) {
    throw new Error("Paystack is not configured in this environment.");
  }
  return env.PAYSTACK_SECRET_KEY;
}

export async function initializePaystackTransaction(input: {
  email: string;
  amountMinor: number;
  currency: string;
  reference: string;
  callbackUrl: string;
  orderNumber: string;
}) {
  const secret = requireSecretKey();
  const response = await fetch("https://api.paystack.co/transaction/initialize", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${secret}`,
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify({
      email: input.email,
      amount: String(input.amountMinor),
      currency: input.currency,
      reference: input.reference,
      callback_url: input.callbackUrl,
      metadata: { order_number: input.orderNumber },
    }),
    cache: "no-store",
    signal: AbortSignal.timeout(12_000),
  });
  const result = await response.json() as PaystackApiResult<{
    authorization_url?: string;
    reference?: string;
  }>;
  const authorizationUrl = result.data?.authorization_url;
  if (!response.ok || !result.status || !authorizationUrl ||
      !authorizationUrl.startsWith("https://checkout.paystack.com/") ||
      result.data?.reference !== input.reference) {
    throw new Error("Paystack could not initialize this payment. No payment has been confirmed.");
  }
  return authorizationUrl;
}

export async function verifyPaystackTransaction(reference: string): Promise<PaystackVerification> {
  const secret = requireSecretKey();
  const response = await fetch(
    `https://api.paystack.co/transaction/verify/${encodeURIComponent(reference)}`,
    {
      method: "GET",
      headers: { Authorization: `Bearer ${secret}`, Accept: "application/json" },
      cache: "no-store",
      signal: AbortSignal.timeout(12_000),
    },
  );
  const result = await response.json() as PaystackApiResult<{
    reference?: string;
    status?: string;
    amount?: number;
    requested_amount?: number;
    fees?: number;
    currency?: string;
  }>;
  const data = result.data;
  if (!response.ok || !result.status || !data ||
      data.reference !== reference ||
      typeof data.status !== "string" ||
      typeof data.amount !== "number" || !Number.isSafeInteger(data.amount) || data.amount < 0 ||
      typeof data.requested_amount !== "number" || !Number.isSafeInteger(data.requested_amount) || data.requested_amount < 0 ||
      typeof data.fees !== "number" || !Number.isSafeInteger(data.fees) || data.fees < 0 ||
      data.amount !== (data.requested_amount as number) + (data.fees as number) ||
      typeof data.currency !== "string") {
    throw new Error("Payment verification is temporarily unavailable. The order remains unconfirmed.");
  }
  return {
    reference: data.reference,
    status: data.status,
    amount: data.amount as number,
    requestedAmount: data.requested_amount as number,
    fees: data.fees as number,
    currency: data.currency,
  };
}

/** Paystack signs the raw request body with the API secret key. */
export function verifyPaystackWebhookSignature(rawBody: string, signature: string | null) {
  if (!env.PAYSTACK_SECRET_KEY || !signature) return false;
  const expected = createHmac("sha512", env.PAYSTACK_SECRET_KEY).update(rawBody).digest("hex");
  const actualBuffer = Buffer.from(signature, "utf8");
  const expectedBuffer = Buffer.from(expected, "utf8");
  return actualBuffer.length === expectedBuffer.length &&
    timingSafeEqual(actualBuffer, expectedBuffer);
}
