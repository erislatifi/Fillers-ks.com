-- 2026-11-28: Cilësimet e faqes → Email-i (SMTP settings in the admin + "Dërgo email provë").
-- Safe to run more than once. Run in Supabase → SQL Editor BEFORE pushing the code.
-- Generated: npx tsx scripts/schema-sql.ts diff product-details email  (snapshot after: snapshots/email.json)
BEGIN;
ALTER TABLE "site_settings" ADD COLUMN IF NOT EXISTS "smtp_host" varchar;
ALTER TABLE "site_settings" ADD COLUMN IF NOT EXISTS "smtp_port" numeric;
ALTER TABLE "site_settings" ADD COLUMN IF NOT EXISTS "smtp_user" varchar;
ALTER TABLE "site_settings" ADD COLUMN IF NOT EXISTS "smtp_pass" varchar;
ALTER TABLE "site_settings" ADD COLUMN IF NOT EXISTS "email_from_name" varchar;
COMMIT;
