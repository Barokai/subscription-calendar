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
Not covered: tests, `locales/`, `data/`, `.github/` and the live database.

### Open findings

None: 1-9 were fixed in 1.17.5, 10-16 in 1.17.6.

Small: `toLocaleString` for euros is repeated 26 times and the input style 9 times in `components/`; `app/globals.css`
has unused classes (`animate-drawCircle`, `delay-*`, `body-no-scroll`); `updateSubscription()` asks the database twice
for what its constraints already check; the changelog is a dialog inside a dialog; `layout.tsx` disables zooming.

Measured on 2026-12-28 with [crapper](https://github.com/unclebob/crapper), [dryer](https://github.com/unclebob/dryer) and
[mutator](https://github.com/unclebob/mutator); they need `tree-sitter-language-pack` 1.6.2, newer versions lack what they use:

- Complexity above 40 in one function: `ImportModal`, `SubscriptionForm`, `SubscriptionCalendar`, `IncomeForm`, `CalendarGrid`,
  `CashFlowProjection`, `SpendingLimits`, `parsePivotCsv`. Components have no tests, so their scores are high in any case.
- Duplicates: loading and deleting rows is the same code in `lib/subscriptions.ts`, `lib/incomes.ts`, `lib/credit-cards.ts`,
  `lib/shares.ts`, `lib/card-purchases.ts` and `lib/spending-limits.ts`.

### Next run

1. `git fetch`, then read only `git diff <commit above>..origin/main` and the code it touches.
2. Report findings first, with file, principle, cost and smallest fix. Reproduce them where possible; drop what does
   not hold. Change no application code: the owner decides what gets fixed, one PR per topic.
3. Remove fixed findings from the table, add new ones, and update the commit above in a `docs:` PR.
