"use client";

import { useState } from "react";
import { setStorefrontMarketAction } from "@/app/market/actions";
import type {
  StorefrontMarketOption,
  StorefrontMarketSelection,
} from "@/modules/markets/services/markets";

interface Props {
  options: StorefrontMarketOption[];
  selected: StorefrontMarketSelection;
  returnTo: string;
}

export function StorefrontMarketSelector({ options, selected, returnTo }: Props) {
  const [marketCode, setMarketCode] = useState(selected.code);
  const selectedMarket = options.find((option) => option.code === marketCode) ?? options[0];
  const [currencyCode, setCurrencyCode] = useState(selected.currencyCode);

  if (!selectedMarket) return null;

  const fallbackCurrency = selectedMarket.currencies.find(
    (currency) => currency.code === selectedMarket.defaultCurrencyCode,
  ) ?? selectedMarket.currencies[0];
  const selectedCurrency = selectedMarket.currencies.some((currency) => currency.code === currencyCode)
    ? currencyCode
    : (fallbackCurrency?.code ?? "");
  if (!selectedCurrency) return null;

  return (
    <details className="storefront-market-selector">
      <summary aria-label="Change shopping market">
        <span className="market-selector-caption">Shipping to</span>
        <strong>{selected.code} · {selected.currencyCode}</strong>
      </summary>
      <div className="market-selector-panel">
        <p className="market-selector-title">Your shopping region</p>
        <form action={setStorefrontMarketAction}>
          <input type="hidden" name="returnTo" value={returnTo} />
          <label>
            Market
            <select
              name="marketCode"
              value={marketCode}
              onChange={(event) => {
                const nextMarketCode = event.target.value;
                setMarketCode(nextMarketCode);
                const nextMarket = options.find((option) => option.code === nextMarketCode);
                const nextCurrency = nextMarket
                  ? nextMarket.currencies.find(
                    (currency) => currency.code === nextMarket.defaultCurrencyCode,
                  ) ?? nextMarket.currencies[0]
                  : undefined;
                setCurrencyCode(nextCurrency?.code ?? "");
              }}
            >
              {options.map((option) => (
                <option key={option.id} value={option.code}>{option.name}</option>
              ))}
            </select>
          </label>
          <label>
            Currency
            <select
              name="currencyCode"
              value={selectedCurrency}
              onChange={(event) => setCurrencyCode(event.target.value)}
            >
              {selectedMarket.currencies.map((currency) => (
                <option key={currency.code} value={currency.code}>
                  {currency.code} · {currency.name}
                </option>
              ))}
            </select>
          </label>
          <button type="submit" className="market-selector-submit">Update region</button>
        </form>
        <p className="market-selector-note">Prices are shown only where Shopera has configured them.</p>
      </div>
    </details>
  );
}
