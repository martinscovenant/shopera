# Checkout module

Owns cart validation, delivery details, order submission orchestration and the customer checkout experience.

- The browser submits only variant IDs and quantities. Current market prices, active product/media publication, market currency and stock are re-read on the server.
- Initial online checkout supports the Nigeria market in NGN only.
- A delivery fee must be configured with SHOPERA_DEFAULT_DELIVERY_FEE_NGN_MINOR; no fee or exchange rate is invented.
- An active default stock location and sufficient recorded stock are required before the order is accepted.
- Order creation, order-line snapshots and stock reservation are committed atomically.
- Pending payment reservations expire after 20 minutes. Configure CRON_SECRET and periodically call POST /api/cron/expire-checkouts with an Authorization: Bearer header to release abandoned reservations.
- Paystack credentials are required before the checkout action is enabled. The webhook endpoint is /api/payments/paystack/webhook.
- A late or mismatched successful payment is flagged as `refund_required`; the system never fulfils an order using an expired reservation.
- Staging and production credentials, delivery pricing, webhook registration and database migration must be configured and reviewed separately before launch.
