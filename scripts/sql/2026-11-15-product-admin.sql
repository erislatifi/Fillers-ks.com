-- 2026-11-15: Produktet → Cmimi dhe stoku: sasia ne stok, kufiri "pak ne stok", cmimi i blerjes, barkodi, LOT, skadenca.
-- Safe to run more than once. Base: snapshots/prod-2026-11-15.json (after 2026-11-15-seo-instagram.sql).
-- Generated: npx tsx scripts/schema-sql.ts diff prod-2026-11-15 product-admin
BEGIN;
ALTER TABLE "products" ADD COLUMN IF NOT EXISTS "cost_price" numeric;
ALTER TABLE "products" ADD COLUMN IF NOT EXISTS "stock_quantity" numeric;
ALTER TABLE "products" ADD COLUMN IF NOT EXISTS "low_stock_threshold" numeric DEFAULT 5;
ALTER TABLE "products" ADD COLUMN IF NOT EXISTS "barcode" varchar;
ALTER TABLE "products" ADD COLUMN IF NOT EXISTS "lot_number" varchar;
ALTER TABLE "products" ADD COLUMN IF NOT EXISTS "expiry_date" timestamp(3) with time zone;
ALTER TABLE "_products_v" ADD COLUMN IF NOT EXISTS "version_cost_price" numeric;
ALTER TABLE "_products_v" ADD COLUMN IF NOT EXISTS "version_stock_quantity" numeric;
ALTER TABLE "_products_v" ADD COLUMN IF NOT EXISTS "version_low_stock_threshold" numeric DEFAULT 5;
ALTER TABLE "_products_v" ADD COLUMN IF NOT EXISTS "version_barcode" varchar;
ALTER TABLE "_products_v" ADD COLUMN IF NOT EXISTS "version_lot_number" varchar;
ALTER TABLE "_products_v" ADD COLUMN IF NOT EXISTS "version_expiry_date" timestamp(3) with time zone;
COMMIT;
