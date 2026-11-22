-- Product details: long text (Detajet) + specifications table. 2026-11-22.
-- Run in Supabase SQL Editor BEFORE the push. Safe to run twice.
-- Generated: schema-sql diff product-images -> product-details.
BEGIN;
CREATE TABLE IF NOT EXISTS "products_specs" (
	"_order" integer NOT NULL,
	"_parent_id" integer NOT NULL,
	"id" varchar PRIMARY KEY NOT NULL
);
CREATE TABLE IF NOT EXISTS "products_specs_locales" (
	"label" varchar NOT NULL,
	"value" varchar NOT NULL,
	"id" serial PRIMARY KEY NOT NULL,
	"_locale" "_locales" NOT NULL,
	"_parent_id" varchar NOT NULL
);
CREATE TABLE IF NOT EXISTS "_products_v_version_specs" (
	"_order" integer NOT NULL,
	"_parent_id" integer NOT NULL,
	"id" serial PRIMARY KEY NOT NULL,
	"_uuid" varchar
);
CREATE TABLE IF NOT EXISTS "_products_v_version_specs_locales" (
	"label" varchar NOT NULL,
	"value" varchar NOT NULL,
	"id" serial PRIMARY KEY NOT NULL,
	"_locale" "_locales" NOT NULL,
	"_parent_id" integer NOT NULL
);
ALTER TABLE "products_locales" ADD COLUMN IF NOT EXISTS "details" jsonb;
ALTER TABLE "_products_v_locales" ADD COLUMN IF NOT EXISTS "version_details" jsonb;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'products_specs_parent_id_fk') THEN
    ALTER TABLE "products_specs" ADD CONSTRAINT "products_specs_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."products"("id") ON DELETE cascade ON UPDATE no action;
  END IF;
END $$;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'products_specs_locales_parent_id_fk') THEN
    ALTER TABLE "products_specs_locales" ADD CONSTRAINT "products_specs_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."products_specs"("id") ON DELETE cascade ON UPDATE no action;
  END IF;
END $$;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = '_products_v_version_specs_parent_id_fk') THEN
    ALTER TABLE "_products_v_version_specs" ADD CONSTRAINT "_products_v_version_specs_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_products_v"("id") ON DELETE cascade ON UPDATE no action;
  END IF;
END $$;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = '_products_v_version_specs_locales_parent_id_fk') THEN
    ALTER TABLE "_products_v_version_specs_locales" ADD CONSTRAINT "_products_v_version_specs_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_products_v_version_specs"("id") ON DELETE cascade ON UPDATE no action;
  END IF;
END $$;
CREATE INDEX IF NOT EXISTS "products_specs_order_idx" ON "products_specs" USING btree ("_order");
CREATE INDEX IF NOT EXISTS "products_specs_parent_id_idx" ON "products_specs" USING btree ("_parent_id");
CREATE UNIQUE INDEX IF NOT EXISTS "products_specs_locales_locale_parent_id_unique" ON "products_specs_locales" USING btree ("_locale","_parent_id");
CREATE INDEX IF NOT EXISTS "_products_v_version_specs_order_idx" ON "_products_v_version_specs" USING btree ("_order");
CREATE INDEX IF NOT EXISTS "_products_v_version_specs_parent_id_idx" ON "_products_v_version_specs" USING btree ("_parent_id");
CREATE UNIQUE INDEX IF NOT EXISTS "_products_v_version_specs_locales_locale_parent_id_unique" ON "_products_v_version_specs_locales" USING btree ("_locale","_parent_id");
COMMIT;
