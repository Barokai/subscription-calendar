-- Entry checks v1 migration
-- Rejects subscriptions and incomes with impossible values. Existing data is not changed. Safe to run again.
-- If an existing entry breaks a rule, the script fails and changes nothing; correct that entry first.

begin;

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

-- The same rules as in the app, see lib/entry-checks.ts
alter table public.incomes
  drop constraint if exists incomes_amount_check,
  drop constraint if exists incomes_day_of_month_check,
  drop constraint if exists incomes_dates_check,
  add constraint incomes_amount_check check (amount > 0),
  add constraint incomes_day_of_month_check check (day_of_month between 1 and 31),
  add constraint incomes_dates_check check (end_date >= start_date);

commit;
