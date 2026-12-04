-- Market-aware price lists and immutable price history.
-- All prices are stored as integer minor units in an explicitly enabled market currency.
CREATE TABLE "market_price_lists" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "market_id" uuid NOT NULL,
  "currency_code" char(3) NOT NULL,
  "code" varchar(48) NOT NULL,
  "name" varchar(100) NOT NULL,
  "is_default" boolean DEFAULT false NOT NULL,
  "is_active" boolean DEFAULT true NOT NULL,
  "created_at" timestamptz DEFAULT now() NOT NULL,
  "updated_at" timestamptz DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "market_price_entries" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "price_list_id" uuid NOT NULL,
  "variant_id" uuid NOT NULL,
  "amount_minor" bigint NOT NULL,
  "compare_at_minor" bigint,
  "created_at" timestamptz DEFAULT now() NOT NULL,
  "updated_at" timestamptz DEFAULT now() NOT NULL,
  CONSTRAINT "market_price_entries_amount_nonnegative" CHECK ("amount_minor" >= 0),
  CONSTRAINT "market_price_entries_compare_at_greater" CHECK ("compare_at_minor" IS NULL OR "compare_at_minor" > "amount_minor")
);
--> statement-breakpoint
CREATE TABLE "price_change_history" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "price_entry_id" uuid NOT NULL,
  "price_list_id" uuid NOT NULL,
  "variant_id" uuid NOT NULL,
  "currency_code" char(3) NOT NULL,
  "previous_amount_minor" bigint,
  "new_amount_minor" bigint NOT NULL,
  "previous_compare_at_minor" bigint,
  "new_compare_at_minor" bigint,
  "changed_at" timestamptz DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "market_price_lists" ADD CONSTRAINT "market_price_lists_market_id_markets_id_fk" FOREIGN KEY ("market_id") REFERENCES "public"."markets"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "market_price_lists" ADD CONSTRAINT "market_price_lists_currency_code_currencies_code_fk" FOREIGN KEY ("currency_code") REFERENCES "public"."currencies"("code") ON DELETE no action ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "market_price_entries" ADD CONSTRAINT "market_price_entries_price_list_id_market_price_lists_id_fk" FOREIGN KEY ("price_list_id") REFERENCES "public"."market_price_lists"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "market_price_entries" ADD CONSTRAINT "market_price_entries_variant_id_product_variants_id_fk" FOREIGN KEY ("variant_id") REFERENCES "public"."product_variants"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "price_change_history" ADD CONSTRAINT "price_change_history_price_entry_id_market_price_entries_id_fk" FOREIGN KEY ("price_entry_id") REFERENCES "public"."market_price_entries"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "price_change_history" ADD CONSTRAINT "price_change_history_price_list_id_market_price_lists_id_fk" FOREIGN KEY ("price_list_id") REFERENCES "public"."market_price_lists"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "price_change_history" ADD CONSTRAINT "price_change_history_variant_id_product_variants_id_fk" FOREIGN KEY ("variant_id") REFERENCES "public"."product_variants"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "price_change_history" ADD CONSTRAINT "price_change_history_currency_code_currencies_code_fk" FOREIGN KEY ("currency_code") REFERENCES "public"."currencies"("code") ON DELETE no action ON UPDATE no action;
--> statement-breakpoint
CREATE UNIQUE INDEX "market_price_lists_code_unique" ON "market_price_lists" USING btree ("code");
--> statement-breakpoint
CREATE UNIQUE INDEX "market_price_lists_one_default_unique" ON "market_price_lists" USING btree ("market_id","currency_code") WHERE "is_default" = true;
--> statement-breakpoint
CREATE INDEX "market_price_lists_market_currency_idx" ON "market_price_lists" USING btree ("market_id","currency_code");
--> statement-breakpoint
CREATE UNIQUE INDEX "market_price_entries_list_variant_unique" ON "market_price_entries" USING btree ("price_list_id","variant_id");
--> statement-breakpoint
CREATE INDEX "market_price_entries_variant_idx" ON "market_price_entries" USING btree ("variant_id");
--> statement-breakpoint
CREATE INDEX "price_change_history_entry_changed_idx" ON "price_change_history" USING btree ("price_entry_id","changed_at");
--> statement-breakpoint
CREATE INDEX "price_change_history_variant_changed_idx" ON "price_change_history" USING btree ("variant_id","changed_at");
--> statement-breakpoint
CREATE OR REPLACE FUNCTION public.prevent_price_change_history_mutation()
RETURNS trigger
LANGUAGE plpgsql
AS $function$
BEGIN
  RAISE EXCEPTION
    'price_change_history is append-only; % operations are not permitted',
    TG_OP
    USING ERRCODE = '55000';
  RETURN NULL;
END;
$function$;
--> statement-breakpoint
CREATE TRIGGER price_change_history_prevent_update_delete
BEFORE UPDATE OR DELETE ON public.price_change_history
FOR EACH ROW
EXECUTE FUNCTION public.prevent_price_change_history_mutation();
--> statement-breakpoint
CREATE TRIGGER price_change_history_prevent_truncate
BEFORE TRUNCATE ON public.price_change_history
FOR EACH STATEMENT
EXECUTE FUNCTION public.prevent_price_change_history_mutation();
--> statement-breakpoint
-- Seed Nigeria as the first active market and NGN as its operating currency.
INSERT INTO public.currencies ("code", "name", "minor_unit", "is_active")
VALUES ('NGN', 'Nigerian Naira', 2, true)
ON CONFLICT ("code") DO UPDATE
SET "name" = EXCLUDED."name", "minor_unit" = EXCLUDED."minor_unit", "is_active" = true;
--> statement-breakpoint
INSERT INTO public.countries ("iso2", "iso3", "name", "is_active")
VALUES ('NG', 'NGA', 'Nigeria', true)
ON CONFLICT ("iso2") DO UPDATE
SET "iso3" = EXCLUDED."iso3", "name" = EXCLUDED."name", "is_active" = true;
--> statement-breakpoint
INSERT INTO public.markets ("code", "name", "default_currency_code", "is_active")
VALUES ('NG', 'Nigeria', 'NGN', true)
ON CONFLICT ("code") DO UPDATE
SET "name" = EXCLUDED."name", "default_currency_code" = EXCLUDED."default_currency_code", "is_active" = true, "updated_at" = now();
--> statement-breakpoint
INSERT INTO public.market_countries ("market_id", "country_id")
SELECT m.id, c.id FROM public.markets m CROSS JOIN public.countries c
WHERE m.code = 'NG' AND c.iso2 = 'NG'
ON CONFLICT ("market_id", "country_id") DO NOTHING;
--> statement-breakpoint
INSERT INTO public.market_currencies ("market_id", "currency_code", "is_enabled")
SELECT m.id, 'NGN', true FROM public.markets m
WHERE m.code = 'NG'
ON CONFLICT ("market_id", "currency_code") DO UPDATE SET "is_enabled" = true;
--> statement-breakpoint
INSERT INTO public.market_price_lists ("market_id", "currency_code", "code", "name", "is_default", "is_active")
SELECT m.id, 'NGN', 'NG-RETAIL-NGN', 'Nigeria retail', true, true
FROM public.markets m
WHERE m.code = 'NG'
ON CONFLICT ("code") DO UPDATE
SET "market_id" = EXCLUDED."market_id", "currency_code" = EXCLUDED."currency_code",
    "name" = EXCLUDED."name", "is_default" = true, "is_active" = true, "updated_at" = now();
