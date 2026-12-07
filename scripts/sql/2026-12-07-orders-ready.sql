-- Orders: new status "Gati" (ready: packed, waiting for pickup/courier) between Konfirmuar and Dorëzuar. 2026-12-07.
-- Run in Supabase SQL Editor BEFORE the push. Safe to run twice.
-- Generated: schema-sql diff manager -> orders-ready (+ IF NOT EXISTS).
BEGIN;
ALTER TYPE "public"."enum_orders_status_history_status" ADD VALUE IF NOT EXISTS 'ready' BEFORE 'fulfilled';
ALTER TYPE "public"."enum_orders_status" ADD VALUE IF NOT EXISTS 'ready' BEFORE 'fulfilled';
ALTER TYPE "public"."enum_site_settings_commission_statuses" ADD VALUE IF NOT EXISTS 'ready' BEFORE 'fulfilled';
-- Forget the saved column choice of the Orders list, so the new columns (Agjenti, Printo) show up.
-- Only the list layout is reset; no order is touched.
DELETE FROM "payload_preferences" WHERE "key" = 'collection-orders';
COMMIT;
