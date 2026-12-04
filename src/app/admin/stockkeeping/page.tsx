import { assertLocalAdminAccess } from "@/shared/config/local-admin-guard";
import {
  createStockLocationAction,
  recordStockMovementAction,
} from "../actions";

export const dynamic = "force-dynamic";

const movementLabels: Record<string, string> = {
  opening_balance: "Opening balance",
  purchase_receipt: "Purchase receipt",
  sale: "Sale",
  reservation: "Reserve stock",
  reservation_release: "Release reservation",
  adjustment: "Stock adjustment",
  write_off: "Write-off",
  customer_return_restock: "Inspected customer return",
};

export default async function StockkeepingAdminPage() {
  assertLocalAdminAccess();

  const {
    listActiveStockLocations,
    listActiveVariantsForStock,
    listInventoryOverview,
    listRecentStockMovements,
  } = await import("@/modules/inventory/services/stock-locations");

  const [locations, variants, inventory, movements] = await Promise.all([
    listActiveStockLocations(),
    listActiveVariantsForStock(),
    listInventoryOverview(),
    listRecentStockMovements(),
  ]);

  const lowStockCount = inventory.filter((row) => row.isLowStock).length;
  const totalAvailable = inventory.reduce((sum, row) => sum + row.available, 0);

  return (
    <div className="admin-page">
      <div className="admin-page-heading">
        <div>
          <p className="admin-kicker">SHOPERA / STOCK OPERATIONS</p>
          <h1>Stockkeeping</h1>
          <p className="admin-lead">Track what Shopera owns, what is reserved and what is ready to sell.</p>
        </div>
        <div className="admin-stat">
          <strong>{totalAvailable.toLocaleString("en-NG")}</strong>
          <span>Available units across locations</span>
        </div>
      </div>

      <div className="admin-metric-grid">
        <div className="admin-metric"><span>Tracked variants</span><strong>{inventory.length}</strong></div>
        <div className="admin-metric"><span>Stock locations</span><strong>{locations.length}</strong></div>
        <div className="admin-metric"><span>Low / reorder alerts</span><strong>{lowStockCount}</strong></div>
      </div>

      <div className="admin-grid admin-grid-two">
        <section className="admin-panel">
          <div className="admin-panel-heading"><div><p className="admin-kicker">01 / STORAGE</p><h2>Stock locations</h2></div></div>
          <form action={createStockLocationAction} className="admin-form">
            <label>Location code<input name="code" required maxLength={32} placeholder="e.g. SHOPERA-HQ" /></label>
            <label>Location name<input name="name" required maxLength={120} placeholder="Main Shopera stockroom" /></label>
            <label>Description<textarea name="description" rows={2} maxLength={2000} /></label>
            <label className="admin-checkbox"><input name="isDefault" type="checkbox" /> Make this the default location</label>
            <button className="admin-button" type="submit">Create location</button>
          </form>
          <div className="admin-record-list">
            {locations.length === 0 ? <p className="admin-empty">Create your first stock location. Shopera starts with one physical stockroom.</p> : locations.map((location) => (
              <div className="admin-record" key={location.id}>
                <div><strong>{location.name}</strong><span>{location.code}</span></div>
                {location.isDefault ? <span className="admin-status admin-status-active">Default</span> : <span className="admin-record-meta">Active</span>}
              </div>
            ))}
          </div>
        </section>

        <section className="admin-panel">
          <div className="admin-panel-heading"><div><p className="admin-kicker">02 / MOVEMENTS</p><h2>Record stock change</h2></div></div>
          {locations.length === 0 || variants.length === 0 ? (
            <p className="admin-notice">Create a stock location and at least one product variant before recording stock movements.</p>
          ) : (
            <form action={recordStockMovementAction} className="admin-form">
              <label>Product variant
                <select name="variantId" required defaultValue="">
                  <option value="" disabled>Select product / variant</option>
                  {variants.map((variant) => {
                    const options = Object.entries(variant.optionValues).map(([key, value]) => `${key}: ${value}`).join(" · ");
                    return <option key={variant.id} value={variant.id}>{variant.productName}{options ? ` — ${options}` : ""}{variant.sku ? ` · ${variant.sku}` : ""}</option>;
                  })}
                </select>
              </label>
              <label>Stock location
                <select name="stockLocationId" required defaultValue={locations.find((location) => location.isDefault)?.id ?? locations[0].id}>
                  {locations.map((location) => <option key={location.id} value={location.id}>{location.name}</option>)}
                </select>
              </label>
              <label>Movement type
                <select name="movementType" defaultValue="purchase_receipt">
                  {Object.entries(movementLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                </select>
              </label>
              <label>Quantity <span className="admin-optional">Whole units</span><input name="quantity" type="number" min={1} step={1} defaultValue={1} required /></label>
              <label>Adjustment delta <span className="admin-optional">Only for adjustments; use + or -</span><input name="adjustmentDelta" type="number" step={1} placeholder="e.g. -2 or 5" /></label>
              <label>Reference <span className="admin-optional">Optional</span><input name="reference" maxLength={120} placeholder="Receipt or count reference" /></label>
              <label>Reason <span className="admin-optional">Optional</span><input name="reason" maxLength={2000} placeholder="Why is stock changing?" /></label>
              <label>Idempotency key <span className="admin-optional">Optional</span><input name="idempotencyKey" maxLength={160} placeholder="Unique key for safe retries" /></label>
              <label className="admin-checkbox"><input name="consumeReserved" type="checkbox" /> Sale consumes previously reserved units</label>
              <button className="admin-button" type="submit">Record movement</button>
            </form>
          )}
          <p className="admin-help">Every movement updates the balance and writes an audit entry in one transaction. Historical movements are not editable.</p>
        </section>
      </div>

      <section className="admin-panel admin-product-panel">
        <div className="admin-panel-heading"><div><p className="admin-kicker">03 / ON-HAND VIEW</p><h2>Inventory levels</h2></div><span className="admin-count">{inventory.length}</span></div>
        {inventory.length === 0 ? <p className="admin-empty">Inventory levels appear when the first stock movement is recorded.</p> : (
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead><tr><th>Product / variant</th><th>Location</th><th>On hand</th><th>Reserved</th><th>Available</th><th>Reorder at</th><th>Status</th></tr></thead>
              <tbody>{inventory.map((row) => (
                <tr key={row.inventoryLevelId}>
                  <td><strong>{row.productName}</strong><span>{Object.entries(row.optionValues).map(([key, value]) => `${key}: ${value}`).join(" · ") || "Standard"}{row.sku ? ` · ${row.sku}` : ""}</span></td>
                  <td>{row.locationName}</td>
                  <td>{row.onHand}</td><td>{row.reserved}</td><td><strong>{row.available}</strong></td><td>{row.reorderPoint}</td>
                  <td><span className={row.isLowStock ? "admin-status admin-status-low" : "admin-status admin-status-active"}>{row.isLowStock ? "Reorder" : "Healthy"}</span></td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        )}
      </section>

      <section className="admin-panel admin-product-panel">
        <div className="admin-panel-heading"><div><p className="admin-kicker">04 / AUDIT TRAIL</p><h2>Recent stock movements</h2></div><span className="admin-count">{movements.length}</span></div>
        {movements.length === 0 ? <p className="admin-empty">No stock movements recorded yet.</p> : (
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead><tr><th>When</th><th>Product</th><th>Location</th><th>Movement</th><th>On-hand Δ</th><th>Reserved Δ</th><th>Reference</th></tr></thead>
              <tbody>{movements.map((movement) => (
                <tr key={movement.id}>
                  <td>{movement.createdAt.toLocaleString("en-NG")}</td>
                  <td><strong>{movement.productName}</strong><span>{movement.sku || "No SKU"}</span></td>
                  <td>{movement.locationName}</td>
                  <td>{movementLabels[movement.movementType] ?? movement.movementType}</td>
                  <td>{movement.onHandDelta > 0 ? "+" : ""}{movement.onHandDelta}</td>
                  <td>{movement.reservedDelta > 0 ? "+" : ""}{movement.reservedDelta}</td>
                  <td>{movement.reference || "—"}</td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        )}
      </section>
      <p className="admin-footnote">Local development preview only. Purchase orders, batches, expiry tracking and staff attribution will be added in later stockkeeping work.</p>
    </div>
  );
}
