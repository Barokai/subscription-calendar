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
| #26 | typescript 7 | ❌ | **blocked**, see below |

Merge them one at a time; Renovate rebases the rest after each merge.

**TypeScript 7 (#26):** lint crashes with `TypeError: Cannot read properties of undefined (reading 'Cjs')`.
typescript-eslint can't load TypeScript 7's new (native) compiler API yet, and the Netlify build fails as well.
Close #26 and hold TypeScript at 6 until typescript-eslint and Next.js support 7:

```json
{
  "packageRules": [
    { "matchPackageNames": ["typescript"], "allowedVersions": "<7" }
  ]
}
```

(add to `renovate.json`; remove the rule once support has landed).

## 2. Bug: click outside a popup does not close it

Done, see `hooks/useCalendarPopups.ts`.

## 3. React-hooks 7 warnings

Done: both rules are errors again. The lists load through `hooks/useLoadedList.ts`.

## 4. Dead code from the Google Sheets era

Done: unused components, icon files, strings, `tailwind.config.js` and the root troubleshooting scripts are removed.

## 5. Branches

| Branch | State | Action |
|---|---|---|
| `barokai/project-rethink-strategy` (local) | all 40 commits are in `main` (same patches) | delete |
| `feat/date-and-detail-hanlding` (local, misspelled) | merged | delete |
| `feat/dep-updates` (local) | merged | delete |
| `feat/date-and-detail-handling` (local + GitHub) | merged | delete both |
| `feat/subscription-handling-and-icons` (local + GitHub) | merged | delete both |
| `barokai/fix-income-pivot-occurrences` (GitHub) | squash-merged via #32 | delete |
| `feat/react-native-mvp` (local + GitHub) | 3 WIP commits ("non-working state"), 2025-03 | decide: keep as a tag (`archive/react-native-mvp`) or delete |

Also turn on "Automatically delete head branches" in the GitHub repo settings.

## 6. Smaller items

- `dev` script: `--turbopack` is the default in Next 16 and can go; `--experimental-https -p 443` needs admin
  rights on some systems. Consider port 3000 with HTTPS, and document why HTTPS is needed (OAuth redirect?).
- Agent instructions: move `.github/copilot-instructions.md` to `AGENTS.md` + `CLAUDE.md` (`@AGENTS.md`), like
  the other repos.
- README: mention CI and the `lint` / `typecheck` / `test` scripts.
