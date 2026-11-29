-- 2026-11-28: Cilësimet e faqes → Email-i (SMTP settings in the admin + "Dërgo email provë")
-- + "Porositë nga agjentët" (who gets an email for tablet orders).
-- Safe to run more than once. Run in Supabase → SQL Editor BEFORE pushing the code.
-- Generated: npx tsx scripts/schema-sql.ts diff product-details email  + agent-order fields (snapshot after: snapshots/agent-email.json)
BEGIN;
ALTER TABLE "site_settings" ADD COLUMN IF NOT EXISTS "smtp_host" varchar;
ALTER TABLE "site_settings" ADD COLUMN IF NOT EXISTS "smtp_port" numeric;
ALTER TABLE "site_settings" ADD COLUMN IF NOT EXISTS "smtp_user" varchar;
ALTER TABLE "site_settings" ADD COLUMN IF NOT EXISTS "smtp_pass" varchar;
ALTER TABLE "site_settings" ADD COLUMN IF NOT EXISTS "email_from_name" varchar;
-- Porositë nga agjentët
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'enum_site_settings_agent_order_notify') THEN
    EXECUTE 'CREATE TYPE "public"."enum_site_settings_agent_order_notify" AS ENUM(''none'', ''inbox'', ''other'')';
  END IF;
END $$;
ALTER TABLE "site_settings" ADD COLUMN IF NOT EXISTS "agent_order_notify" "enum_site_settings_agent_order_notify" DEFAULT 'none';
ALTER TABLE "site_settings" ADD COLUMN IF NOT EXISTS "agent_order_email" varchar;
ALTER TABLE "site_settings" ADD COLUMN IF NOT EXISTS "agent_order_client_email" boolean DEFAULT false;
COMMIT;
