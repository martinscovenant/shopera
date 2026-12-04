-- Protect the stock movement audit ledger from mutation.
-- INSERT remains permitted; historical movements cannot be updated, deleted, or truncated.

CREATE OR REPLACE FUNCTION public.prevent_stock_movements_mutation()
RETURNS trigger
LANGUAGE plpgsql
AS $function$
BEGIN
  RAISE EXCEPTION
    'stock_movements is append-only; % operations are not permitted',
    TG_OP
    USING ERRCODE = '55000';
  RETURN NULL;
END;
$function$;
--> statement-breakpoint
CREATE TRIGGER stock_movements_prevent_update_delete
BEFORE UPDATE OR DELETE ON public.stock_movements
FOR EACH ROW
EXECUTE FUNCTION public.prevent_stock_movements_mutation();
--> statement-breakpoint
CREATE TRIGGER stock_movements_prevent_truncate
BEFORE TRUNCATE ON public.stock_movements
FOR EACH STATEMENT
EXECUTE FUNCTION public.prevent_stock_movements_mutation();
