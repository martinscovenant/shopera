import { createHmac } from "node:crypto";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";

describe("Paystack server adapter", () => {
  let adapter: typeof import("../../src/modules/payments/paystack");

  beforeAll(async () => {
    // The provider adapter reads validated server environment at module load.
    process.env.DATABASE_URL ??= "postgresql://shopera:shopera@127.0.0.1:5432/shopera_test_unit";
    process.env.SESSION_SECRET ??= "unit-test-only-shopera-session-secret-value";
    process.env.PAYSTACK_SECRET_KEY ??= "sk_test_unit_placeholder";
    adapter = await import("../../src/modules/payments/paystack");
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("initializes NGN payment using server-calculated minor units and the server secret", async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({
      status: true,
      data: {
        authorization_url: "https://checkout.paystack.com/ci-test-token",
        reference: "SH-CI-PAYMENT-001",
      },
    }), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);

    const url = await adapter.initializePaystackTransaction({
      email: "checkout-ci@example.com",
      amountMinor: 320000,
      currency: "NGN",
      reference: "SH-CI-PAYMENT-001",
      callbackUrl: "http://localhost:3000/api/payments/paystack/callback",
      orderNumber: "SH-20261205-CI0001",
    });

    expect(url).toBe("https://checkout.paystack.com/ci-test-token");
    expect(fetchMock).toHaveBeenCalledWith(
      "https://api.paystack.co/transaction/initialize",
      expect.objectContaining({
        method: "POST",
        headers: expect.objectContaining({
          Authorization: `Bearer ${process.env.PAYSTACK_SECRET_KEY}`,
        }),
        body: expect.stringContaining('"amount":"320000"'),
      }),
    );
  });

  it("verifies a transaction with Paystack and returns the verified amount and currency", async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({
      status: true,
      data: {
        reference: "SH-CI-PAYMENT-002",
        status: "success",
        amount: 320000,
        requested_amount: 320000,
        fees: 0,
        currency: "NGN",
      },
    }), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);

    await expect(adapter.verifyPaystackTransaction("SH-CI-PAYMENT-002")).resolves.toEqual({
      reference: "SH-CI-PAYMENT-002",
      status: "success",
      amount: 320000,
      requestedAmount: 320000,
      fees: 0,
      currency: "NGN",
    });
    expect(fetchMock).toHaveBeenCalledWith(
      "https://api.paystack.co/transaction/verify/SH-CI-PAYMENT-002",
      expect.objectContaining({ method: "GET" }),
    );
  });

  it("rejects a verification response for a different payment reference", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify({
      status: true,
      data: {
        reference: "SOMEONE-ELSES-REFERENCE",
        status: "success",
        amount: 320000,
        requested_amount: 320000,
        fees: 0,
        currency: "NGN",
      },
    }), { status: 200 })));

    await expect(adapter.verifyPaystackTransaction("SH-CI-PAYMENT-003"))
      .rejects.toThrow("Payment verification is temporarily unavailable");
  });

  it("rejects a gross amount that does not reconcile with requested amount plus fees", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify({
      status: true,
      data: {
        reference: "SH-CI-PAYMENT-005",
        status: "success",
        amount: 3360407,
        requested_amount: 3300000,
        fees: 60406,
        currency: "NGN",
      },
    }), { status: 200 })));

    await expect(adapter.verifyPaystackTransaction("SH-CI-PAYMENT-005"))
      .rejects.toThrow("Payment verification is temporarily unavailable");
  });

  it("validates webhook HMAC against the Paystack secret key", () => {
    const body = JSON.stringify({ event: "charge.success", data: { reference: "SH-CI-PAYMENT-004" } });
    const secret = process.env.PAYSTACK_SECRET_KEY ?? "";
    const signature = createHmac("sha512", secret).update(body).digest("hex");

    expect(adapter.verifyPaystackWebhookSignature(body, signature)).toBe(true);
    expect(adapter.verifyPaystackWebhookSignature(body, "invalid-signature")).toBe(false);
    expect(adapter.verifyPaystackWebhookSignature(body, null)).toBe(false);
  });
});
