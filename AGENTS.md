# AGENTS.md — subscription-calendar

## Project overview

A personal subscription & cash-flow tracker built with **Next.js 16 (App Router) + React 19 + TypeScript + Tailwind CSS**, backed by **Supabase** (Postgres + Auth), deployed on **Netlify** at `cal.lab404.xyz`.

Users sign in via Google OAuth (email allowlist). A **demo mode** (no login) is always supported — use `?demo=true` or click "Try Demo" on the login page.

---

## Tech stack

| Layer | Choice |
|---|---|
| Framework | Next.js 16 (App Router, Turbopack) |
| UI | React 19 + Tailwind CSS 4 |
| Database / Auth | Supabase (Postgres + RLS + Google OAuth) |
| Icons | `simple-icons` (auto brand icons) |
| Deployment | Netlify |
| Package manager | **bun** — never npm or yarn; pinned in `package.json` (`packageManager`) and, for Netlify, in `netlify.toml` (`BUN_VERSION`): keep both the same |
| Node.js | pinned in `.node-version` (read by CI, Netlify and fnm); runs Oxlint, Vitest and Next.js |
| Tests | Vitest 5 (`vitest.config.mts` — `.mts` extension required) |
| TypeScript | 7 (`next build` type-checks with its `tsc` command) |
| Linter | Oxlint (`.oxlintrc.json`). Two original ESLint rules run in it as plugins: `purity` (Oxlint's own version also reports every `new Date()` during render) and `no-location-assign-relative-destination` (Oxlint has no such rule) |
| i18n | Custom lightweight context (`lib/i18n.tsx`) |

---

## Commands

```bash
bun run dev        # local dev (HTTPS on :443, requires local Supabase config)
bun run build      # production build — run before every push
bun run test       # run tests (Vitest)
bun run test:watch # watch mode
bun run lint       # Oxlint
bun run quality    # risky and repeated functions (docs/quality.md)
bun run quality:mutate # errors that no test notices, in what the branch changed
bun run typecheck  # tsc --noEmit
```

**Always run `bun run build` and `bun run test` before committing.** Both must pass. CI (`.github/workflows/ci.yml`) runs lint, typecheck, test, `quality` and build on every PR. If only documentation changed (`.github/scripts/only_docs_changed.sh`; `CHANGELOG*.md` counts as code), `check` passes without them and Netlify does not build (`netlify.toml`).

---

## Architecture

```
app/                  Next.js App Router pages
  layout.tsx          Root layout — wraps with I18nProvider
  login/page.tsx      Google OAuth login + demo entry
  auth/callback/      Supabase OAuth callback
  icons/brands/       Brand icons for the requested names (open without login)
  manifest.ts         Web app manifest; the PNG icons are in public/icons
  offline/            Offline page, one self-contained file stored by public/sw.js
  version/, changelog/  Version and changelog as JSON, created during the build
  exchange-rates/     Daily ECB rates, cached for six hours
components/           React components (all "use client")
  subscription-calendar.tsx   Main app shell: loads the data, opens the dialogs
  CalendarHeader.tsx          Month navigation, totals, theme, language, sign-out
  CalendarGrid.tsx            Weekdays and days of the month, drag to another day
  DetailPopup.tsx             Frame for entry details: next to the mouse, bottom sheet on phones
  BudgetChart.tsx             Income vs. expenses and the 50/30/20 rule, month or year
  DataSection.tsx             Backup, restore and reset in the tab "Manage"
  DayUpdateDialog.tsx         Confirm a new billing day after dragging
  ResetDialog.tsx             Confirm deleting all data
  RestoreDialog.tsx           Restore a backup file
  SubscriptionForm.tsx        Add/edit subscriptions
  ImportModal.tsx             CSV import (bank + pivot sheet)
  CardStatementImport.tsx     Card statement import (single purchases)
  HealthRefunds.tsx           Premiums and refunds of health insurers, with the refunded bills
  ShopRefunds.tsx             Spent and refunded per shop, by card and bank account
  PurchaseList.tsx            Card purchases of a day, with their category
  SpendingLimits.tsx          Monthly limits per category or shop, with what is left
  PurchaseSpending.tsx        Card purchases of a year by category and shop
  CategoryQuestions.tsx       Asks for the category of people and unknown shops
  EmptyState.tsx              What appears here once there is data, with the next step; never while loading or after an error
  EntryList.tsx               All payments and incomes with search, filters and sorting
  IncomeForm.tsx              Add/edit income
  Accounts.tsx                Balances of this browser; AccountForm.tsx to edit, AccountSetup.tsx for the first amounts
  AccountChart.tsx            Available and total money over the next 12 months
  CashFlowProjection.tsx      12-month cash-flow chart + table
  YearlyProjection.tsx        Cost projection & insights
  MonthChart.tsx              Expenses or incomes of a month; PieChart.tsx draws them with their list
  MonthlySummaryTable.tsx     Per-day breakdown table
  SubscriptionTrends.tsx      Month-over-month spending trend
  LoadingScreen.tsx           Calendar filling in while code or entries load; goes on when shown again elsewhere
  LanguageSwitcher.tsx        DE/EN toggle
  AppVersion.tsx              Version at the bottom; opens ChangelogDialog.tsx
  input-style.ts              Look of all text fields and selects
  lazy.ts                     lazy(): loads dialogs and the card section when first shown
  PriceChangeChoice.tsx       Asks from when a new amount applies, in both forms
  UpcomingDays.tsx            Next payments as a list, on phones only
  UpdateNotice.tsx            Looks for a new version, offers to reload
lib/
  subscriptions.ts    Subscription CRUD (Supabase)
  incomes.ts          Income CRUD (Supabase)
  accounts.ts         Accounts: guessed kind of an entry, balance today and per month, reading the stored data
  backup.ts           Backup download (JSON); extend it and restore.ts when adding a data type
  restore.ts          Backup → empty account: checks the file, new ids, removes everything if a step fails
  card-bills.ts       Credit card bills: debit dates, bills per month, bank debits for the cash flow
  health-refunds.ts   Refunds of health insurers → bills: by day or amount in the text, or because they add up
  budget.ts           Needs, wants and savings of a month (50/30/20), guessed by category
  cash-flow.ts        12-month cash flow: what comes after today, with estimated card purchases
  card-purchases.ts   Single purchases CRUD (Supabase), without a card if paid from the bank account; not visible to shared viewers
  spending-limits.ts  Monthly limits CRUD (Supabase), progress and average; not visible to shared viewers
  purchase-categories.ts  Category and shop of a card purchase: guessed from the description unless chosen; finds transfers to people
  category-questions.ts  Asks for what cannot be guessed, and reuses the choices for imports and suggestions
  row-style.ts        Stripes and hover for rows with a name left and an amount right
  card-statement.ts   Card or bank statement CSV → purchases: columns, duplicates, recurring payments, what is preselected
  bank-statement.ts   Long texts of bank rows → shop, real day of a card payment, way of paying
  csv-import.ts       CSV parser (bank + pivot formats)
  supabase/rows.ts    getRows(), getUser(), deleteRow(), unwrap(): what all lists do with the database
  supabase/retry-fetch.ts  Repeats requests rejected right after login (token "issued at future")
  import-inputs.ts    Pivot rows → subscription/income entries (price versions, day, card); rows that are not stored yet
  calendar-grid.ts    Days shown for a month, weekday names
  month-totals.ts     Totals and chart entries of a month, totals per day
  ownership.ts        Own or shared entry; nothing counts as own while the user is unknown
  pie-slices.ts       Shares, drawing and categories for the charts of a month
  insights.ts         Annual costs, upcoming rare payments, price increases
  price-change.ts     New amount from a day on: ends the old entry and starts a new one
  popup-position.ts   Where the details popup fits on the screen
  entry-popup.ts      What the popup with the details shows after hovering, leaving and clicking
  entry-list.ts       Search, filters and order of the entry list
  entry-checks.ts     Checks of subscriptions and incomes before saving, for forms, imports and backups
  dates.ts            Today, and how to show a stored day: formatIsoDate(), never new Date(iso)
  error-text.ts       What to show for an error: details in development only
  format-amount.ts    formatAmount(): amounts of money for the user, never toLocaleString with a currency
  exchange-rates.ts   Currency codes, conversion to euros for totals
  upcoming.ts         Next days with payments, income or card bills
  frequencies.ts      Frequency type and the one table with all payment intervals
  frequency-utils.ts  Payment dates: getPaymentDays(), getMonthlyAmount(), next payment
  i18n.tsx            I18nProvider, useI18n(), tpl()
  brand-icons.ts      simple-icons lookup, server only (used by app/icons/brands/route.ts)
  icons.ts            Brand icons and colors in the browser: loads the needed icons in one request, initials until then; brands looked for within names
  entry-symbols.ts    Symbol by name or category for entries without a brand icon (paths in symbol-paths.ts)
hooks/
  useLoadedList.ts    Loading, errors and demo data for the lists; used by the use<Entity> hooks
  useStoredData.ts    All lists of the user, with backup and reset; extend both when adding a data type
  useSubscriptions.ts React hook wrapping lib/subscriptions.ts
  useIncomes.ts       React hook wrapping lib/incomes.ts
  useSpendingLimits.ts  React hook wrapping lib/spending-limits.ts
  useAccounts.ts      Accounts in localStorage, one key per user
  useExchangeRates.ts Loads the rates if an entry is not in euros
  useCalendarPopups.ts  The popup with the details of an entry, expanded days
locales/
  en.ts               Canonical EN strings + Locale type
  de.ts               DE translations (must satisfy Locale type)
data/
  mock-subscriptions.ts  mockSubscriptions + mockIncomes for demo mode
supabase/
  schema.sql          Full DB schema (run in Supabase SQL editor)
lib/__tests__/
  csv-import.test.ts  CSV parsing tests; subscription-versioning.test.ts
```

---

## Security — non-negotiable rules

1. **Row Level Security (RLS) is mandatory** on every Supabase table. Every table must have a policy `using (auth.uid() = user_id)`. Never disable RLS.
2. **No secrets in source code.** All keys go in `.env.local` (gitignored). See `.env.example` for required vars.
3. **Google OAuth email allowlist** — controlled via Supabase "Allowed emails" list. Never open public sign-up.
4. **Never expose service-role keys** on the client. Only the anon key goes in `NEXT_PUBLIC_*`.
5. **`"use client"` components never access the Supabase service role.** All DB access is through `createClient()` from `@/lib/supabase/client` (uses anon key + user session).
6. **Validate all user input** before sending to Supabase (amount > 0, day 1–31, required fields). Subscriptions and incomes: `lib/entry-checks.ts`, also for new rules.
7. **Account balances are NEVER sent to the database.** They are kept in `localStorage` per user (`hooks/useAccounts.ts`) and in the backup file. The start balance typed without a bank account and the expected card purchases in CashFlowProjection are not persisted at all.
8. **Never show messages of the server, the database or the browser** outside of development: use `getErrorText(err, t, fallback)` (`lib/error-text.ts`), which also applies to server routes and the console. Errors for the user are a `UserError` with a code; its text is `t.userErrors[code]`.

---

## Internationalization (i18n)

- **Default language:** English (`en`).
- **Auto-detection:** `navigator.language.startsWith("de")` → switch to German. Persisted in `localStorage` under key `app_language`.
- **Locale files:** `locales/en.ts` is the canonical source. `locales/de.ts` must satisfy `type Locale = typeof en` — TypeScript enforces completeness.
- **Usage in components:**
  ```tsx
  import { useI18n } from "@/lib/i18n";
  const { t, tpl } = useI18n();
  // static string:  t.nav.signOut
  // template:       tpl(t.cashFlow.negativeWarning, { month: "June" })
  ```
- **Adding a new string:** add to `locales/en.ts` first, then add the German translation to `locales/de.ts`. TypeScript will error if de.ts is incomplete.
- **Never hardcode UI strings** — every user-visible string must go through `t.*`.
- **`userLocale`** (e.g. `"de-AT"`) comes from `useI18n().userLocale` — use it for all `toLocaleString()` calls. Do not maintain a separate `userLocale` state.

---

## Currencies

- Totals, charts, card bills and the cash flow are in euros. Compute them from entries converted with `convertToEuro()` / `sumInEuro()` (`lib/exchange-rates.ts`), never from raw amounts.
- Whatever can be opened or edited gets the original entry; otherwise an edit would save the converted amount.
- Entries without a rate are left out of totals, and `ExchangeRateNote` says so.

---

## Database conventions

- All tables: `id uuid primary key default gen_random_uuid()`, `user_id uuid not null references auth.users(id) on delete cascade`, `created_at`, `updated_at`.
- Always add `created_at` / `updated_at` with `not null default now()`.
- Always add the `set_*_updated_at` trigger using `public.handle_updated_at()`.
- Always `grant select, insert, update, delete on public.<table> to authenticated`.
- Always add `create index if not exists <table>_user_id_idx on public.<table>(user_id)`.
- DB column names are **snake_case**. TypeScript interfaces are **camelCase**. Use `fromDb()` / `toDb()` helpers — see `lib/subscriptions.ts` as the canonical pattern.

---

## CRUD pattern

Follow `lib/subscriptions.ts` exactly when adding a new data type:

```
lib/<entity>.ts          — interface, input type, DbRow, fromDb, toDb, CRUD fns
hooks/use<Entity>.ts     — React hook (load/add/update/remove), demo mode support
components/<Entity>Manager.tsx  — UI (or a form plus EntryList) (uses useI18n, isDarkMode, userLocale props)
data/mock-*.ts           — mock data for demo mode
```

The hook pattern: accept `(demoMode: boolean, mockData: T[])`. In demo mode, use mock data instead of Supabase. Load through `useLoadedList()`, which does both.

---

## Testing

- Test framework: **Vitest 5**, config in `vitest.config.mts`.
- Tests location: `lib/__tests__/`.
- **Write tests for all pure logic** in `lib/` — especially CSV parsing, frequency utils, `dates.ts`.
- Run `bun run test` after every change. All tests must pass before committing.
- Do not add tests for React components unless specifically asked.

## Quality checks

- `bun run quality` runs in CI for `lib/` and `hooks/`: no function with a CRAP score above 10, no two functions that are 80% the same. Split, test or share; do not raise the limits, and do not add entries to `scripts/quality/known.json`.
- Before opening a PR that changes logic in `lib/` or `hooks/`, run `bun run quality:mutate`: add a test for a planted error that nobody notices, or delete code that does nothing. `docs/quality.md` says which ones to leave.
- Once a month: the pass described at the end of `docs/quality.md`.

## How to change code

- First make it work, then make it right. See a test fail for the expected reason before changing the logic; if an honest test is impractical, say so instead of writing a bad one.
- Reproduce a bug and fix its cause. A check that only hides it is no fix.
- One decision lives in one place. Remove complexity before adding something, then make the smallest change that solves the problem.
- Check data where it enters, trust it inside, and make impossible values impossible in the types.
- Running something twice, or after it stopped halfway, must end in the same state.
- When refactoring, pin the behavior with tests first. Small commits, each with why, what and how it was checked.

---

## CSV import

Two supported formats. `lib/csv-import.ts` reads the pivot sheet and finds recurring charges; the columns of bank statements are found in `lib/card-statement.ts`, for this import and for single purchases:

1. **Bank statement** — any CSV with date / description / amount columns. Recurring charges auto-detected. Day comes before month (`05.03.2024` = 5 March); slash dates are read as month first only if another row proves it. The more frequent sign in the amount column is taken as the charges, the other as credits.
2. **Pivot sheet** — rows = subscriptions, columns = months. Supports English and German (Austrian) month names, with or without year. Groups/categories supported, optional day (`Tag`/`Day`) and card (`Karte`/`Card`) columns. Months without a year use the year chosen in the import dialog.

`PivotRow` now includes `hasPriceVariance`, `minAmount`, `maxAmount` — always populate these when building rows. Display a warning badge in the UI for rows where `hasPriceVariance === true`.

Interval/frequency mapping: `Monatlich` → monthly, `Quartal`/`Quarterly` → quarterly, `Jährlich`/`Yearly` → yearly, `Halbjährlich` → biannually, `Wöchentlich` → monthly, because pivot cells hold the amount of a whole month. `6-monatlich` and similar are read as numbers of months.

`getPriceVersions()` turns a row into entries that charge exactly the paid months. Keep it that way: the interval only decides how the entry continues after the sheet.

---

## Performance guidelines

- **No unnecessary re-renders.** Use `useCallback` + `useEffect` dependency arrays carefully.
- **Mock data for demo mode** is static — don't re-create arrays on every render (keep in `data/` files, not inline).
- **12-month cash-flow projection** is computed with `useMemo` — keep it that way.
- **Avoid heavy client bundles.** Do not add large dependencies without discussion.
- **`simple-icons` is already included** — use it for brand icons instead of images, through `lib/icons.ts`. Never import it in client code: that adds 5 MB to the bundle.

---

## Maintainability

- **One concern per file.** DB logic in `lib/`, state in `hooks/`, UI in `components/`.
- **No prop drilling more than 2 levels.** Prefer context (e.g. `useI18n()`) or co-location.
- **Dark mode** is a prop `isDarkMode: boolean` passed to every component — not a context. For plain colors use the `dark:` variant instead; it follows the same setting through a class on `<html>`. Never use a color for dark mode only: text needs a contrast of 4.5 in both.
- **Dialogs** use `ModalBackdrop`, which handles the focus and names the dialog after its heading (`hooks/useDialogFocus.ts`). Everything clickable must be reachable with the keyboard: use buttons, and connect labels with their fields. Oxlint checks this; disable a rule only for a line, with the other way for the keyboard as the reason.
- **`userLocale`** (e.g. `"de-AT"`) is a prop to components that need it — comes from `useI18n().userLocale`.
- **Subscription end dates** signal cancellation. Never hard-delete a subscription from the UI — set `endDate` instead (delete is available but the UX should prefer end-dating).
- **Comment only non-obvious logic.** Don't add obvious comments.

---

## Git & PR workflow

- **Always ask for approval before pushing major changes** (new features, schema changes, breaking refactors).
- `main` is protected: changes go through a PR, the CI job `check` must pass, and the branch must be up to date with `main`. No force pushes.
- Branch from `main` with a descriptive name (`feat/…`, `fix/…`, `docs/…`, `ci/…`); one PR per change. GitHub only allows squash merges and deletes the branch afterwards.
- Conventional Commits: `type(scope): subject`, English, imperative, no trailing period, first line max 72 characters. The scope is optional.
- Types: `feat` (new capability), `fix` (bug, security, runtime dependency update), `docs`, `refactor`, `perf`, `test`, `build` (toolchain, dev dependencies), `ci` (workflows, Renovate config), `style`, `revert`. Avoid `chore`; use it only if no other type fits.
- Breaking change: `!` after the type or scope, e.g. `feat(api)!: drop v1`.
- Dependency updates (Renovate): `build(deps)` for minor and patch updates (runtime and dev) and dev majors, `fix(deps)` for runtime majors, `ci(deps)` for GitHub Actions.
- The PR title becomes the squash commit on `main`, so it follows the same format; `pr_title.yml` checks it.
- PR description: compact, 2-6 lines or bullets with what and why and how it was verified, following `.github/PULL_REQUEST_TEMPLATE.md`. No filler sections.
- Before any push: run `bun run build` + `bun run test`. Both must pass.
- Schema changes (`supabase/schema.sql`) must be accompanied by a note in the PR body reminding the reviewer to run the SQL in the Supabase dashboard.
- **After every push, re-check the PR description** and update it if it no longer matches. Always name manual steps (e.g. Supabase SQL to run) and new env vars. Update `README.md` in the same PR when behavior changes.
- Renovate (`renovate.json`) runs monthly and groups minor and patch updates; major updates need approval in the Dependency Dashboard. GitHub Actions are pinned to commit SHAs.

## Versions and changelog

- The version lives only in `package.json` (semver) and is injected as `NEXT_PUBLIC_APP_VERSION` by `next.config.ts`. It is shown at the bottom of the calendar and the login page and opens the changelog.
- **Always recommend bumping the version, in the same PR as the change** (not afterwards), together with the README and PR description checks. Rule of thumb: `bun run version:patch` (fixes, tweaks), `version:minor` (features), `version:major` (breaking changes). Ask the user if unsure. Docs-only, tooling and CI changes need no bump, and one bump per PR is enough.
- Every bump needs an entry at the top of `CHANGELOG.md` and `CHANGELOG.de.md`; tests compare both with each other and with `package.json`. Write for the people using the app: one short bullet per change they notice, no internals. The format is described at the top of `CHANGELOG.md`.
- After the merge, `.github/workflows/tag.yml` tags the commit as `v<version>`. Never create these tags by hand.
- Open pages ask `/version` every 30 minutes and when they come back into view (`components/UpdateNotice.tsx`). They only learn about a deployment if the version was bumped. `mayReload()` decides when a page may reload by itself: never after something was typed, because the start balance exists only in the page.

## Next.js 16 notes

- **Proxy file:** In Next.js 16, `middleware.ts` was renamed to `proxy.ts`. The root proxy file is `proxy.ts` — the actual session logic lives in `lib/supabase/middleware.ts` (unchanged). The exported function must be named `proxy`, not `middleware`.
- Do not re-introduce `middleware.ts` — Netlify will crash the edge function if the deprecated name is used.

---

## Environment variables

Required in `.env.local` (see `.env.example`):

```
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
```

For local development with Google OAuth, follow the Supabase local dev guide:
https://supabase.com/docs/guides/auth/social-login/auth-google#local-development

Add `http://localhost:3000` (or `https://localhost`) to the Supabase "Redirect URLs" and to the Google Cloud OAuth allowed origins when testing locally.

---

## PWA

- `public/sw.js` caches the offline page only. Never cache entries or Supabase responses: they are personal data and would stay on the device after signing out.
- Change the cache name in `public/sw.js` when the offline page changes.
- Files needed without a login (manifest, service worker, offline page, icons) are excluded in the `proxy.ts` matcher.
- The service worker is registered in production builds only.

---

## Demo mode

- Entry: `?demo=true` query param or "Try Demo" button on login.
- All Supabase calls are skipped in demo mode.
- Mock data lives in `data/mock-subscriptions.ts` — exports `mockSubscriptions` and `mockIncomes`.
- **Demo mode must always work** — never break it when adding new features. Add mock data alongside every new data type.
- The `useSubscriptions(demoMode, mockData)` / `useIncomes(demoMode, mockData)` hook pattern handles this automatically.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
