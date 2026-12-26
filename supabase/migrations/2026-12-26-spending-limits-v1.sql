-- Spending limits v1 migration
-- Adds one new table for monthly limits per purchase category or shop; existing data is not changed.
-- Apply it before deploying the app version that uses it: without the table, backups are not possible.
-- Safe to run again.

begin;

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

commit;
