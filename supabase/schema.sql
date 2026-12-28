-- Run this in the Supabase SQL editor to set up the schema.
-- Safe to run again: existing data is kept, and policies and triggers are recreated.
-- Order matters: function, tables, then the policies that refer to other tables.
-- Every table needs both the grant to authenticated and Row Level Security, so users see only their own rows.

begin;

-- pgcrypto is required for gen_random_uuid(); most Supabase projects have it
-- enabled by default, but this makes the script self-contained.
create extension if not exists pgcrypto;

-- Auto-update updated_at on row changes
create or replace function public.handle_updated_at()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- Some Supabase projects have this function: an event trigger calls it to enable RLS on new tables.
-- The trigger does not need these rights; without them the function is no longer offered by the API.
do $$
begin
  if to_regprocedure('public.rls_auto_enable()') is not null then
    revoke execute on function public.rls_auto_enable() from public, anon, authenticated;
  end if;
end
$$;

-- ---------------------------------------------------------------------------
-- Credit cards
-- ---------------------------------------------------------------------------

create table if not exists public.credit_cards (
  id           uuid        primary key default gen_random_uuid(),
  user_id      uuid        not null references auth.users(id) on delete cascade,
  name         text        not null,
  statement_day integer    not null,
  due_day      integer     not null,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  constraint credit_cards_statement_day_check check (statement_day between 1 and 31),
  constraint credit_cards_due_day_check check (due_day between 1 and 31)
);

grant select, insert, update, delete on public.credit_cards to authenticated;
alter table public.credit_cards enable row level security;

drop policy if exists "Users can manage their own credit cards" on public.credit_cards;
create policy "Users can manage their own credit cards"
  on public.credit_cards
  for all
  using  (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create or replace trigger set_credit_cards_updated_at
  before update on public.credit_cards
  for each row execute function public.handle_updated_at();

create index if not exists credit_cards_user_id_idx
  on public.credit_cards(user_id);

create unique index if not exists credit_cards_user_id_id_key
  on public.credit_cards(user_id, id);

-- ---------------------------------------------------------------------------
-- Subscriptions
-- ---------------------------------------------------------------------------

create table if not exists public.subscriptions (
  id           uuid        primary key default gen_random_uuid(),
  user_id      uuid        not null references auth.users(id) on delete cascade,
  name         text        not null,
  amount       numeric(10,2) not null,
  currency     text        not null default 'EUR',
  frequency    text        not null default 'monthly',
  payment_method text      not null default 'bank',
  credit_card_id uuid,
  day_of_month integer     not null,
  color        text,
  category     text,
  start_date   date        not null,
  end_date     date,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

-- Columns added after the first version of the table

alter table public.subscriptions
  add column if not exists payment_method text not null default 'bank';

alter table public.subscriptions
  add column if not exists credit_card_id uuid;

update public.subscriptions
set payment_method = 'bank'
where payment_method is null;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'subscriptions_payment_method_check'
      and conrelid = 'public.subscriptions'::regclass
  ) then
    alter table public.subscriptions
      add constraint subscriptions_payment_method_check
      check (payment_method in ('bank', 'credit_card'));
  end if;
end
$$;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'subscriptions_payment_method_card_pair_check'
      and conrelid = 'public.subscriptions'::regclass
  ) then
    alter table public.subscriptions
      add constraint subscriptions_payment_method_card_pair_check
      check (
        (payment_method = 'bank' and credit_card_id is null)
        or (payment_method = 'credit_card' and credit_card_id is not null)
      );
  end if;
end
$$;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'subscriptions_credit_card_owner_fk'
      and conrelid = 'public.subscriptions'::regclass
  ) then
    alter table public.subscriptions
      add constraint subscriptions_credit_card_owner_fk
      foreign key (user_id, credit_card_id)
      references public.credit_cards(user_id, id)
      on delete restrict;
  end if;
end
$$;

-- The same rules as in the app, see lib/entry-checks.ts. Recreated, so that a changed rule is applied too.
alter table public.subscriptions
  drop constraint if exists subscriptions_amount_check,
  drop constraint if exists subscriptions_day_of_month_check,
  drop constraint if exists subscriptions_frequency_check,
  drop constraint if exists subscriptions_dates_check,
  add constraint subscriptions_amount_check check (amount > 0),
  add constraint subscriptions_day_of_month_check check (day_of_month between 1 and 31),
  add constraint subscriptions_frequency_check
    check (frequency in ('once', 'daily', 'weekly', 'biweekly', 'monthly', 'quarterly', 'biannually', 'yearly')),
  add constraint subscriptions_dates_check check (end_date >= start_date);

grant select, insert, update, delete on public.subscriptions to authenticated;
alter table public.subscriptions enable row level security;

drop policy if exists "Users can manage their own subscriptions" on public.subscriptions;
create policy "Users can manage their own subscriptions"
  on public.subscriptions
  for all
  using  (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create or replace trigger set_updated_at
  before update on public.subscriptions
  for each row execute function public.handle_updated_at();

create index if not exists subscriptions_user_id_idx
  on public.subscriptions(user_id);

create index if not exists subscriptions_credit_card_id_idx
  on public.subscriptions(credit_card_id);

-- ---------------------------------------------------------------------------
-- Income sources
-- ---------------------------------------------------------------------------

create table if not exists public.incomes (
  id           uuid        primary key default gen_random_uuid(),
  user_id      uuid        not null references auth.users(id) on delete cascade,
  name         text        not null,
  amount       numeric(10,2) not null,
  currency     text        not null default 'EUR',
  frequency    text        not null default 'monthly',
  day_of_month integer     not null,
  start_date   date        not null,
  end_date     date,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

-- Column added after the first version of the table

alter table public.incomes
  add column if not exists frequency text not null default 'monthly';

-- One-time incomes were stored with the same start and end date
update public.incomes
set frequency = 'once'
where end_date = start_date and frequency <> 'once';

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'incomes_frequency_check'
      and conrelid = 'public.incomes'::regclass
  ) then
    alter table public.incomes
      add constraint incomes_frequency_check
      check (frequency in ('once', 'monthly', 'quarterly', 'biannually', 'yearly', 'weekly'));
  end if;
end
$$;

-- The same rules as in the app, see lib/entry-checks.ts
alter table public.incomes
  drop constraint if exists incomes_amount_check,
  drop constraint if exists incomes_day_of_month_check,
  drop constraint if exists incomes_dates_check,
  add constraint incomes_amount_check check (amount > 0),
  add constraint incomes_day_of_month_check check (day_of_month between 1 and 31),
  add constraint incomes_dates_check check (end_date >= start_date);

grant select, insert, update, delete on public.incomes to authenticated;
alter table public.incomes enable row level security;

drop policy if exists "Users can manage their own incomes" on public.incomes;
create policy "Users can manage their own incomes"
  on public.incomes
  for all
  using  (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create or replace trigger set_incomes_updated_at
  before update on public.incomes
  for each row execute function public.handle_updated_at();

create index if not exists incomes_user_id_idx
  on public.incomes(user_id);

-- ---------------------------------------------------------------------------
-- Card purchases from imported statements
-- ---------------------------------------------------------------------------

create table if not exists public.card_purchases (
  id             uuid        primary key default gen_random_uuid(),
  user_id        uuid        not null references auth.users(id) on delete cascade,
  credit_card_id uuid,       -- empty: paid directly from the bank account
  purchase_date  date        not null,
  description    text        not null,
  amount         numeric(10,2) not null, -- negative for refunds
  currency       text        not null default 'EUR',
  category       text,       -- empty: derived from the description
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  constraint card_purchases_amount_check check (amount <> 0),
  constraint card_purchases_credit_card_owner_fk
    foreign key (user_id, credit_card_id)
    references public.credit_cards(user_id, id)
    on delete cascade
);

-- Existing databases: the category was added later, and purchases without a card were not possible before
alter table public.card_purchases add column if not exists category text;
alter table public.card_purchases alter column credit_card_id drop not null;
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

-- ---------------------------------------------------------------------------
-- Monthly spending limits per purchase category or shop
-- ---------------------------------------------------------------------------

create table if not exists public.spending_limits (
  id           uuid        primary key default gen_random_uuid(),
  user_id      uuid        not null references auth.users(id) on delete cascade,
  kind         text        not null,
  target       text        not null, -- purchase category or name of the shop
  amount       numeric(10,2) not null, -- per month, in euros
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  constraint spending_limits_kind_check check (kind in ('category', 'shop')),
  constraint spending_limits_target_check check (btrim(target) <> ''),
  constraint spending_limits_amount_check check (amount > 0),
  constraint spending_limits_target_unique unique (user_id, kind, target)
);

grant select, insert, update, delete on public.spending_limits to authenticated;
alter table public.spending_limits enable row level security;

-- No policy for shared viewers: they do not see the purchases either.
drop policy if exists "Users can manage their own spending limits" on public.spending_limits;
create policy "Users can manage their own spending limits"
  on public.spending_limits
  for all
  using  (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create or replace trigger set_spending_limits_updated_at
  before update on public.spending_limits
  for each row execute function public.handle_updated_at();

create index if not exists spending_limits_user_id_idx
  on public.spending_limits(user_id);

-- ---------------------------------------------------------------------------
-- Read-only sharing
-- ---------------------------------------------------------------------------

create table if not exists public.subscription_shares (
  id            uuid        primary key default gen_random_uuid(),
  owner_user_id uuid        not null references auth.users(id) on delete cascade,
  viewer_email  text        not null,
  role          text        not null default 'viewer',
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  constraint subscription_shares_role_check check (role in ('viewer')),
  constraint subscription_shares_viewer_email_lower_check check (viewer_email = lower(viewer_email))
);

grant select, insert, update, delete on public.subscription_shares to authenticated;
alter table public.subscription_shares enable row level security;

drop policy if exists "Owners can manage their own shares" on public.subscription_shares;
create policy "Owners can manage their own shares"
  on public.subscription_shares
  for all
  using (auth.uid() = owner_user_id)
  with check (auth.uid() = owner_user_id);

drop policy if exists "Viewers can see shares granted to their email" on public.subscription_shares;
create policy "Viewers can see shares granted to their email"
  on public.subscription_shares
  for select
  using (viewer_email = lower(coalesce(auth.jwt()->>'email', '')));

create or replace trigger set_subscription_shares_updated_at
  before update on public.subscription_shares
  for each row execute function public.handle_updated_at();

create unique index if not exists subscription_shares_owner_email_unique
  on public.subscription_shares(owner_user_id, viewer_email);

create index if not exists subscription_shares_lookup_idx
  on public.subscription_shares(owner_user_id, viewer_email, role);

drop policy if exists "Shared viewers can read subscriptions" on public.subscriptions;
create policy "Shared viewers can read subscriptions"
  on public.subscriptions
  for select
  using (
    exists (
      select 1
      from public.subscription_shares shares
      where shares.owner_user_id = subscriptions.user_id
        and shares.role = 'viewer'
        and shares.viewer_email = lower(coalesce(auth.jwt()->>'email', ''))
    )
  );

drop policy if exists "Shared viewers can read incomes" on public.incomes;
create policy "Shared viewers can read incomes"
  on public.incomes
  for select
  using (
    exists (
      select 1
      from public.subscription_shares shares
      where shares.owner_user_id = incomes.user_id
        and shares.role = 'viewer'
        and shares.viewer_email = lower(coalesce(auth.jwt()->>'email', ''))
    )
  );

drop policy if exists "Shared viewers can read credit cards" on public.credit_cards;
create policy "Shared viewers can read credit cards"
  on public.credit_cards
  for select
  using (
    exists (
      select 1
      from public.subscription_shares shares
      where shares.owner_user_id = credit_cards.user_id
        and shares.role = 'viewer'
        and shares.viewer_email = lower(coalesce(auth.jwt()->>'email', ''))
    )
  );

commit;
