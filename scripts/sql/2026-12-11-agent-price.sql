-- 2026-12-11 — "Çmimi në katalogun e agjentëve": a price only the agents' tablet shows.
-- Run in Supabase → SQL Editor BEFORE pushing the code. Safe to run twice.
-- Snapshot after this: scripts/sql/snapshots/agent-price.json
BEGIN;
ALTER TABLE "products" ADD COLUMN IF NOT EXISTS "agent_price" numeric;
ALTER TABLE "_products_v" ADD COLUMN IF NOT EXISTS "version_agent_price" numeric;
COMMIT;
