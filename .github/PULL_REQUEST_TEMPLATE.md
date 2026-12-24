<!-- PR title: Conventional Commits, max 72 chars, e.g. "fix(import): read German dates". It becomes the commit on main. -->

## What and why

<!-- 2-6 lines or bullets. -->

## How was it tested?

<!-- Commands, demo mode, browser. Say what you could not test. -->

## Manual steps

<!-- Remove if none. SQL to run in the Supabase dashboard, new environment variables. -->

## Checklist

<!-- Remove what does not apply. -->

- [ ] `bun run lint`, `typecheck`, `test` and `build` pass
- [ ] New logic in `lib/` has tests
- [ ] New strings are in `locales/en.ts` and `locales/de.ts`
- [ ] Demo mode still works
- [ ] New tables have RLS; schema changes also have a script in `supabase/migrations`
- [ ] README.md and AGENTS.md still match
