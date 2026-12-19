-- Migration: keep a meal share link's code, encrypted, so its owner can copy it again
-- Date: 2026-12-19
-- Re-runnable. Links made before this have no stored code and simply cannot be
-- shown again; they keep working until they expire or are replaced.

ALTER TABLE public.meal_share_links ADD COLUMN IF NOT EXISTS encrypted_code TEXT;
ALTER TABLE public.meal_share_links ADD COLUMN IF NOT EXISTS code_iv TEXT;
ALTER TABLE public.meal_share_links ADD COLUMN IF NOT EXISTS code_tag TEXT;
