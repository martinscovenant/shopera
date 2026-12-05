CREATE TYPE public.order_status AS ENUM (
  'pending_payment', 'payment_failed', 'refund_required', 'paid', 'processing', 'shipped', 'delivered', 'cancelled'
);
--> statement-breakpoint
CREATE TYPE public.order_payment_status AS ENUM ('pending', 'paid', 'failed', 'refunded');
--> statement-breakpoint
CREATE TABLE public.orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  order_number varchar(32) NOT NULL,
  customer_name varchar(160) NOT NULL,
  customer_email varchar(254) NOT NULL,
  customer_phone varchar(32) NOT NULL,
  market_id uuid NOT NULL,
  market_code varchar(32) NOT NULL,
  currency_code char(3) NOT NULL,
  minor_unit smallint NOT NULL,
  subtotal_minor bigint NOT NULL,
  delivery_fee_minor bigint NOT NULL,
  total_minor bigint NOT NULL,
  status public.order_status DEFAULT 'pending_payment' NOT NULL,
  payment_status public.order_payment_status DEFAULT 'pending' NOT NULL,
  payment_provider varchar(32) DEFAULT 'paystack' NOT NULL,
  payment_reference varchar(100) NOT NULL,
  payment_authorization_url varchar(2048),
  checkout_idempotency_key varchar(100) NOT NULL,
  checkout_request_hash char(64) NOT NULL,
  access_token_hash char(64) NOT NULL,
  access_token_encrypted text NOT NULL,
  delivery_address_line1 varchar(200) NOT NULL,
  delivery_address_line2 varchar(200),
  delivery_city varchar(120) NOT NULL,
  delivery_state varchar(120) NOT NULL,
  delivery_postal_code varchar(24),
  delivery_country_code char(2) NOT NULL,
  delivery_notes text,
  checkout_expires_at timestamptz NOT NULL,
  paid_at timestamptz,
  created_at timestamptz DEFAULT now() NOT NULL,
  updated_at timestamptz DEFAULT now() NOT NULL,
  CONSTRAINT orders_subtotal_nonnegative CHECK(subtotal_minor >= 0),
  CONSTRAINT orders_delivery_fee_nonnegative CHECK(delivery_fee_minor >= 0),
  CONSTRAINT orders_total_matches_components CHECK(total_minor = subtotal_minor + delivery_fee_minor),
  CONSTRAINT orders_minor_unit_range CHECK(minor_unit BETWEEN 0 AND 4)
);
--> statement-breakpoint
ALTER TABLE public.orders ADD CONSTRAINT orders_market_id_markets_id_fk
  FOREIGN KEY (market_id) REFERENCES public.markets(id) ON DELETE RESTRICT ON UPDATE NO ACTION;
--> statement-breakpoint
ALTER TABLE public.orders ADD CONSTRAINT orders_currency_code_currencies_code_fk
  FOREIGN KEY (currency_code) REFERENCES public.currencies(code) ON DELETE RESTRICT ON UPDATE NO ACTION;
--> statement-breakpoint
ALTER TABLE public.orders ADD CONSTRAINT orders_delivery_country_code_countries_iso2_fk
  FOREIGN KEY (delivery_country_code) REFERENCES public.countries(iso2) ON DELETE RESTRICT ON UPDATE NO ACTION;
--> statement-breakpoint
CREATE UNIQUE INDEX orders_order_number_unique ON public.orders(order_number);
--> statement-breakpoint
CREATE UNIQUE INDEX orders_payment_reference_unique ON public.orders(payment_reference);
--> statement-breakpoint
CREATE UNIQUE INDEX orders_checkout_idempotency_key_unique ON public.orders(checkout_idempotency_key);
--> statement-breakpoint
CREATE INDEX orders_status_expiry_idx ON public.orders(status, checkout_expires_at);
--> statement-breakpoint
CREATE INDEX orders_customer_email_created_idx ON public.orders(customer_email, created_at);
--> statement-breakpoint
CREATE TABLE public.order_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  order_id uuid NOT NULL,
  product_id uuid NOT NULL,
  variant_id uuid NOT NULL,
  stock_location_id uuid NOT NULL,
  product_name varchar(160) NOT NULL,
  product_slug varchar(180) NOT NULL,
  sku varchar(64),
  option_values jsonb DEFAULT '{}'::jsonb NOT NULL,
  image_url varchar(2048) NOT NULL,
  image_alt varchar(255),
  quantity integer NOT NULL,
  unit_price_minor bigint NOT NULL,
  line_total_minor bigint NOT NULL,
  created_at timestamptz DEFAULT now() NOT NULL,
  CONSTRAINT order_items_quantity_positive CHECK(quantity BETWEEN 1 AND 99),
  CONSTRAINT order_items_unit_price_nonnegative CHECK(unit_price_minor >= 0),
  CONSTRAINT order_items_line_total_matches CHECK(line_total_minor = unit_price_minor * quantity)
);
--> statement-breakpoint
ALTER TABLE public.order_items ADD CONSTRAINT order_items_order_id_orders_id_fk
  FOREIGN KEY (order_id) REFERENCES public.orders(id) ON DELETE RESTRICT ON UPDATE NO ACTION;
--> statement-breakpoint
ALTER TABLE public.order_items ADD CONSTRAINT order_items_product_id_products_id_fk
  FOREIGN KEY (product_id) REFERENCES public.products(id) ON DELETE RESTRICT ON UPDATE NO ACTION;
--> statement-breakpoint
ALTER TABLE public.order_items ADD CONSTRAINT order_items_variant_id_product_variants_id_fk
  FOREIGN KEY (variant_id) REFERENCES public.product_variants(id) ON DELETE RESTRICT ON UPDATE NO ACTION;
--> statement-breakpoint
ALTER TABLE public.order_items ADD CONSTRAINT order_items_stock_location_id_stock_locations_id_fk
  FOREIGN KEY (stock_location_id) REFERENCES public.stock_locations(id) ON DELETE RESTRICT ON UPDATE NO ACTION;
--> statement-breakpoint
CREATE INDEX order_items_order_id_idx ON public.order_items(order_id);
--> statement-breakpoint
CREATE INDEX order_items_variant_id_idx ON public.order_items(variant_id);
--> statement-breakpoint
CREATE TABLE public.payment_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  order_id uuid NOT NULL,
  provider varchar(32) NOT NULL,
  provider_reference varchar(100) NOT NULL,
  event_type varchar(64) NOT NULL,
  created_at timestamptz DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE public.payment_events ADD CONSTRAINT payment_events_order_id_orders_id_fk
  FOREIGN KEY (order_id) REFERENCES public.orders(id) ON DELETE RESTRICT ON UPDATE NO ACTION;
--> statement-breakpoint
CREATE UNIQUE INDEX payment_events_provider_reference_type_unique
  ON public.payment_events(provider, provider_reference, event_type);
--> statement-breakpoint
CREATE INDEX payment_events_order_id_idx ON public.payment_events(order_id);
