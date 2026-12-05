"use client";

import { estimateNigeriaPaystackFeeMinor } from "@/modules/payments/paystack-fees";

import Link from "next/link";
import { useMemo, useRef, useState, type FormEvent } from "react";
import { motion } from "motion/react";
import { ArrowRight, LockKeyhole, ShoppingBag } from "lucide-react";
import { StorefrontImage } from "@/components/storefront-image";
import { useStorefrontCart } from "@/modules/cart/storefront-cart-context";
import { formatMinorUnits } from "@/modules/pricing/utils/money";

interface Props {
  marketCode: string | null;
  currencyCode: string | null;
  marketName: string | null;
  minorUnit: number | null;
  deliveryFeeMinor: number | null;
  checkoutEnabled: boolean;
  unavailableReason: string | null;
}

export function CheckoutForm(props: Props) {
  const { items } = useStorefrontCart();
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const idempotencyKey = useRef<string | null>(null);

  const marketMatches = Boolean(props.marketCode && props.currencyCode) &&
    items.every((item) => item.marketCode === props.marketCode && item.currencyCode === props.currencyCode);
  const subtotalMinor = useMemo(
    () => items.reduce((sum, item) => sum + item.amountMinor * item.quantity, 0),
    [items],
  );
  const totalMinor = props.deliveryFeeMinor === null ? null : subtotalMinor + props.deliveryFeeMinor;
  const estimatedPaystackFeeMinor = totalMinor === null ? null : estimateNigeriaPaystackFeeMinor(totalMinor);
  const estimatedPaymentTotalMinor = totalMinor === null || estimatedPaystackFeeMinor === null
    ? null
    : totalMinor + estimatedPaystackFeeMinor;
  const currency = props.currencyCode ?? "NGN";
  const minorUnit = props.minorUnit ?? 2;
  const canSubmit = props.checkoutEnabled && items.length > 0 && marketMatches &&
    props.deliveryFeeMinor !== null && estimatedPaystackFeeMinor !== null && !submitting;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    if (!canSubmit) {
      setError(items.length === 0
        ? "Your shopping bag is empty."
        : "Your bag contains an item from a different market or currency. Review your bag before continuing.");
      return;
    }

    const formData = new FormData(event.currentTarget);
    setSubmitting(true);
    try {
      idempotencyKey.current ??= window.crypto.randomUUID();
      const response = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          idempotencyKey: idempotencyKey.current,
          marketCode: props.marketCode,
          currencyCode: props.currencyCode,
          customer: {
            name: formData.get("customerName"),
            email: formData.get("email"),
            phone: formData.get("phone"),
          },
          delivery: {
            addressLine1: formData.get("addressLine1"),
            addressLine2: formData.get("addressLine2"),
            city: formData.get("city"),
            state: formData.get("state"),
            postalCode: formData.get("postalCode"),
            countryCode: "NG",
            notes: formData.get("deliveryNotes"),
          },
          items: items.map((item) => ({ variantId: item.variantId, quantity: item.quantity })),
        }),
      });
      const result = await response.json() as { authorizationUrl?: string; error?: string };
      if (!response.ok || !result.authorizationUrl) {
        throw new Error(result.error || "Checkout could not be started. Please try again.");
      }
      // Keep the bag until payment is verified. The order page clears it after
      // the server confirms payment, so a failed or abandoned payment is recoverable.
      window.location.assign(result.authorizationUrl);
    } catch (submitError) {
      const message = submitError instanceof Error ? submitError.message : "Checkout could not be started.";
      setError(message);
      if (!/being prepared/i.test(message)) idempotencyKey.current = null;
      setSubmitting(false);
    }
  }

  if (items.length === 0) {
    return (
      <section className="checkout-empty">
        <span><ShoppingBag size={28} strokeWidth={1.3} /></span>
        <h2>Your bag is empty.</h2>
        <p>Add something you love before continuing to checkout.</p>
        <Link href="/shop" className="checkout-primary-link">Explore the collection <ArrowRight size={15} /></Link>
      </section>
    );
  }

  return (
    <motion.div
      className="checkout-layout"
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
    >
      <form className="checkout-form" onSubmit={handleSubmit}>
        <div className="checkout-step-heading">
          <span>01</span><div><h2>Your details</h2><p>Who should we contact about this order?</p></div>
        </div>
        <div className="checkout-field-grid">
          <label className="checkout-field checkout-field-wide">Full name<input name="customerName" autoComplete="name" required minLength={2} maxLength={160} placeholder="Your full name" /></label>
          <label className="checkout-field">Email address<input name="email" type="email" autoComplete="email" required maxLength={254} placeholder="you@example.com" /></label>
          <label className="checkout-field">Phone number<input name="phone" type="tel" autoComplete="tel" required minLength={7} maxLength={32} placeholder="+234..." /></label>
        </div>

        <div className="checkout-step-heading">
          <span>02</span><div><h2>Delivery address</h2><p>Where should we deliver your order?</p></div>
        </div>
        <div className="checkout-field-grid">
          <label className="checkout-field checkout-field-wide">Street address<input name="addressLine1" autoComplete="address-line1" required minLength={5} maxLength={200} placeholder="House number and street" /></label>
          <label className="checkout-field checkout-field-wide">Apartment, suite or landmark <span className="checkout-optional">Optional</span><input name="addressLine2" autoComplete="address-line2" maxLength={200} placeholder="Apartment, estate or nearby landmark" /></label>
          <label className="checkout-field">City<input name="city" autoComplete="address-level2" required minLength={2} maxLength={120} placeholder="City" /></label>
          <label className="checkout-field">State<input name="state" autoComplete="address-level1" required minLength={2} maxLength={120} placeholder="State" /></label>
          <label className="checkout-field">Postal code <span className="checkout-optional">Optional</span><input name="postalCode" autoComplete="postal-code" maxLength={24} placeholder="Postal code" /></label>
          <label className="checkout-field">Country<input value="Nigeria" readOnly aria-label="Delivery country" /></label>
          <label className="checkout-field checkout-field-wide">Delivery instructions <span className="checkout-optional">Optional</span><textarea name="deliveryNotes" rows={3} maxLength={1000} placeholder="Anything helpful for the delivery team?" /></label>
        </div>

        {error ? <p className="checkout-error" role="alert">{error}</p> : null}
        {!marketMatches ? <p className="checkout-warning" role="status">Your bag contains items priced in a different market or currency. Change your market or remove those items before checkout.</p> : null}
        {!props.checkoutEnabled && props.unavailableReason ? <p className="checkout-warning" role="status">{props.unavailableReason}</p> : null}

        <button className="checkout-submit" type="submit" disabled={!canSubmit}>
          {submitting ? "Preparing secure payment…" : <>Continue to secure payment <ArrowRight size={16} /></>}
        </button>
        <p className="checkout-secure-note"><LockKeyhole size={13} /> Payment is handled securely by Paystack. Your card details are never stored by Shopera.</p>
      </form>

      <aside className="checkout-summary">
        <p className="eyebrow"><span className="eyebrow-line" /> ORDER SUMMARY</p>
        <h2>Your selection <span>({items.reduce((sum, item) => sum + item.quantity, 0)})</span></h2>
        <div className="checkout-summary-items">
          {items.map((item) => (
            <article className="checkout-summary-item" key={item.key}>
              <div className="checkout-summary-image"><StorefrontImage src={item.imageUrl} alt={item.imageAlt} width={110} height={135} /></div>
              <div>
                <span>{item.optionLabel}</span>
                <h3>{item.productName}</h3>
                <p>Qty {item.quantity}</p>
                <strong>{formatMinorUnits(item.amountMinor * item.quantity, item.currencyCode, item.minorUnit)}</strong>
              </div>
            </article>
          ))}
        </div>
        <div className="checkout-total-lines">
          <div><span>Subtotal</span><strong>{formatMinorUnits(subtotalMinor, currency, minorUnit)}</strong></div>
          <div><span>Delivery</span><strong>{props.deliveryFeeMinor === null ? "Not configured" : props.deliveryFeeMinor === 0 ? "Free" : formatMinorUnits(props.deliveryFeeMinor, currency, minorUnit)}</strong></div>
          <div><span>Paystack processing fee <em>(estimated)</em></span><strong>{estimatedPaystackFeeMinor === null ? "Not configured" : formatMinorUnits(estimatedPaystackFeeMinor, currency, minorUnit)}</strong></div>
          <div className="checkout-grand-total"><span>Estimated payment total</span><strong>{estimatedPaymentTotalMinor === null ? "—" : formatMinorUnits(estimatedPaymentTotalMinor, currency, minorUnit)}</strong></div>
        </div>
        <p className="checkout-summary-footnote">Paystack adds its processing fee to your order. The estimate uses local Nigerian NGN pricing; the exact fee and final amount depend on your payment method and card country and are shown by Paystack before you authorise payment. Stock is reserved for 20 minutes while payment is pending.</p>
        <Link href="/shop" className="checkout-back-link">Continue shopping</Link>
      </aside>
    </motion.div>
  );
}
