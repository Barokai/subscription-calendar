-- Bank purchases v1 migration
-- Allows rows in public.card_purchases without a card: paid directly from the bank account.
-- Existing data is not changed. Safe to run again.
-- The app works without it, but cannot save purchases from the bank account.

begin;

alter table public.card_purchases alter column credit_card_id drop not null;

commit;
