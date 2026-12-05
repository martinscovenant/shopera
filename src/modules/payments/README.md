# Payments module

Owns payment provider adapters, server-side verification and webhook signature validation.

- Paystack transaction initialization is server-side; the secret key never reaches the browser.
- NGN payments use integer minor units (kobo) and the order total calculated from the active server-side price list plus the configured delivery fee.
- Callback redirects and webhook payloads are not proof of payment. The server calls Paystack Verify Transaction and matches reference, amount and currency before committing a sale.
- The charge.success and charge.failed webhook events are authenticated against the raw request body using the Paystack signature header.
- Payment event keys and order row locks make callback/webhook retries safe.
- Use test keys in local development. Live keys and a public HTTPS webhook endpoint are launch-time configuration, not part of this batch.


## Customer-paid Paystack fees

Shopera requires Paystack Settings → Preferences → Transaction fees → Pass fees to customers to be enabled and PAYSTACK_PASS_FEES_TO_CUSTOMERS=true in its environment. This is an account-level setting; Shopera does not change it.

Shopera sends Paystack the original order total (items plus delivery), not a grossed-up estimate. Paystack adds the actual fee on hosted checkout. Shopera shows an estimated local NGN fee before redirect and tells customers the exact final amount is confirmed by Paystack. The private order page records the verified requested amount, actual processing fee and full amount charged.

A successful verification is fulfilled only when the reference matches, requested_amount equals the Shopera order total, amount reconciles exactly to requested_amount + fees, currency is NGN and the stock reservation is still valid. A paid transaction failing any check is sent to manual refund review; stock is not consumed.
