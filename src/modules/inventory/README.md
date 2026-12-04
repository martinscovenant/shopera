# Inventory module

Owns stock locations, per-variant balances and the stock movement ledger.

- A stock location has a unique code; a partial unique index allows at most one default location.
- The first stock location is automatically made the default. Creating later locations does not change the default unless explicitly requested.
- Default-location creation is serialized with a PostgreSQL transaction advisory lock to protect simultaneous first-location setup.
- Inventory is tracked per product variant and stock location.
- On-hand, reserved and reorder-point quantities are whole numbers. Database checks prevent negative balances and reservations exceeding on-hand stock.
- Available stock is calculated as on-hand minus reserved.
- Every movement records on-hand and/or reserved deltas with a movement type, optional reason/reference and optional idempotency key.
- Movement direction is validated in the module and again by PostgreSQL constraints.
- The movement ledger is append-only. Migration `0002_stock-movement-append-only.sql` installs database-level UPDATE/DELETE/TRUNCATE protection; it has been applied and verified on the local `shopera_dev` database.
- The inventory balance update and movement insert happen in one database transaction. A row lock protects concurrent updates to the same variant/location balance.
- An idempotency key is claimed before a balance is changed. A concurrent retry with the same key returns the original movement without applying a second balance change; reusing a key for a different movement is rejected.

The services in `services/` are the supported write/read boundary. Do not allow other modules to update inventory balances or movement rows directly.

Returns must be inspected before being restocked. A customer return is not sellable stock until a positive `customer_return_restock` movement is recorded after inspection.
