-- Income frequency v1 migration
-- Apply this on databases that already have public.incomes, before deploying the app version that uses it.
-- Existing incomes keep their behaviour: monthly, or once if start and end date are equal.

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
