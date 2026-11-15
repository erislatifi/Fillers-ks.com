-- 2026-11-15: SEO + Instagram. Run ONCE in Supabase → SQL Editor BEFORE pushing the code.
-- Safe to run more than once (every step checks first).
-- Part 1 (SEO): npx tsx scripts/schema-sql.ts diff featured seo
-- Part 2 (Instagram — Ballina → Instagram, token te Cilësimet → Rrjetet sociale): diff seo instagram
-- Snapshot after: snapshots/instagram.json
BEGIN;
ALTER TABLE "products_locales" ADD COLUMN IF NOT EXISTS "seo_title" varchar;
ALTER TABLE "products_locales" ADD COLUMN IF NOT EXISTS "seo_description" varchar;
ALTER TABLE "_products_v_locales" ADD COLUMN IF NOT EXISTS "version_seo_title" varchar;
ALTER TABLE "_products_v_locales" ADD COLUMN IF NOT EXISTS "version_seo_description" varchar;
ALTER TABLE "brands_locales" ADD COLUMN IF NOT EXISTS "seo_title" varchar;
ALTER TABLE "brands_locales" ADD COLUMN IF NOT EXISTS "seo_description" varchar;
ALTER TABLE "categories_locales" ADD COLUMN IF NOT EXISTS "seo_title" varchar;
ALTER TABLE "categories_locales" ADD COLUMN IF NOT EXISTS "seo_description" varchar;
ALTER TABLE "articles_locales" ADD COLUMN IF NOT EXISTS "seo_title" varchar;
ALTER TABLE "articles_locales" ADD COLUMN IF NOT EXISTS "seo_description" varchar;
ALTER TABLE "site_settings" ADD COLUMN IF NOT EXISTS "seo_site_name" varchar;
ALTER TABLE "site_settings" ADD COLUMN IF NOT EXISTS "site_url" varchar;
ALTER TABLE "site_settings" ADD COLUMN IF NOT EXISTS "seo_image_id" integer;
ALTER TABLE "site_settings" ADD COLUMN IF NOT EXISTS "google_verification" varchar;
ALTER TABLE "site_settings" ADD COLUMN IF NOT EXISTS "bing_verification" varchar;
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'site_settings_seo_image_id_media_id_fk') THEN
    EXECUTE 'ALTER TABLE "site_settings" ADD CONSTRAINT "site_settings_seo_image_id_media_id_fk" FOREIGN KEY ("seo_image_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action';
  END IF;
END $$;
CREATE INDEX IF NOT EXISTS "site_settings_seo_image_idx" ON "site_settings" USING btree ("seo_image_id");
-- Instagram
CREATE TABLE IF NOT EXISTS "homepage_instagram_posts" (
	"_order" integer NOT NULL,
	"_parent_id" integer NOT NULL,
	"id" varchar PRIMARY KEY NOT NULL,
	"image_id" integer NOT NULL,
	"link" varchar
);
CREATE TABLE IF NOT EXISTS "_homepage_v_version_instagram_posts" (
	"_order" integer NOT NULL,
	"_parent_id" integer NOT NULL,
	"id" serial PRIMARY KEY NOT NULL,
	"image_id" integer NOT NULL,
	"link" varchar,
	"_uuid" varchar
);
ALTER TABLE "homepage" ADD COLUMN IF NOT EXISTS "instagram_handle" varchar;
ALTER TABLE "_homepage_v" ADD COLUMN IF NOT EXISTS "version_instagram_handle" varchar;
ALTER TABLE "site_settings" ADD COLUMN IF NOT EXISTS "instagram_access_token" varchar;
ALTER TABLE "site_settings" ADD COLUMN IF NOT EXISTS "instagram_token_refreshed_at" timestamp(3) with time zone;
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'homepage_instagram_posts_image_id_media_id_fk') THEN
    EXECUTE 'ALTER TABLE "homepage_instagram_posts" ADD CONSTRAINT "homepage_instagram_posts_image_id_media_id_fk" FOREIGN KEY ("image_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'homepage_instagram_posts_parent_id_fk') THEN
    EXECUTE 'ALTER TABLE "homepage_instagram_posts" ADD CONSTRAINT "homepage_instagram_posts_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."homepage"("id") ON DELETE cascade ON UPDATE no action';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = '_homepage_v_version_instagram_posts_image_id_media_id_fk') THEN
    EXECUTE 'ALTER TABLE "_homepage_v_version_instagram_posts" ADD CONSTRAINT "_homepage_v_version_instagram_posts_image_id_media_id_fk" FOREIGN KEY ("image_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = '_homepage_v_version_instagram_posts_parent_id_fk') THEN
    EXECUTE 'ALTER TABLE "_homepage_v_version_instagram_posts" ADD CONSTRAINT "_homepage_v_version_instagram_posts_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_homepage_v"("id") ON DELETE cascade ON UPDATE no action';
  END IF;
END $$;
CREATE INDEX IF NOT EXISTS "homepage_instagram_posts_order_idx" ON "homepage_instagram_posts" USING btree ("_order");
CREATE INDEX IF NOT EXISTS "homepage_instagram_posts_parent_id_idx" ON "homepage_instagram_posts" USING btree ("_parent_id");
CREATE INDEX IF NOT EXISTS "homepage_instagram_posts_image_idx" ON "homepage_instagram_posts" USING btree ("image_id");
CREATE INDEX IF NOT EXISTS "_homepage_v_version_instagram_posts_order_idx" ON "_homepage_v_version_instagram_posts" USING btree ("_order");
CREATE INDEX IF NOT EXISTS "_homepage_v_version_instagram_posts_parent_id_idx" ON "_homepage_v_version_instagram_posts" USING btree ("_parent_id");
CREATE INDEX IF NOT EXISTS "_homepage_v_version_instagram_posts_image_idx" ON "_homepage_v_version_instagram_posts" USING btree ("image_id");
COMMIT;
