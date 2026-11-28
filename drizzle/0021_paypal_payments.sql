-- PayPal support alongside Razorpay (international / USD).

ALTER TABLE "payment_transactions"
  ADD COLUMN IF NOT EXISTS "provider" text NOT NULL DEFAULT 'razorpay';

ALTER TABLE "payment_transactions"
  ADD COLUMN IF NOT EXISTS "paypal_order_id" text;

ALTER TABLE "payment_transactions"
  ADD COLUMN IF NOT EXISTS "paypal_capture_id" text;

-- Razorpay order id is optional for PayPal transactions.
ALTER TABLE "payment_transactions"
  ALTER COLUMN "razorpay_order_id" DROP NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS "payment_transactions_paypal_order_id_uidx"
  ON "payment_transactions" ("paypal_order_id");

ALTER TABLE "coaching_bookings"
  ADD COLUMN IF NOT EXISTS "paypal_order_id" text;

ALTER TABLE "coaching_bookings"
  ADD COLUMN IF NOT EXISTS "paypal_capture_id" text;

CREATE TABLE IF NOT EXISTS "paypal_webhook_events" (
  "id"                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "event_id"           text NOT NULL UNIQUE,
  "event_type"         text NOT NULL,
  "payload"            jsonb NOT NULL DEFAULT '{}'::jsonb,
  "processed_at"       timestamptz,
  "processing_status"  text NOT NULL DEFAULT 'received',
  "error_message"      text,
  "created_at"         timestamptz NOT NULL DEFAULT now()
);
