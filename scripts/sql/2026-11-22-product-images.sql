-- 2026-11-22: fotot e produkteve pa prerje (madhesia 'product' te Media) + Cilesimet -> 'Mbroj fotot nga kopjimi'.
-- Safe to run more than once. Base: snapshots/ordering.json (after 2026-11-21-ordering.sql).
-- Generated: npx tsx scripts/schema-sql.ts diff ordering product-images
BEGIN;
ALTER TABLE "media" ADD COLUMN IF NOT EXISTS "sizes_product_url" varchar;
ALTER TABLE "media" ADD COLUMN IF NOT EXISTS "sizes_product_width" numeric;
ALTER TABLE "media" ADD COLUMN IF NOT EXISTS "sizes_product_height" numeric;
ALTER TABLE "media" ADD COLUMN IF NOT EXISTS "sizes_product_mime_type" varchar;
ALTER TABLE "media" ADD COLUMN IF NOT EXISTS "sizes_product_filesize" numeric;
ALTER TABLE "media" ADD COLUMN IF NOT EXISTS "sizes_product_filename" varchar;
ALTER TABLE "site_settings" ADD COLUMN IF NOT EXISTS "protect_images" boolean DEFAULT true;
CREATE INDEX IF NOT EXISTS "media_sizes_product_sizes_product_filename_idx" ON "media" USING btree ("sizes_product_filename");
COMMIT;
