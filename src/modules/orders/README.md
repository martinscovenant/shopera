# Orders module

Owns customer order records, order-line snapshots, payment status transitions and order access.

- Checkout creates a pending-payment order and immutable product/variant/price snapshots.
- Order submission re-reads the active market price list and product media; client-supplied prices are never trusted.
- The order and inventory reservation commit in one PostgreSQL transaction through the inventory module reservation interface.
- Every order detail page requires a high-entropy, HTTP-only, order-scoped access cookie. Only a SHA-256 hash and an authenticated encrypted copy of the token are stored.
- Order numbers and payment references are not sufficient by themselves to read order details.
- Payment verification is idempotent. A verified payment consumes its reservation once; failed or expired pending orders release reservations through append-only stock movements.
- If funds arrive after a reservation expires, or the verified amount/currency differs from the order, the order enters `refund_required` for manual review and is never fulfilled automatically.
- Guest order history across multiple orders is deferred until customer identity and verified email access are implemented.
