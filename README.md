# Subscription Calendar

A visual calendar app to track and manage all your recurring subscriptions in one place.

> [!NOTE]
> **Inspiration/Acknowledgement**
>
> Inspired by a component created by [LN dev](https://github.com/ln-dev7): <https://ui.lndev.me/components/subscriptions-calendar>

## Features

- Monthly calendar view of all upcoming payments
- Add, edit and delete subscriptions in-app (no spreadsheet needed)
- Version at the bottom of the page with a list of changes in both languages. An open page notices a new version and offers to reload, or reloads by itself when nobody is using it
- CSV import for bank/credit-card statements and pivot sheets, including income sources (German and English dates and amounts, charges booked as negative or positive amounts or marked as debit or credit)
- Pivot sheets: choose the year if the month columns have none, set billing day and card per row (or with a `Tag`/`Day` and `Karte`/`Card` column), and keep price changes as separate entries or use the average. The import charges exactly the paid months of the sheet: skipped months are left out, and an entry ends with its last payment if the sheet goes on
- Credit card management (name, statement day, due day)
- Mark expenses as paid via bank transfer or a selected credit card
- Import expenses with a default payment method and optional bulk credit-card assignment
- Read-only sharing by invited email (viewer can inspect shared data, no writes)
- Responsive, labeled action controls for better mobile/desktop usability
- Tabs below the calendar: overview (limits, accounts, cash flow, monthly table), entries, insights, and manage (credit cards, sharing, backup, restore, reset)
- Brand icons auto-resolved via [simple-icons](https://simpleicons.org/), also within longer names; otherwise a symbol by name or category, or initials. Only the icons in use are loaded, from the app's own server
- Totals in euros: entries in other currencies are converted at the daily rates of the European Central Bank
- New accounts: empty views say what appears there and how to start
- List of all entries with search by name and category, filters and sorting
- Category grouping (Entertainment, Music, Productivity, …)
- On phones: amounts per day in the calendar and a list of the next payments
- Expenses, income and what is left over in a month; charts by category and source, with refunds shown separately
- Income against expenses with the 50/30/20 rule (needs, wants, savings), guessed by category and adjustable per browser; for the month or a whole calendar year, month by month
- Income sources (monthly, quarterly, half-yearly, yearly, weekly or one-time) + cash-flow projection for the next twelve months. It starts with today's balance and what is still to come this month, and estimates card purchases that are not imported yet from the last twelve months; the amount per card can be changed
- Accounts (bank, cash, savings, stocks, crypto) with their balance, kept in the browser only and separately for each user. Savings plans in the calendar are matched to the account they are paid into. The cash flow starts with the bank balance and shows for twelve months what is available and what there is in all accounts, without predicting prices
- End dates are respected in the calendar, totals and projections: a payment counts only if its billing day is on or before the end date
- Billing days 29–31 fall on the last day of shorter months
- Same name, different category: kept as separate subscriptions. Same name and category (or no category): a later start date is a price change and ends the previous entry
- Changing an amount asks from which day it applies: the old entry then ends the day before and a new one starts, so past months stay as they were. Corrections can apply to all payments
- Weekly subscriptions are charged every seven days from their start date and count each time in all totals
- One-time expenses and one-time incomes (single-day entries)
- Credit cards: payments appear on the day the card is used, marked in the card's color; one combined bill per card appears on the day the bank account is debited (first due day on or after the statement day). Monthly spending counts the payments, the cash flow counts the bills
- Card statements: import single purchases from a CSV export per card. Columns are detected and can be changed; purchases imported before and recurring payments already in the calendar are recognized and left out. Purchases appear on the day the card was used and count in monthly spending, card bills and cash flow, but not in the yearly projection. Shared viewers do not see them
- Categories for card purchases: guessed from the name of the shop, can be changed per purchase or for all purchases from a shop. The insights show the year by category and shop, and ask about transfers to people and unknown shops. Choices are reused for later imports, also for the same shop with another town, and suggested for people with the same surname
- Monthly limits per purchase category or shop: the overview shows what is spent and left in the month shown, and up to which day the purchases of each card and the bank account are imported. Refunds are subtracted, recurring payments do not count. Shared viewers do not see limits
- Single purchases paid directly from the bank account, from a bank statement (CSV): card payments, cash withdrawals, known shops and their refunds are selected automatically, recurring payments and earlier imports are left out, transfers can be added. Card payments get the day of the purchase if the bank states it (tested with ELBA by Raiffeisen)
- Refunds: spent, refunded and the share per shop, by card, bank account and in total
- Health insurance: premiums compared with what each insurer paid back, and which bills were refunded by one or two insurers. Premiums are the entries with the insurer in their name
- Backup: download all own subscriptions, incomes, credit cards, card purchases, limits and the accounts of this browser as one JSON file (not encrypted), and restore it into an empty account. The accounts can also be loaded on their own, for example on a second device. Shares are not included
- Dashboard flow: monthly operations first, strategic yearly insights later
- Insights: quarterly to yearly payments of the next 60 days and what to put aside for them, price increases of the last 12 months, annual costs by category
- Dark/light mode, locale support
- Google OAuth and email/password login — access restricted to an invite-only email allowlist
- Demo mode for exploring without an account
- Installable as an app on phone and desktop: "Install app" in the browser menu of Chrome or Edge, "Add to Home Screen" in the share menu on iPhone and iPad. Apart from the account balances, nothing you enter is stored on the device, so without a connection the app only shows an offline page

## Tech stack

- [Next.js 16](https://nextjs.org/) / React / TypeScript
- [Tailwind CSS](https://tailwindcss.com/)
- [Supabase](https://supabase.com/) — Postgres database + Google OAuth
- [simple-icons](https://simpleicons.org/) — brand icon library
- [Material Design Icons](https://pictogrammers.com/library/mdi/) — symbols (Apache License 2.0)
- [bun](https://bun.sh/) — package manager / runtime

---

## Local development

### Prerequisites

- [bun](https://bun.sh/) (Windows: `irm bun.sh/install.ps1 | iex`), version: `packageManager` in `package.json`
- [Node.js](https://nodejs.org/), version: `.node-version`
- A [Supabase](https://supabase.com/) project (free tier is fine)
- A Google Cloud project with OAuth credentials (see below)

### 1. Clone & install

```bash
git clone https://github.com/Barokai/subscription-calendar.git
cd subscription-calendar
bun install
```

### 2. Environment variables

Copy the example and fill in your values:

```bash
cp .env.example .env.local
```

```env
NEXT_PUBLIC_SUPABASE_URL=https://xxxx.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJ...
ALLOWED_EMAILS=you@example.com,friend@example.com
```

### 3. Run

```bash
bun run dev
```

Open [http://localhost:3000](http://localhost:3000).

> The dev server tries HTTPS first (`--experimental-https`). If it fails, run `mkcert -install` in an admin PowerShell session and try again, or just use plain HTTP.

### 4. Demo mode (no login required)

You can explore the app with sample data without any Supabase or Google setup:

```
http://localhost:3000/?demo=true
```

Or click **Try Demo** on the login page. Demo mode uses mock subscription and income data and disables all write operations.

### 5. Checks

```bash
bun run lint
bun run typecheck
bun run test
bun run quality          # risky and repeated functions
bun run quality:mutate   # errors that no test notices, in what the branch changed
```

CI runs all but the last one, and the build, on every pull request that changes code. More in [docs/quality.md](docs/quality.md).

---

## Local development with Google OAuth

To test the real Google login flow locally you have two options.

### Option A — Supabase CLI (recommended)

Follow the [Supabase local dev guide](https://supabase.com/docs/guides/auth/social-login/auth-google#local-development):

1. Install the [Supabase CLI](https://supabase.com/docs/guides/cli) and run:
   ```bash
   supabase start
   ```
2. Create (or edit) `supabase/config.toml`:
   ```toml
   [auth.external.google]
   enabled = true
   client_id = "<your-google-client-id>"
   secret = "env(SUPABASE_AUTH_EXTERNAL_GOOGLE_CLIENT_SECRET)"
   ```
3. Add the secret to your environment:
   ```bash
   export SUPABASE_AUTH_EXTERNAL_GOOGLE_CLIENT_SECRET="<client-secret>"
   ```
4. In your `.env.local`, point at the local Supabase instance:
   ```env
   NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321
   NEXT_PUBLIC_SUPABASE_ANON_KEY=<local-anon-key from `supabase status`>
   ```
5. In **Google Cloud Console → OAuth Client**:
   - **Authorized JavaScript origins**: add `http://localhost:3000`
   - **Authorized redirect URIs**: add `http://127.0.0.1:54321/auth/v1/callback`

### Option B — Cloud Supabase project with localhost redirect

If you want to skip the CLI and use your cloud Supabase project directly:

1. In **Supabase → Authentication → URL Configuration → Redirect URLs**, add:
   ```
   http://localhost:3000/auth/callback
   ```
2. In **Google Cloud Console → OAuth Client → Authorized JavaScript origins**, add:
   ```
   http://localhost:3000
   ```
   *(No extra redirect URI needed — Supabase's cloud callback is already registered)*
3. Your `.env.local` stays pointing at the cloud project as normal.

> Remember to remove `http://localhost` entries when going to production or restrict them to dev-only OAuth clients.

## Supabase setup

### Create the project

1. Go to [supabase.com](https://supabase.com/) → New project
2. Recommended security settings:
   - ✅ Enable Data API
   - ❌ Automatically expose new tables (disable — control access manually)
   - ✅ Enable automatic RLS

### Run the schema

Open **SQL Editor** in your Supabase dashboard and run the contents of [`supabase/schema.sql`](supabase/schema.sql).

This creates the `subscriptions`, `incomes`, `credit_cards`, and `subscription_shares` tables, grants the `authenticated` role access, enables Row Level Security, and adds `updated_at` triggers.

> Credit-card support in v1 stores payment method metadata on expenses (`bank` or `credit_card`). Statement-cycle payout projection is planned as a follow-up.

The script can be run again on an existing database: it keeps your data, adds what is missing and recreates policies and triggers. Supabase may warn about a destructive operation because of the `drop policy` statements; the script runs in one transaction, so nothing changes if it fails. The scripts in [`supabase/migrations`](supabase/migrations) contain only the individual upgrades.

### Enable authentication providers

#### Google OAuth

Follow the [Supabase Google Auth guide](https://supabase.com/docs/guides/auth/social-login/auth-google), then:

1. In **Supabase → Authentication → Providers → Google**, enable Google and paste your Client ID and Client Secret.
2. In **Supabase → Authentication → URL Configuration**:
   - **Site URL**: `https://your-domain.com`
   - **Redirect URLs** (add both):
     ```
     https://your-domain.com/auth/callback
     https://deploy-preview-*--your-netlify-site.netlify.app/auth/callback
     ```
3. In **Google Cloud Console → OAuth Client → Authorized redirect URIs**, add:
   ```
   https://<your-supabase-project-ref>.supabase.co/auth/v1/callback
   ```

#### Email + password (invite-only)

1. In **Supabase → Authentication → Providers → Email**, enable Email provider.
2. Disable open self-signup (invite-only flow):
   - keep **Confirm email** enabled
   - disable public registrations / self-signups in Auth settings
3. Add users via **Authentication → Users → Invite user** (or admin create user).
4. Keep `ALLOWED_EMAILS` in sync with invited addresses for the app-level allowlist check.

### Read-only sharing

- Owners can grant read-only access by email from the in-app **Read-only sharing** section.
- Viewers can see shared subscriptions, incomes, and credit cards, but cannot edit/delete/import/reset owner data. Shared entries count in the viewer's monthly totals and cash flow.
- Viewer accounts still need to be invited/allowed users in Supabase/Auth + `ALLOWED_EMAILS`.

---

## Netlify deployment

Set these environment variables in **Netlify → Site configuration → Environment variables**:

| Variable | Value |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Your Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Your Supabase anon key |
| `ALLOWED_EMAILS` | Comma-separated list of allowed Google account emails |

---

## Troubleshooting

**Redirected to `localhost` after Google login**
> Supabase's Site URL is still set to `localhost:3000`. Update it to your production URL in Supabase → Authentication → URL Configuration.

**`permission denied for table subscriptions`**
> The `authenticated` role is missing table grants. Re-run `supabase/schema.sql` (it includes `GRANT SELECT, INSERT, UPDATE, DELETE ON public.subscriptions TO authenticated`).

**Access denied page after login**
> Your Google account email is not in `ALLOWED_EMAILS`. Add it and redeploy.

**Email/password login keeps failing**
> Make sure the Email provider is enabled, self-signups are disabled (invite-only), and the user email is listed in `ALLOWED_EMAILS`.

---

## Disclaimer

Parts of this project were developed with the assistance of AI tools, including GitHub Copilot and Claude Sonnet.

## License

MIT — see [LICENSE](LICENSE).
