# Inventory module

Owns stock locations, per-variant balances and the stock movement ledger.

- A stock location has a unique code; a partial unique index allows at most one default location.
- Inventory is tracked per product variant and stock location.
- On-hand, reserved and reorder-point quantities are whole numbers. Database checks prevent negative balances and reservations exceeding on-hand stock.
- Available stock is calculated as on-hand minus reserved.
- Every movement records on-hand and/or reserved deltas with a movement type, optional reason/reference and optional idempotency key.
- Movement direction is validated in the module and again by PostgreSQL constraints.
- The movement ledger is append-only. The inventory balance update and movement insert happen in one database transaction.
- A row lock protects concurrent updates to the same variant/location balance. Idempotency keys prevent replaying an identical operation; reusing a key for a different operation is rejected.

The services in `services/` are the supported write/read boundary. Do not allow other modules to update inventory balances or movement rows directly.

Returns must be inspected before being restocked. A customer return is not sellable stock until a positive `customer_return_restock` movement is recorded after inspection.
