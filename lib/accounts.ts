import type { CashFlowMonth } from "@/lib/cash-flow";
import { guessBudgetGroup } from "@/lib/budget";
import { getBillingDay, getPaymentDatesBetween, toIsoDate } from "@/lib/frequency-utils";
import type { Subscription } from "@/lib/subscriptions";

export const ACCOUNT_KINDS = ["bank", "cash", "savings", "stocks", "crypto"] as const;

export type AccountKind = (typeof ACCOUNT_KINDS)[number];

/** Stored in the browser only, never in the database. Amounts are in euros. */
export interface Account {
  id: string;
  name: string;
  kind: AccountKind;
  /** Amount at the end of the day `updatedOn` */
  amount: number;
  /** YYYY-MM-DD */
  updatedOn: string;
  /** Can be used at any time, unlike a savings contract */
  available: boolean;
  /** Interest per year in percent */
  yearlyRate: number;
  /**
   * Names of the calendar entries paid into this account, from `getEntryKey()`. Names instead of ids:
   * a price change creates a new entry, and restoring a backup gives new ids.
   */
  entryNames: string[];
}

export type AccountInput = Omit<Account, "id">;

const DAYS_PER_YEAR = 365;

export const getEntryKey = (name: string): string => name.trim().toLowerCase();

export const isBankOrCash = (kind: AccountKind): boolean => kind === "bank" || kind === "cash";

export function isValidAccountInput(value: unknown): value is AccountInput {
  const e = value as Record<string, unknown> | null;
  return (
    !!e && typeof e === "object" &&
    typeof e.name === "string" && e.name.trim() !== "" &&
    ACCOUNT_KINDS.includes(e.kind as AccountKind) &&
    Number.isFinite(e.amount) &&
    // Only bank accounts can be overdrawn
    (e.kind === "bank" || Number(e.amount) >= 0) &&
    typeof e.updatedOn === "string" && /^\d{4}-\d{2}-\d{2}$/.test(e.updatedOn) && !Number.isNaN(Date.parse(e.updatedOn)) &&
    typeof e.available === "boolean" &&
    Number.isFinite(e.yearlyRate) && Math.abs(Number(e.yearlyRate)) <= 100 &&
    Array.isArray(e.entryNames) && e.entryNames.every((name) => typeof name === "string")
  );
}

export function isValidAccount(value: unknown): value is Account {
  const id = (value as Account | null)?.id;
  return typeof id === "string" && id !== "" && isValidAccountInput(value);
}

const CRYPTO = /krypto|crypto|bitcoin|ethereum|bitpanda|coinbase/i;
const STOCKS = /nasdaq|\betf\b|msci|s&p|aktie|stock|wertpapier|fonds|\bfunds?\b|depot|invest/i;

/** The kind of account a calendar entry pays into, or null if it does not look like saving. */
export function guessAccountKind(entry: Pick<Subscription, "name" | "category">): AccountKind | null {
  if (CRYPTO.test(entry.name)) {
    return "crypto";
  }
  if (STOCKS.test(entry.name)) {
    return "stocks";
  }
  const label = `${entry.name} ${entry.category ?? ""}`;
  // An insurance can contain "Vorsorge", but there is no balance to track
  if (/versicherung|insurance/i.test(label) || guessBudgetGroup(label) !== "savings") {
    return null;
  }
  return CRYPTO.test(label) ? "crypto" : STOCKS.test(label) ? "stocks" : "savings";
}

/** Entries that still run, one per name: only those can be chosen for an account. */
export function getRunningEntries(subscriptions: Subscription[], todayIso: string): Subscription[] {
  const byName = new Map<string, Subscription>();
  subscriptions
    .filter((sub) => (sub.endDate === null || sub.endDate > todayIso) && sub.startDate !== sub.endDate)
    .sort((a, b) => a.startDate.localeCompare(b.startDate))
    .forEach((sub) => byName.set(getEntryKey(sub.name), sub));
  return [...byName.values()].sort((a, b) => a.name.localeCompare(b.name));
}

/** Entries to preselect for a new account: they fit its kind and are not paid into another one. */
export function suggestEntryNames(kind: AccountKind, entries: Subscription[], accounts: Account[]): string[] {
  const taken = new Set(accounts.flatMap((account) => account.entryNames));
  return entries
    .filter((entry) => guessAccountKind(entry) === kind)
    .map((entry) => getEntryKey(entry.name))
    .filter((key) => !taken.has(key));
}

/** What is paid into an account after one day up to and including another. */
export function getPaidIn(account: Account, subscriptions: Subscription[], afterIso: string, untilIso: string): number {
  if (isBankOrCash(account.kind) || untilIso <= afterIso) {
    return 0;
  }
  return subscriptions
    .filter((sub) => account.entryNames.includes(getEntryKey(sub.name)))
    .reduce(
      (sum, sub) =>
        sum + sub.amount * getPaymentDatesBetween(sub, afterIso, untilIso).filter((date) => date > afterIso).length,
      0
    );
}

/** Balance later on: payments and interest are added, payments of the period do not earn interest yet. */
function grow(account: Account, balance: number, subscriptions: Subscription[], afterIso: string, untilIso: string): number {
  const days = Math.max(0, (Date.parse(untilIso) - Date.parse(afterIso)) / 86_400_000);
  const interest = balance > 0 ? balance * (account.yearlyRate / 100) * (days / DAYS_PER_YEAR) : 0;
  return balance + interest + getPaidIn(account, subscriptions, afterIso, untilIso);
}

/**
 * Balance of each account today, by id. All payments of the calendar run through the first bank account:
 * `getBankNet` returns what they changed since the given day.
 */
export function getBalancesToday(
  accounts: Account[],
  subscriptions: Subscription[],
  todayIso: string,
  getBankNet: (afterIso: string) => number
): Record<string, number> {
  const mainId = accounts.find((account) => account.kind === "bank")?.id;
  return Object.fromEntries(
    accounts.map((account) => {
      const balance = grow(account, account.amount, subscriptions, account.updatedOn, todayIso);
      return [account.id, account.id === mainId ? balance + getBankNet(account.updatedOn) : balance];
    })
  );
}

/** What is available and what there is in all accounts, today. */
export function getAccountTotals(
  accounts: Account[],
  balances: Record<string, number>
): Pick<AccountMonth, "available" | "total"> {
  const sum = (list: Account[]) => list.reduce((total, account) => total + balances[account.id], 0);
  return { available: sum(accounts.filter((account) => account.available)), total: sum(accounts) };
}

export interface AccountMonth {
  isoMonth: string;
  /** Bank, cash and other accounts that can be used at any time */
  available: number;
  total: number;
}

/** What is available and what there is in all accounts at the end of each month of the cash flow. */
export function getAccountMonths(
  accounts: Account[],
  balances: Record<string, number>,
  subscriptions: Subscription[],
  cashFlow: Pick<CashFlowMonth, "isoMonth" | "runningBalance">[],
  todayIso: string
): AccountMonth[] {
  // The cash flow already contains the bank accounts
  const others = accounts.filter((account) => account.kind !== "bank");
  const current = new Map(others.map((account) => [account.id, balances[account.id]]));
  let after = todayIso;
  return cashFlow.map(({ isoMonth, runningBalance }) => {
    const [year, month] = isoMonth.split("-").map(Number);
    const until = toIsoDate(year, month - 1, getBillingDay(31, month - 1, year));
    others.forEach((account) =>
      current.set(account.id, grow(account, current.get(account.id)!, subscriptions, after, until))
    );
    after = until;
    const sum = (list: Account[]) => list.reduce((total, account) => total + current.get(account.id)!, runningBalance);
    return { isoMonth, available: sum(others.filter((account) => account.available)), total: sum(others) };
  });
}

export interface StoredAccounts {
  accounts: Account[];
  /** The setup was declined */
  skipped: boolean;
}

export const ACCOUNTS_STORAGE_PREFIX = "subscriptionCalendarAccounts:";

/** Several people may use the same browser, so every user has their own accounts. */
export const getAccountsStorageKey = (userId: string): string => ACCOUNTS_STORAGE_PREFIX + userId;

export function parseStoredAccounts(text: string | null): StoredAccounts {
  try {
    const stored = JSON.parse(text ?? "null");
    return {
      accounts: Array.isArray(stored?.accounts) ? stored.accounts.filter(isValidAccount) : [],
      skipped: stored?.skipped === true,
    };
  } catch {
    return { accounts: [], skipped: false };
  }
}
