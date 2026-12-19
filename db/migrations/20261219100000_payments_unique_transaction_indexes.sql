-- SEC-007: Prevent duplicate SePay transaction processing & pending transfer-content hijacking.
-- Uses conditional/partial unique indexes so historical NULL values remain valid.

CREATE UNIQUE INDEX IF NOT EXISTS payments_transaction_id_unique_idx
  ON public.payments (transaction_id)
  WHERE transaction_id IS NOT NULL AND btrim(transaction_id) <> '';

CREATE UNIQUE INDEX IF NOT EXISTS payments_pending_transaction_content_unique_idx
  ON public.payments (upper(btrim(transaction_content)))
  WHERE status = 'pending' AND transaction_content IS NOT NULL AND btrim(transaction_content) <> '';

DO $$
BEGIN
  IF to_regclass('public.user_ai_api_key_plan_payments') IS NOT NULL THEN
    EXECUTE $idx$
      CREATE UNIQUE INDEX IF NOT EXISTS user_ai_api_key_plan_payments_txn_id_unique_idx
        ON public.user_ai_api_key_plan_payments (transaction_id)
        WHERE transaction_id IS NOT NULL AND btrim(transaction_id) <> ''
    $idx$;
  END IF;
END $$;
