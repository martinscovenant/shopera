# Local checkout verification

This is a local-only checklist for testing Shopera checkout before any staging or production rollout.

## Disposable local PostgreSQL integration tests

For database integration tests, use a separate loopback test database rather than the existing `shopera_dev`. The test guard accepts only database names beginning with `shopera_test_`.

```bash
createdb shopera_test_checkout
export DATABASE_URL=postgresql://postgres:YOUR_LOCAL_PASSWORD@127.0.0.1:5432/shopera_test_checkout
export SESSION_SECRET=replace-with-a-random-secret-of-at-least-32-characters
export SHOPERA_DEFAULT_DELIVERY_FEE_NGN_MINOR=300000
export PAYSTACK_SECRET_KEY=sk_test_placeholder_for_mocked_unit_tests
npm run db:migrate
npm run test:checkout-integration
```

Use your actual local PostgreSQL username/password. The example delivery fee is a test-only value (NGN 3,000 expressed in kobo); it does not set your real delivery price. The integration suite creates disposable QA products, prices, stock and orders in this test database and does not clean up its append-only ledger records. Drop the test database when finished, after confirming the target is exactly `shopera_test_checkout`.

The standard `npm run test` command runs unit tests and skips the database integration suite unless `SHOPERA_RUN_CHECKOUT_INTEGRATION=1` is explicitly set.

## 1. Confirm the target

Use the existing local `shopera_dev` database only after confirming the active Git branch is `feat/customer-catalogue-20261204`.

The migration command is guarded by `scripts/assert-local-db.mjs`. It accepts loopback `shopera_dev` and `shopera_test_*` databases only. It rejects remote hosts and other database names.

Before applying the migration, take your normal local backup if `shopera_dev` contains data you need to preserve.

## 2. Configure local environment

Keep these values in your local `.env.local`; never paste secret values into chat or commit them.

```dotenv
APP_URL=http://localhost:3000
DATABASE_URL=postgresql://postgres:YOUR_LOCAL_PASSWORD@127.0.0.1:5432/shopera_dev
SESSION_SECRET=replace-with-a-random-secret-of-at-least-32-characters
PAYSTACK_SECRET_KEY=sk_test_replace_with_your_paystack_test_secret
PAYSTACK_PUBLIC_KEY=pk_test_replace_with_your_paystack_test_public
PAYSTACK_PASS_FEES_TO_CUSTOMERS=true
SHOPERA_DEFAULT_DELIVERY_FEE_NGN_MINOR=REPLACE_WITH_YOUR_NAIRA_DELIVERY_FEE_IN_KOBO
```

Use Paystack **test** credentials only. Enable Settings → Preferences → Transaction fees → Pass fees to customers in the Paystack dashboard and set PAYSTACK_PASS_FEES_TO_CUSTOMERS=true in Shopera's .env.local. This is an account-level preference and affects all applications using the same Paystack account; Shopera does not change it. The delivery fee must be your chosen test value expressed in kobo; it is intentionally not guessed or defaulted by Shopera.

## 3. Apply the local migration

From the repository root, load the values from `.env.local` into the current shell before running the guarded migration command. The database URL must point to loopback `shopera_dev`:

```bash
set -a
source .env.local
set +a
npm install
npm run db:migrate
```

The migration creates the order, order-line and payment-event tables. It is not run automatically by the application. The guard rejects staging, production and any non-loopback database.

## 4. Prepare one purchasable product

In the Shopera admin interface, confirm the product is active, its category is active, at least one variant is active, a product image exists, and the Nigeria / NGN default price list has an explicit price for that variant.

Record opening stock through the normal stockkeeping workflow at the active default stock location. Checkout will remain unavailable for a variant with no stock row or insufficient available quantity.

## 5. Run Shopera locally

```bash
npm run dev
```

Open `http://localhost:3000`, select Nigeria / NGN, add the product to the bag and complete the checkout form.

The checkout summary shows an estimated local NGN Paystack fee. Paystack calculates the exact fee on its hosted checkout based on the payment method/card country. Shopera initializes Paystack with the original order total (items plus delivery); Paystack adds its fee because the account-level pass-fees preference is enabled. On verification, Shopera requires requested_amount to equal the server-calculated order total and reconciles amount = requested_amount + fees before fulfilling the order. Pending checkout reservations expire after 20 minutes.

## 6. Run the payment scenarios

Use Paystack test mode. Complete one test purchase and confirm the browser returns to the private order page with a verified paid state and reduced on-hand stock.

Also verify:
- A failed or abandoned payment releases the reservation.
- Refreshing or retrying the same checkout does not create a second order.
- The order page is not accessible from another browser without its order-scoped HTTP-only cookie.
- A payment received after the 20-minute reservation expires is marked `refund_required` and is not fulfilled automatically.

For local browser testing, the payment callback can return to localhost and uses Paystack's server-side transaction verification. A Paystack webhook requires a publicly reachable HTTPS endpoint; do not expose local development or use live credentials just to test the callback.

## 7. Protected reservation cleanup

Set a long random `CRON_SECRET` in `.env.local` and configure a scheduled local request or invoke the protected endpoint manually to expire overdue reservations:

```bash
curl -X POST http://localhost:3000/api/cron/expire-checkouts \
  -H "Authorization: Bearer YOUR_LOCAL_CRON_SECRET"
```

## What this checklist does not authorize

Do not apply migrations `0004` or `0005` to staging or production, add live Paystack keys, register a production webhook, deploy, or enable public sales as part of this local verification.
