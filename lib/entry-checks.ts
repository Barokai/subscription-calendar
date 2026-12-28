import { UserError, type UserErrorCode } from "@/lib/error-text";

/** What subscriptions and incomes have in common */
interface Entry {
  name: string;
  amount: number;
  frequency: string;
  dayOfMonth: number;
  startDate: string;
  endDate?: string | null;
}

/** Limits of numeric(10,2) in the database */
const MIN_AMOUNT = 0.01;
const MAX_AMOUNT = 99_999_999.99;

const FREQUENCIES = ["once", "daily", "weekly", "biweekly", "monthly", "quarterly", "biannually", "yearly"];

export const isValidAmount = (value: unknown): boolean =>
  typeof value === "number" && value >= MIN_AMOUNT && value <= MAX_AMOUNT;

export const isDayOfMonth = (value: unknown): boolean =>
  Number.isInteger(value) && Number(value) >= 1 && Number(value) <= 31;

/** YYYY-MM-DD of a day that exists */
export function isIsoDate(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) { return false; }
  const time = Date.parse(value);
  return !Number.isNaN(time) && new Date(time).toISOString().slice(0, 10) === value;
}

/** First thing that keeps an entry from being saved, or null. Missing fields are not checked: an update leaves them as they are. */
export function findEntryProblem(entry: Partial<Entry>): UserErrorCode | null {
  const { name, amount, frequency, dayOfMonth, startDate, endDate } = entry;
  if (name !== undefined && !name.trim()) { return "nameRequired"; }
  if (amount !== undefined && !isValidAmount(amount)) { return "invalidAmount"; }
  if (frequency !== undefined && !FREQUENCIES.includes(frequency)) { return "invalidFrequency"; }
  if (startDate !== undefined && !isIsoDate(startDate)) { return "invalidDate"; }
  if (endDate && !isIsoDate(endDate)) { return "invalidDate"; }
  if (startDate && endDate && endDate < startDate) { return "endBeforeStart"; }
  if (dayOfMonth !== undefined && !isDayOfMonth(dayOfMonth)) { return "invalidDay"; }
  return null;
}

/** Before saving, whatever the entry comes from: a form, an import or a drag to another day. */
export function checkEntry(entry: Partial<Entry>): void {
  const problem = findEntryProblem(entry);
  if (problem) { throw new UserError(problem); }
}
