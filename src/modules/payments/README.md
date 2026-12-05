# Payments module

Owns payment provider adapters, server-side verification and webhook signature validation.

- Paystack transaction initialization is server-side; the secret key never reaches the browser.
- NGN payments use integer minor units (kobo) and the order total calculated from the active server-side price list plus the configured delivery fee.
- Callback redirects and webhook payloads are not proof of payment. The server calls Paystack Verify Transaction and matches reference, amount and currency before committing a sale.
- The charge.success and charge.failed webhook events are authenticated against the raw request body using the Paystack signature header.
- Payment event keys and order row locks make callback/webhook retries safe.
- Use test keys in local development. Live keys and a public HTTPS webhook endpoint are launch-time configuration, not part of this batch.
