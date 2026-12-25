-- Card purchases v1 migration
-- Apply this on databases that already have public.credit_cards, before deploying the app version that uses it.
-- Adds one new table; existing tables and data are not changed.

begin;

create table if not exists public.card_purchases (
  id             uuid        primary key default gen_random_uuid(),
  user_id        uuid        not null references auth.users(id) on delete cascade,
  credit_card_id uuid        not null,
  purchase_date  date        not null,
  description    text        not null,
  amount         numeric(10,2) not null, -- negative for refunds
  currency       text        not null default 'EUR',
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  constraint card_purchases_amount_check check (amount <> 0),
  constraint card_purchases_credit_card_owner_fk
    foreign key (user_id, credit_card_id)
    references public.credit_cards(user_id, id)
    on delete cascade
);

grant select, insert, update, delete on public.card_purchases to authenticated;
alter table public.card_purchases enable row level security;

-- Deliberately no policy for shared viewers: single purchases are more private than recurring payments.
drop policy if exists "Users can manage their own card purchases" on public.card_purchases;
create policy "Users can manage their own card purchases"
  on public.card_purchases
  for all
  using  (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create or replace trigger set_card_purchases_updated_at
  before update on public.card_purchases
  for each row execute function public.handle_updated_at();

create index if not exists card_purchases_user_id_idx
  on public.card_purchases(user_id);

create index if not exists card_purchases_user_id_credit_card_id_idx
  on public.card_purchases(user_id, credit_card_id);

commit;
