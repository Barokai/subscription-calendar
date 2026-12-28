# Maintenance plan

_Written 2026-11-27, after CI was added (Barokai/subscription-calendar#33). Work through the sections in order;
each one is meant to become its own PR._

## 1. Dependency PRs (Renovate)

All six were rebased onto the new CI on 2026-11-27.

| PR | Update | CI | Action |
|---|---|---|---|
| #11 | eslint-config-next 16.4.6 | ✅ | merge |
| #24 | @supabase/ssr ^0.12.0 | ✅ | **check login first**: 0.x minors can break. Open the Netlify deploy preview and test Google login, email login, the auth callback and the allowlist redirect before merging. |
| #25 | @types/node 26 | ✅ | merge if the Node version on Netlify is 26 or newer, otherwise keep @types/node on the runtime's major |
| #29 | react monorepo | ✅ | merge |
| #30 | vitest 5 | ✅ | merge |
| #26 | typescript 7 | ❌ | done later, see below |

Merge them one at a time; Renovate rebases the rest after each merge.

**TypeScript 7 (#26):** done. Oxlint replaced ESLint, whose `typescript-eslint` did not support it, and `next build` works with it.

## 2. Bug: click outside a popup does not close it

Done, see `hooks/useCalendarPopups.ts`.

## 3. React-hooks 7 warnings

Done: both rules are errors again. The lists load through `hooks/useLoadedList.ts`.

## 4. Dead code from the Google Sheets era

Done: unused components, icon files, strings, `tailwind.config.js` and the root troubleshooting scripts are removed.

## 5. Branches

Done: the merged branches are deleted, and GitHub deletes a branch after merging.

## 6. Smaller items

- `dev` script: `--turbopack` is the default in Next 16 and can go; `--experimental-https -p 443` needs admin
  rights on some systems. Consider port 3000 with HTTPS, and document why HTTPS is needed (OAuth redirect?).
- Agent instructions: move `.github/copilot-instructions.md` to `AGENTS.md` + `CLAUDE.md` (`@AGENTS.md`), like
  the other repos.
- README: mention CI and the `lint` / `typecheck` / `test` scripts.

## 7. Code review

The whole code base was reviewed once on 2026-12-28, against one set of principles: one decision in one place,
checking data where it enters, types without impossible values, operations that survive a failure halfway.

**Reviewed up to: `cbba410`** (read in full at `43ad36d`, plus the diff of Barokai/subscription-calendar#98).
Covered: `lib/`, `hooks/`, `components/`, `app/`, `proxy.ts`, `public/sw.js`, `styles/` and `supabase/`.
Not covered: tests, `locales/`, `data/`, `.github/`, the live database, and scores for complexity, duplication or
mutation testing (no tools installed).

### Open findings

Most valuable first. "Read" means found by reading only. 1, 3-6, 15 and 16 were reproduced by running the code, the
contrasts in 7 are calculated, and 10, 13 and 14 are about the structure.

| # | Where | Problem | Smallest fix |
|---|---|---|---|
| 1 | `hooks/useSubscriptions.ts` `addOne` | A new version ends the old entry first. If creating the new one then fails, the old one stays ended in the database and its payments disappear. | Restore the end date like `saveEntry()` in `lib/price-change.ts` |
| 2 | `components/subscription-calendar.tsx` `onDelete` (both) | If deleting an entry fails, nothing is shown (read). | Catch the error and show it |
| 3 | `lib/health-refunds.ts` `getPremiums` | Compares only the first word of the insurer: "Wiener Städtische" also counts "Wiener Linien". | Compare more of the name |
| 4 | `lib/csv-import.ts` `detectColumns` | Second, weaker column detection next to `lib/card-statement.ts`: with a debit/credit flag column it finds no payments, and it does not know "Umsatz", "Händler" or "Partner". | Use `guessStatementColumns()` for both |
| 5 | `lib/restore.ts`, `lib/subscriptions.ts`, `lib/incomes.ts`, `supabase/schema.sql` | Negative amounts, unknown frequencies, 31 February and an end before the start are accepted from a backup. Both forms accept an end before the start (read), and the tables have no checks for amount and day. | One check per entry type, used by create, update and restore; then checks in the tables |
| 6 | `lib/purchase-categories.ts` `getHealthInsurers` | Case-sensitive, unlike all other comparisons: "DR. HUBER" and "Dr. Huber" are two, and one becomes an insurer. | `getMerchantKey()` here, in `health-refunds.ts` and in `spending-limits.ts` |
| 7 | `components/DayUpdateDialog.tsx`, `app/error.tsx`, `app/login/page.tsx` | Contrast below 4.5: the old and new day in light mode (1.6 and 1.2), the error text (3.1), the access note (2.4). | Colors for light mode |
| 8 | `lib/*` (`UserError`), `app/error.tsx`, `app/unauthorized/page.tsx` | English texts, also for German users (read). | Error codes with texts in `locales/`; `useI18n()` on both pages |
| 9 | `supabase/schema.sql` | Running it again does not add `card_purchases.category` to an older table, although the README says it adds what is missing (read). | `add column if not exists`, as for the other tables |
| 10 | Frequencies in about 8 files | Plain text, and the lists differ: `biweekly` and `daily` are calculated, but cannot be chosen and have no label. | One `Frequency` type with one table; drop both if no stored entry uses them |
| 11 | `hooks/useSubscriptions.ts` | Demo and real mode repeat the rules for card and payment method three times. `subscriptionsRef` is set inside a state update and looks unnecessary (read). | One pure function for applying an input |
| 12 | `hooks/useCalendarPopups.ts` | Payments and incomes have separate copies of state and handlers, so hovering an income shows a second popup next to a selected payment (read). | One state: kind, entry, position |
| 13 | `components/income-chart.tsx`, `components/spending-chart.tsx` | Mostly copies, with untested geometry and without `ModalBackdrop`. `lib/pie-slices.ts` is a first step. | One chart component |
| 14 | `components/subscription-calendar.tsx` | About 1,000 lines with data, dialogs and layout. | Move reset and backup into a hook; one state for the subscription form, as for incomes |
| 15 | `components/date-utils.ts`, `components/income-detail.tsx` | `parseDate` handles formats that never occur, two helpers are unused, 30 languages are listed for two. Dates are read as UTC and show one day early west of it. | Delete them; one helper for showing ISO dates |
| 16 | `lib/supabase/middleware.ts` | The redirect to `/unauthorized` does not remove the session cookies. | Copy the cookies to the redirect |

Small: `toLocaleString` for euros is repeated 26 times and the input style 9 times in `components/`; `app/globals.css`
has unused classes (`animate-drawCircle`, `delay-*`, `body-no-scroll`); `updateSubscription()` asks the database twice
for what its constraints already check; the changelog is a dialog inside a dialog; `layout.tsx` disables zooming.

### Next run

1. `git fetch`, then read only `git diff <commit above>..origin/main` and the code it touches.
2. Report findings first, with file, principle, cost and smallest fix. Reproduce them where possible; drop what does
   not hold. Change no application code: the owner decides what gets fixed, one PR per topic.
3. Remove fixed findings from the table, add new ones, and update the commit above in a `docs:` PR.
