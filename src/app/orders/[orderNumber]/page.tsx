import Link from "next/link";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { CheckCircle2, Clock3, PackageCheck, ShieldCheck } from "lucide-react";
import { StorefrontHeader } from "@/components/storefront-header";
import { StorefrontFooter } from "@/components/storefront-footer";
import { StorefrontImage } from "@/components/storefront-image";
import { OrderCartCleanup } from "@/modules/checkout/components/order-cart-cleanup";
import { formatMinorUnits } from "@/modules/pricing/utils/money";

interface Props {
  params: Promise<{ orderNumber: string }>;
  searchParams: Promise<{ payment?: string }>;
}

export const dynamic = "force-dynamic";

export default async function OrderPage({ params, searchParams }: Props) {
  const [{ orderNumber }, query, cookieJar, orderServices] = await Promise.all([
    params,
    searchParams,
    cookies(),
    import("@/modules/orders/services/orders"),
  ]);
  if (!/^[A-Z0-9-]{8,32}$/.test(orderNumber)) notFound();
  const accessToken = cookieJar.get(orderServices.checkoutAccessCookie.name(orderNumber))?.value;
  if (!accessToken) notFound();
  const order = await orderServices.getOrderForAccessToken(orderNumber, accessToken);
  if (!order) notFound();

  const refundRequired = order.status === "refund_required";
  const isPaid = order.payment_status === "paid" && !refundRequired;
  const isFailed = order.payment_status === "failed";
  const verificationPending = query.payment === "verification-pending";
  const statusTitle = isPaid
    ? "Your order is confirmed."
    : refundRequired
      ? "Payment received; review required."
      : isFailed
        ? "Payment was not completed."
        : "We are confirming your payment.";
  const statusDescription = isPaid
    ? "Your payment has been verified and your stock reservation has been committed."
    : refundRequired
      ? "Paystack confirmed receipt, but the reservation expired or payment details did not match. This order is not being fulfilled automatically and requires support review."
      : isFailed
        ? "No order has been confirmed. Any stock reserved for this checkout has been released."
        : verificationPending
          ? "Paystack verification is taking longer than expected. Check the payment status again shortly; your order is not yet confirmed."
          : "Your payment is still pending. This page will show the confirmed status after Paystack verification.";

  return (
    <>
      <OrderCartCleanup paid={order.payment_status === "paid"} />
      <div className="announcement-bar">A considered collection, selected for you <span>—</span> Discover Shopera</div>
      <StorefrontHeader returnTo="/shop" />
      <main className="order-page">
        <section className="order-status-panel">
          <span className="order-status-icon">
            {isPaid ? <CheckCircle2 size={27} /> : isFailed || refundRequired ? <PackageCheck size={27} /> : <Clock3 size={27} />}
          </span>
          <p className="eyebrow"><span className="eyebrow-line" /> ORDER {order.order_number}</p>
          <h1>{statusTitle}</h1>
          <p>{statusDescription}</p>
          <span className={`order-status-pill ${isPaid ? "is-paid" : isFailed || refundRequired ? "is-failed" : "is-pending"}`}>
            {order.status.replaceAll("_", " ")}
          </span>
          {order.payment_status === "pending" ? (
            <Link href={`/api/payments/paystack/callback?reference=${encodeURIComponent(order.payment_reference)}`} className="order-check-payment">
              Check payment status
            </Link>
          ) : null}
        </section>

        <div className="order-detail-grid">
          <section className="order-detail-card">
            <p className="eyebrow"><span className="eyebrow-line" /> ITEMS IN THIS ORDER</p>
            {order.items.map((item) => (
              <article className="order-line-item" key={item.id}>
                <div className="order-line-image">
                  <StorefrontImage src={item.image_url} alt={item.product_name} width={100} height={125} />
                </div>
                <div className="order-line-copy">
                  <h2>{item.product_name}</h2>
                  <p>{Object.entries(item.option_values ?? {}).map(([key, value]) => `${key}: ${value}`).join(" · ")}</p>
                  <span>Quantity {item.quantity}</span>
                  <strong>{formatMinorUnits(Number(item.line_total_minor), order.currency_code.trim(), order.minor_unit)}</strong>
                </div>
              </article>
            ))}
            <div className="order-total-lines">
              <div><span>Subtotal</span><strong>{formatMinorUnits(Number(order.subtotal_minor), order.currency_code.trim(), order.minor_unit)}</strong></div>
              <div><span>Delivery</span><strong>{formatMinorUnits(Number(order.delivery_fee_minor), order.currency_code.trim(), order.minor_unit)}</strong></div>
              <div><span>Shopera order total</span><strong>{formatMinorUnits(Number(order.total_minor), order.currency_code.trim(), order.minor_unit)}</strong></div>
              {order.paystack_fee_minor !== null && order.paystack_amount_minor !== null ? (
                <>
                  <div><span>Paystack processing fee</span><strong>{formatMinorUnits(Number(order.paystack_fee_minor), order.currency_code.trim(), order.minor_unit)}</strong></div>
                  <div className="order-grand-total"><span>Amount paid</span><strong>{formatMinorUnits(Number(order.paystack_amount_minor), order.currency_code.trim(), order.minor_unit)}</strong></div>
                </>
              ) : (
                <div className="order-grand-total"><span>Total</span><strong>{formatMinorUnits(Number(order.total_minor), order.currency_code.trim(), order.minor_unit)}</strong></div>
              )}
            </div>
          </section>

          <aside className="order-detail-card order-delivery-card">
            <p className="eyebrow"><span className="eyebrow-line" /> DELIVERY DETAILS</p>
            <h2>{order.customer_name}</h2>
            <p>{order.delivery_address_line1}<br />{order.delivery_city}, {order.delivery_state}</p>
            <div className="order-security-note"><ShieldCheck size={16} /> This order page is private to the secure link saved in this browser.</div>
            <p className="order-help-note">Your order reference is <strong>{order.order_number}</strong>. Keep it for any follow-up about this purchase.</p>
          </aside>
        </div>
        <div className="order-next-actions">
          <Link href="/shop" className="checkout-primary-link">Continue shopping</Link>
        </div>
      </main>
      <StorefrontFooter />
    </>
  );
}
