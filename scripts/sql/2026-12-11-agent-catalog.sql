-- 2026-12-11 — Agents' catalogue: products only for agents, cannulas/needles by box or piece.
-- Run in Supabase → SQL Editor BEFORE pushing the code. Safe to run twice.
-- Snapshot after this: scripts/sql/snapshots/agent-catalog.json
BEGIN;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'enum_orders_items_unit') THEN
    EXECUTE 'CREATE TYPE "public"."enum_orders_items_unit" AS ENUM(''box'', ''piece'')';
  END IF;
END $$;

ALTER TABLE "orders_items" ADD COLUMN IF NOT EXISTS "unit" "enum_orders_items_unit" DEFAULT 'box';
ALTER TABLE "products" ADD COLUMN IF NOT EXISTS "agent_only" boolean DEFAULT false;
ALTER TABLE "products" ADD COLUMN IF NOT EXISTS "sell_by_piece" boolean DEFAULT false;
ALTER TABLE "products" ADD COLUMN IF NOT EXISTS "pieces_per_box" numeric;
ALTER TABLE "products" ADD COLUMN IF NOT EXISTS "piece_price" numeric;
ALTER TABLE "_products_v" ADD COLUMN IF NOT EXISTS "version_agent_only" boolean DEFAULT false;
ALTER TABLE "_products_v" ADD COLUMN IF NOT EXISTS "version_sell_by_piece" boolean DEFAULT false;
ALTER TABLE "_products_v" ADD COLUMN IF NOT EXISTS "version_pieces_per_box" numeric;
ALTER TABLE "_products_v" ADD COLUMN IF NOT EXISTS "version_piece_price" numeric;

COMMIT;
