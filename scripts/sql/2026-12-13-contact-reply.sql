-- Mesazhet: përgjigja me email nga admini. Ekzekutoje në Supabase SQL Editor PARA push-it.
BEGIN;
ALTER TABLE "contact_messages" ADD COLUMN IF NOT EXISTS "reply_text" varchar;
ALTER TABLE "contact_messages" ADD COLUMN IF NOT EXISTS "send_reply" boolean DEFAULT false;
ALTER TABLE "contact_messages" ADD COLUMN IF NOT EXISTS "replied_at" timestamp(3) with time zone;
COMMIT;
