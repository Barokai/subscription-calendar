-- Purchase categories v1 migration
-- Adds an optional column to public.card_purchases; existing data is not changed. Safe to run again.
-- The app works without it, but cannot save chosen categories.

begin;

-- Empty: the app derives the category from the description
alter table public.card_purchases add column if not exists category text;

commit;
