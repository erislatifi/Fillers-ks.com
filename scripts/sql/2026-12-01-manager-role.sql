-- 2026-12-01: new staff role "Menaxher" (manager) in Administrimi → Përdoruesit → Rolet.
-- Safe to run more than once. Run in Supabase → SQL Editor BEFORE pushing the code.
-- Generated: npx tsx scripts/schema-sql.ts diff agent-email manager (snapshot after: snapshots/manager.json)
BEGIN;
ALTER TYPE "public"."enum_users_roles" ADD VALUE IF NOT EXISTS 'manager' BEFORE 'editor';
COMMIT;
