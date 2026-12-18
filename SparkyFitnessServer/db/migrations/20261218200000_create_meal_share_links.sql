-- Migration: Share a copy of a meal with another person
-- Date: 2026-12-18
-- Re-runnable: every statement is guarded.
--
-- The owner makes a link to one of their meals. What the link hands over is
-- frozen in `snapshot` when it is made (the meal, its linked meals and the
-- foods they use), so later edits to the original never reach a link already
-- sent, and opening the link never reads the owner's library. Whoever opens
-- the link gets their own copy, written under their own RLS context. Only the
-- sha256 of the code is stored; the code is shown to the owner once.
--
-- One live link per meal: making a new one replaces it. Deleting the meal
-- deletes its link.

CREATE TABLE IF NOT EXISTS public.meal_share_links (
    meal_id UUID NOT NULL PRIMARY KEY REFERENCES public.meals(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES public."user"(id) ON DELETE CASCADE,
    code_hash VARCHAR(64) NOT NULL,
    snapshot JSONB NOT NULL,
    expires_at TIMESTAMPTZ NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_meal_share_links_snapshot_object CHECK (jsonb_typeof(snapshot) = 'object')
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_meal_share_links_code_hash
    ON public.meal_share_links(code_hash);

CREATE INDEX IF NOT EXISTS idx_meal_share_links_user
    ON public.meal_share_links(user_id);
