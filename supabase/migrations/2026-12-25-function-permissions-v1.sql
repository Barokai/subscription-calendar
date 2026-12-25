-- Function permissions v1 migration
-- Resolves warnings of the Supabase security advisor. No data or table is changed; safe to run again.

begin;

-- Fixed search path: the function cannot be redirected to objects of the same name in another schema
alter function public.handle_updated_at() set search_path = '';

-- Some Supabase projects have this function: an event trigger calls it to enable RLS on new tables.
-- The trigger does not need these rights; without them the function is no longer offered by the API.
do $$
begin
  if to_regprocedure('public.rls_auto_enable()') is not null then
    revoke execute on function public.rls_auto_enable() from public, anon, authenticated;
  end if;
end
$$;

commit;
