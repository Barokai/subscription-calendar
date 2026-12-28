# Checks of the code

Two checks beside the linter and the tests, for `lib/` and `hooks/`. Components are left out: they have no tests, so
nearly all of them would fail. The scripts are in `scripts/quality/`, their tests in `lib/__tests__/quality.test.ts`.

## `bun run quality`: risky and repeated functions

Runs in CI on every pull request that changes code, with the coverage of the test step. It fails for

- a function with a **CRAP score** above 10: branches² × (1 − share of its statements that a test runs)³ + branches.
  Up to nine branches are fine with tests, two or three without. Split the function or test it.
- two functions that are **at least 80% the same**. Give both one helper.

`scripts/quality/known.json` lists the functions that were above 10 when the check came in. Their scores may only fall:
the check also fails if an entry allows more than its function needs. Do not add entries.

## `bun run quality:mutate`: errors that no test notices

Covered does not mean checked. This plants one small error at a time (`===` becomes `!==`, a condition never holds, a
call is left out) and runs the tests that reach that line. An error that is **missed** is one of these:

- a test is missing: add one that uses the code as its user does and looks at the result;
- the code does nothing: delete it;
- it makes no difference: leave it.

```bash
bun run quality:mutate                   # what this branch changed in lib/ and hooks/
bun run quality:mutate lib/dates.ts      # files or folders
bun run quality:mutate lib --seconds 300 --from 200   # longer, and without the first 200
```

It works in copies of the project in the temporary folder. After `--seconds` (60) it stops; the errors come in a random
but fixed order, so a part of them is a fair sample.

## Once a month

1. One pass with `quality:mutate` over the part that waits the longest; add missing tests, delete dead code.
2. Take one function off `known.json`, if there is a sensible way to split or test it.
3. Review what has changed since the last review: section 7 of [maintenance-plan.md](maintenance-plan.md).

| Part | Checked | Errors planted | Noticed before | Noticed after |
|---|---|---|---|---|
| Database lists (`subscriptions`, `incomes`, `credit-cards`, `shares`, `card-purchases`, `spending-limits`, `supabase/`) | 2026-12-28 | 145 | 133 | 138 |
| Imports (`csv-import`, `card-statement`, `bank-statement`, `import-inputs`) | not yet | | | |
| Dates and payments (`frequencies`, `frequency-utils`, `dates`, `subscription-versioning`, `price-change`) | not yet | | | |
| Totals and projections (`cash-flow`, `card-bills`, `month-totals`, `insights`, `accounts`, `budget`) | not yet | | | |
| The rest of `lib/` | not yet | | | |
| `hooks/` | not yet | | | |
