# Changelog

<!--
Shown in the app when clicking the version at the bottom of the page. CHANGELOG.de.md is the German version:
same releases, same number of changes. Newest first.
Headings: "## 1.2.3 – YYYY-MM-DD" (entries before 1.0.0 only have a date).
One bullet per change that users notice, on one line, optionally starting with "**Topic:**".
No internals (tooling, refactoring): those are in the git history. Parsed by lib/changelog.ts.
-->

## 1.17.7 – 2026-12-28

- **Zoom:** You can zoom in with two fingers on phones and tablets.
- **Forms:** All text fields and lists look the same.

## 1.17.6 – 2026-12-28

- **Calendar:** Pointing at an income no longer opens a second popup next to a selected payment.
- **Charts:** The charts for expenses and income open like all other dialogs, on phones as a sheet from the bottom. The text in the middle of the income chart is easier to read.
- **Dates:** In time zones west of Greenwich, the start and end of an entry are no longer shown one day early.
- **One-time expenses:** If you turn one into a recurring expense, it starts as monthly. Before, it stayed a one-time expense.
- **Accounts without access:** Signing in with one now signs you out again completely.

## 1.17.5 – 2026-12-28

- **New price or version:** If saving fails, the old entry goes on. Before, it could end without a successor.
- **Deleting:** If an entry cannot be deleted, the app says so.
- **Health insurance:** Premiums only count contracts of the insurer itself, not others that share a word of its name.
- **Import of recurring expenses:** More bank statements are recognized, for example with the columns "Händler" or "Partner", or with a separate column for debit and credit.
- **Forms:** An end date before the start date and a missing start date are reported. Restoring a backup checks the same.
- **Language:** All error messages, the error page and the page for accounts without access now follow your language.
- **Light mode:** The days in the dialog for changing the billing day are easier to read.

## 1.17.4 – 2026-12-28

- **Shared entries:** They stay read-only even if the connection fails while the page loads.
- **Recurring expenses:** The form only offers your own cards. Shared ones could be chosen but not saved.
- **Forms:** The day can be cleared and typed again without jumping to 1. An error of the card form no longer stays on the page after closing it.
- **Import:** Amounts and dates of the preview follow your language.
- **Light mode:** Labels of the expense form and the duplicate warning of the import are easier to read.

## 1.17.3 – 2026-12-28

- **Expenses chart:** The shares add up to 100% again in months with refunds. The chart now says how much was refunded.
- **Reset:** Your data can only be reset once all of it has loaded. Before, entries that had not loaded stayed without notice.
- **Import of incomes:** If saving fails, nothing is stored, so trying again makes no duplicates. Incomes you already have are no longer selected.
- **Credit cards:** A card can only be deleted once its purchases have loaded, because they are deleted with it.

## 1.17.2 – 2026-12-28

- **Keyboard:** The categories in the expenses chart and the file selection of the import now work without a mouse. Screen readers name the rows of the import.

## 1.17.1 – 2026-12-27

- **Faster start:** The calendar appears with less to download. The text now uses your device’s own font.

## 1.17.0 – 2026-12-27

- **Accounts:** Enter what you have in your bank account, in cash, savings, stocks and crypto. The balances stay in your browser and never reach the database.
- **Cash flow:** The projection starts with your bank balance. Savings plans now raise their account, so a new chart shows what is available and what you have in total over the next months.
- **Backup:** The accounts are part of the backup file and can be loaded on their own on another device.
- **Error messages:** If something fails, the app no longer shows technical details from the server.

## 1.16.2 – 2026-12-27

- **New accounts:** Without entries, the calendar, the lists and the insights say what appears there later and how to start, instead of showing zeros.
- **All entries:** If nothing matches the search and filters, one click shows all entries again.
- **Spending trends:** No more "100%" if there were no expenses in the month before.

## 1.16.1 – 2026-12-27

- **Loading screen:** A small calendar whose days fill in replaces the spinning circle. If loading takes unusually long, a hint appears.

## 1.16.0 – 2026-12-27

- **Unclear payments:** The insights now also ask about shops the app does not know, not only about people. The number on the tab shows how many questions are open.
- **Learning from your choices:** The app suggests the category you chose for people with the same surname, and imports recognise a shop with or without its town.

## 1.15.0 – 2026-12-27

- **Purchase categories:** New groups "Family & friends" and "Kids & school". Bakeries now count as groceries.
- **Payments to people:** The insights ask what transfers to people were for. Your choice also applies to later imports.
- **Readable lists:** The lists in the insights have striped rows, and the row under the mouse is highlighted.

## 1.14.0 – 2026-12-26

- **Yearly overview:** Click "Left over" and switch to "Year" to see income, expenses and the 50/30/20 split of a whole calendar year, month by month.

## 1.13.1 – 2026-12-26

- **Monthly limits:** The overview shows for each card and the bank account up to which day purchases are imported, instead of only the newest day of all.

## 1.13.0 – 2026-12-26

- **Monthly limits:** Set how much you want to spend per month in a category or at a shop. The overview shows what is left in the month, and your average so far helps you choose the amount.

## 1.12.0 – 2026-12-26

- **Health insurance:** The insights compare your premiums with what each insurer paid back, and show for each bill who refunded how much, even if two insurers shared it. For the premiums, the name of the entry must contain the insurer.
- **Bank statements:** Refunds from health insurers are selected automatically.

## 1.11.0 – 2026-12-26

- **Bank statements:** Purchases, cash withdrawals and refunds are selected automatically. What is already in the calendar is left out, even if its text differs, and card payments appear on the day of the purchase.
- **Importing statements:** Rows are put into groups that you can select at once. Refunds from shops you bought from are selected for card statements, too.
- **Cash:** Withdrawals have their own category.

## 1.10.0 – 2026-12-26

- **Refunds:** The insights show how much of what you spent at a shop came back, per card, from the bank account and in total.
- **Purchases from the bank account:** Under "Manage" you can pick single purchases from a bank statement. They appear on their day and count in all totals.
- **Importing statements:** Filter the rows and select all that are shown at once.

## 1.9.0 – 2026-12-26

- **Income vs. expenses:** Click what is left over to see how much of the income is spent.
- **50/30/20 rule:** The same view splits the month into needs, wants and savings and compares them with the targets. You can change what counts as what.

## 1.8.1 – 2026-12-25

- **Light mode:** Texts, lines and buttons are easier to read, and the area around the calendar is light as well.
- **Keyboard and screen readers:** Days, dialogs and forms can be used without a mouse and are read out with their names.
- **Monthly table:** Opening a day there also shows its income.
- **Moving payments:** They can only be dragged to days of the month shown. On days of other months, only the day was changed, not the month.

## 1.8.0 – 2026-12-25

- **Shorter pages:** Credit cards, sharing, backup, restore and reset moved to the new tab "Manage". The overview starts with the cash flow, and the monthly table opens on demand.

## 1.7.0 – 2026-12-25

- **Card purchases:** Every purchase has a category such as groceries or eating out, recognized by the shop. You can change it in the day view, also for all purchases from the same shop.
- **Insights:** See what the card was used for during the year, by category and shop.
- **Expenses chart:** Card purchases are split by category instead of one block per card.

## 1.6.0 – 2026-12-25

- **Entries:** A new tab lists all payments and incomes, whatever month they are due in. You can search, filter, sort and open them there.

## 1.5.0 – 2026-12-25

- **Price changes:** When you change the amount of a payment or an income, you choose the day from which it applies. Past months keep the old amount.

## 1.4.0 – 2026-12-25

- **Phone:** Each day in the calendar shows its amounts, and the next payments are listed below it.
- **Income:** Income in the day view can be opened and edited with a tap.

## 1.3.0 – 2026-12-25

- **Header:** You can see what is left over in a month, and a button leads back to today. The charts open with a click, no longer when the mouse passes by.
- **Details:** The details of an entry are always completely visible. On phones they open at the bottom of the screen.
- **Insights:** Instead of questionable savings tips you see upcoming quarterly to yearly payments, how much to put aside for them, and price increases.

## 1.2.0 – 2026-12-25

- **Cash flow:** The cash flow includes the card purchases to be expected, based on the last twelve months. You can change the amount for each card. The current month only counts what comes after today.

## 1.1.0 – 2026-12-25

- **Icons:** Entries without a brand icon show a symbol that fits their name or category, such as a house for rent. Known brands are also found within longer names, such as "BMW Leasing".

## 1.0.0 – 2026-12-25

- **Version:** The version is now shown at the bottom of the page. Click it to see what is new.
- **Updates:** An open page notices when there is a new version. It offers to reload, or reloads by itself when nobody is using it.
- **App:** The calendar can be installed on phones and computers, and shows an offline page without a connection.
- **Credit cards:** Card bills appear in the calendar and the cash flow, and card payments are highlighted on the day the card was used. Single purchases can be imported from a card statement.
- **Currencies:** Totals convert other currencies to euros at the daily rate of the European Central Bank.
- **Import:** Pivot sheets are charged exactly in the months they were paid. Skipped months stay empty, and payments end with the last month.
- **Backup:** A downloaded backup can be restored into an empty account. Right after signing in, the backup is available reliably.
- **Speed:** The app loads faster, because only the brand icons in use are loaded.

## 2026-12-24

- **Backup:** Download all your data as a file.
- **Import:** Set the year of the sheet, and the day, card and price changes for each row. German dates and amounts are read correctly.
- **Income:** Income can be weekly, every two weeks, quarterly, twice a year or yearly.
- **Billing days:** Weekly payments are charged every seven days, and days 29 to 31 move to the last day of shorter months.
- **Sharing:** Viewers see shared income in the totals and are no longer offered to edit it.

## 2026-06-05

- **Income:** Income appears in the calendar, and in a cash flow for the next twelve months.
- **Sharing:** Give others read-only access to your calendar.
- **Prices:** Price changes are kept as separate periods.
- **Calendar:** Drag a subscription to another billing day, and see expensive days at a glance.
