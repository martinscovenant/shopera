import { assertLocalAdminAccess } from "@/shared/config/local-admin-guard";
import { formatMinorUnits } from "@/modules/pricing/utils/money";
import {
  createMarketAction,
  createMarketPriceListAction,
  enableMarketCurrencyAction,
  setVariantPriceAction,
} from "./actions";

export const dynamic = "force-dynamic";

export default async function PricingAdminPage() {
  assertLocalAdminAccess();

  const { listMarketWorkspace } = await import("@/modules/markets/services/markets");
  const {
    listActiveVariantsForPricing,
    listEnabledMarketCurrencies,
    listMarketPriceLists,
    listPriceEntries,
    listRecentPriceChanges,
  } = await import("@/modules/pricing/services/pricing");

  const [markets, enabledCurrencies, priceLists, variants, entries, history] = await Promise.all([
    listMarketWorkspace(),
    listEnabledMarketCurrencies(),
    listMarketPriceLists(),
    listActiveVariantsForPricing(),
    listPriceEntries(),
    listRecentPriceChanges(),
  ]);

  return (
    <div className="admin-page">
      <div className="admin-page-heading">
        <div>
          <p className="admin-kicker">SHOPERA / COMMERCE OPERATIONS</p>
          <h1>Markets &amp; pricing</h1>
          <p className="admin-lead">Configure the countries Shopera serves and set an explicit selling price for each market and currency.</p>
        </div>
        <div className="admin-stat">
          <strong>{markets.filter((market) => market.isActive).length.toString().padStart(2, "0")}</strong>
          <span>Active markets</span>
        </div>
      </div>

      <section className="admin-panel">
        <div className="admin-panel-heading">
          <div><p className="admin-kicker">01 / MARKET ALLOWLIST</p><h2>Markets</h2></div>
          <span className="admin-count">{markets.length}</span>
        </div>
        <p className="admin-help">Nigeria / NGN is the initial active market. Add another country only when Shopera is ready to serve it.</p>
        <form action={createMarketAction} className="admin-form admin-product-form">
          <label>Market name<input name="name" required maxLength={100} placeholder="e.g. United Kingdom" /></label>
          <label>Market code<input name="code" required maxLength={32} placeholder="e.g. GB" /></label>
          <label>Country name<input name="countryName" required maxLength={120} placeholder="e.g. United Kingdom" /></label>
          <label>Country ISO2<input name="countryIso2" required minLength={2} maxLength={2} placeholder="GB" /></label>
          <label>Country ISO3<input name="countryIso3" required minLength={3} maxLength={3} placeholder="GBR" /></label>
          <label>Default currency code<input name="currencyCode" required minLength={3} maxLength={3} placeholder="GBP" /></label>
          <label>Currency name<input name="currencyName" required maxLength={80} placeholder="British Pound" /></label>
          <label>Minor-unit digits<input name="minorUnit" type="number" min={0} max={4} step={1} defaultValue={2} required /></label>
          <button className="admin-button" type="submit">Create market</button>
        </form>
        <div className="admin-record-list">
          {markets.length === 0 ? <p className="admin-empty">No markets configured yet.</p> : markets.map((market) => (
            <div className="admin-record" key={market.id}>
              <div>
                <strong>{market.name} ({market.code})</strong>
                <span>{market.countries.map((country) => `${country.name} · ${country.iso2}`).join(", ")}</span>
                <span>Default currency: {market.defaultCurrencyCode} · {market.defaultCurrencyName}</span>
                <span>Enabled currencies: {market.currencies.filter((currency) => currency.isEnabled).map((currency) => currency.currencyCode).join(", ") || "None"}</span>
              </div>
              <span className={market.isActive ? "admin-status admin-status-active" : "admin-record-meta"}>{market.isActive ? "Active" : "Inactive"}</span>
            </div>
          ))}
        </div>
      </section>

      <div className="admin-grid admin-grid-two">
        <section className="admin-panel">
          <div className="admin-panel-heading">
            <div><p className="admin-kicker">02 / CURRENCY OPTIONS</p><h2>Enable a currency</h2></div>
          </div>
          {markets.length === 0 ? <p className="admin-notice">Create a market before enabling currencies.</p> : (
            <form action={enableMarketCurrencyAction} className="admin-form">
              <label>Market<select name="marketId" required defaultValue="">
                <option value="" disabled>Select a market</option>
                {markets.filter((market) => market.isActive).map((market) => <option key={market.id} value={market.id}>{market.name} ({market.code})</option>)}
              </select></label>
              <label>Currency code<input name="currencyCode" required minLength={3} maxLength={3} placeholder="e.g. USD" /></label>
              <label>Currency name<input name="currencyName" required maxLength={80} placeholder="e.g. US Dollar" /></label>
              <label>Minor-unit digits<input name="minorUnit" type="number" min={0} max={4} step={1} defaultValue={2} required /></label>
              <button className="admin-button" type="submit">Enable currency</button>
            </form>
          )}
          <p className="admin-help">Enabling a currency does not convert existing prices. Shopera must set explicit prices in every enabled currency.</p>
        </section>

        <section className="admin-panel">
          <div className="admin-panel-heading">
            <div><p className="admin-kicker">03 / PRICE LISTS</p><h2>Create a price list</h2></div>
            <span className="admin-count">{priceLists.length}</span>
          </div>
          {enabledCurrencies.length === 0 ? <p className="admin-notice">Enable a currency for an active market first.</p> : (
            <form action={createMarketPriceListAction} className="admin-form">
              <label>Market and currency<select name="marketCurrency" required defaultValue="">
                <option value="" disabled>Select market / currency</option>
                {enabledCurrencies.map((item) => <option key={`${item.marketId}-${item.currencyCode}`} value={`${item.marketId}|${item.currencyCode}`}>{item.marketName} — {item.currencyName} ({item.currencyCode})</option>)}
              </select></label>
              <label>Price list name<input name="name" required maxLength={100} placeholder="e.g. Nigeria retail" /></label>
              <label>Price list code<input name="code" required maxLength={48} placeholder="e.g. NG-RETAIL-NGN-2026" /></label>
              <label className="admin-checkbox"><input name="isDefault" type="checkbox" /> Make this the default list for this currency</label>
              <button className="admin-button" type="submit">Create price list</button>
            </form>
          )}
          <div className="admin-record-list">
            {priceLists.map((list) => (
              <div className="admin-record" key={list.id}>
                <div><strong>{list.name}</strong><span>{list.marketName} · {list.currencyCode} · {list.code}</span></div>
                {list.isDefault ? <span className="admin-status admin-status-active">Default</span> : <span className="admin-record-meta">Additional list</span>}
              </div>
            ))}
          </div>
        </section>
      </div>

      <section className="admin-panel">
        <div className="admin-panel-heading">
          <div><p className="admin-kicker">04 / VARIANT PRICING</p><h2>Set a product price</h2></div>
        </div>
        {priceLists.filter((list) => list.isActive).length === 0 || variants.length === 0 ? (
          <p className="admin-notice">Create an active price list and at least one active variant before setting prices. Draft products can be priced safely while remaining hidden from customers.</p>
        ) : (
          <form action={setVariantPriceAction} className="admin-form admin-product-form">
            <label>Price list<select name="priceListId" required defaultValue="">
              <option value="" disabled>Select a market price list</option>
              {priceLists.filter((list) => list.isActive).map((list) => <option key={list.id} value={list.id}>{list.marketName} · {list.name} ({list.currencyCode})</option>)}
            </select></label>
            <label>Product variant<select name="variantId" required defaultValue="">
              <option value="" disabled>Select product / variant</option>
              {variants.map((variant) => {
                const options = Object.entries(variant.optionValues).map(([key, value]) => `${key}: ${value}`).join(" · ");
                const statusLabel = variant.productStatus === "draft" ? " · DRAFT (hidden from customers)" : "";
                return <option key={variant.id} value={variant.id}>{variant.productName}{statusLabel}{options ? ` — ${options}` : ""}{variant.sku ? ` · ${variant.sku}` : ""}</option>;
              })}
            </select></label>
            <label>Selling price<input name="amount" required inputMode="decimal" placeholder="e.g. 12500.00" /></label>
            <label>Compare-at price <span className="admin-optional">Optional; must be higher</span><input name="compareAt" inputMode="decimal" placeholder="e.g. 15000.00" /></label>
            <button className="admin-button" type="submit">Save variant price</button>
          </form>
        )}
        <p className="admin-help">Draft products may be priced before publication. Prices do not publish a product; publishing separately requires an active variant, a product image and an active Nigeria / NGN default price. Enter major currency units. Prices are never converted automatically.</p>
      </section>

      <section className="admin-panel admin-product-panel">
        <div className="admin-panel-heading">
          <div><p className="admin-kicker">05 / CURRENT PRICES</p><h2>Price entries</h2></div>
          <span className="admin-count">{entries.length}</span>
        </div>
        {entries.length === 0 ? <p className="admin-empty">No variant prices have been set yet.</p> : (
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead><tr><th>Product / variant</th><th>Market</th><th>Price list</th><th>Selling price</th><th>Compare-at</th><th>Updated</th></tr></thead>
              <tbody>{entries.map((entry) => (
                <tr key={entry.id}>
                  <td><strong>{entry.productName}</strong><span>{entry.sku || "No SKU"} · {Object.entries(entry.optionValues).map(([key, value]) => `${key}: ${value}`).join(" · ")}</span></td>
                  <td>{entry.marketName} ({entry.marketCode})</td>
                  <td>{entry.priceListName}</td>
                  <td><strong>{formatMinorUnits(entry.amountMinor, entry.currencyCode, entry.minorUnit)}</strong></td>
                  <td>{entry.compareAtMinor === null ? "—" : formatMinorUnits(entry.compareAtMinor, entry.currencyCode, entry.minorUnit)}</td>
                  <td>{entry.updatedAt.toLocaleString("en-NG")}</td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        )}
      </section>

      <section className="admin-panel admin-product-panel">
        <div className="admin-panel-heading">
          <div><p className="admin-kicker">06 / PRICE AUDIT</p><h2>Price changes</h2></div>
          <span className="admin-count">{history.length}</span>
        </div>
        {history.length === 0 ? <p className="admin-empty">Price changes will be recorded here as prices are created or updated.</p> : (
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead><tr><th>When</th><th>Product</th><th>Market</th><th>Previous</th><th>New price</th><th>Price list</th></tr></thead>
              <tbody>{history.map((change) => (
                <tr key={change.id}>
                  <td>{change.changedAt.toLocaleString("en-NG")}</td>
                  <td><strong>{change.productName}</strong><span>{change.sku || "No SKU"}</span></td>
                  <td>{change.marketName} ({change.marketCode})</td>
                  <td>{change.previousAmountMinor === null ? "—" : formatMinorUnits(change.previousAmountMinor, change.currencyCode, change.minorUnit)}</td>
                  <td><strong>{formatMinorUnits(change.newAmountMinor, change.currencyCode, change.minorUnit)}</strong></td>
                  <td>{change.priceListName}</td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        )}
      </section>

      <p className="admin-footnote">Local development preview only. No exchange rates are sourced and no currency conversion is applied. Customer-facing price display and order-line price snapshots will be connected in later commerce work.</p>
    </div>
  );
}
