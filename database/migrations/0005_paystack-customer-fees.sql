ALTER TABLE public.orders
  ADD COLUMN paystack_requested_amount_minor bigint,
  ADD COLUMN paystack_fee_minor bigint,
  ADD COLUMN paystack_amount_minor bigint;
--> statement-breakpoint
ALTER TABLE public.orders
  ADD CONSTRAINT orders_paystack_amounts_nonnegative CHECK (
    (paystack_requested_amount_minor IS NULL AND paystack_fee_minor IS NULL AND paystack_amount_minor IS NULL)
    OR
    (paystack_requested_amount_minor IS NOT NULL AND paystack_fee_minor IS NOT NULL AND paystack_amount_minor IS NOT NULL
     AND paystack_requested_amount_minor >= 0 AND paystack_fee_minor >= 0 AND paystack_amount_minor >= 0)
  );
--> statement-breakpoint
ALTER TABLE public.orders
  ADD CONSTRAINT orders_paystack_amounts_reconcile CHECK (
    paystack_amount_minor IS NULL
    OR paystack_amount_minor = paystack_requested_amount_minor + paystack_fee_minor
  );
