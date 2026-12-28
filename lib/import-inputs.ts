import type { PivotRow } from "@/lib/csv-import";
import { getEndOfMonthIso } from "@/lib/frequency-utils";
import type { Income, IncomeInput } from "@/lib/incomes";
import type { Subscription, SubscriptionInput } from "@/lib/subscriptions";
import { findMatchingSubscriptions, getPreviousIsoDate } from "@/lib/subscription-versioning";

export interface PriceVersion {
  amount: number;
  frequency: string;
  startDate: string;
  endDate: string | null;
}

export type PivotType = "expenses" | "income";

/** Positions of the rows that are not stored yet as the chosen type. */
export function getNewRowIndexes(
  rows: PivotRow[],
  type: PivotType,
  stored: { subscriptions: Subscription[]; incomes: Income[] }
): number[] {
  const normalize = (name: string) => name.toLowerCase().trim();
  const isStored = (row: PivotRow) =>
    type === "income"
      ? stored.incomes.some((income) => normalize(income.name) === normalize(row.name))
      : findMatchingSubscriptions(stored.subscriptions, row).length > 0;
  return rows.flatMap((row, i) => (isStored(row) ? [] : [i]));
}

type Payment = PivotRow["monthOccurrences"][number];

const MONTHS_BETWEEN: Record<string, number> = { monthly: 1, quarterly: 3, biannually: 6, yearly: 12 };

function getMonthNumber(isoDate: string): number {
  const [year, month] = isoDate.split("-").map(Number);
  return year * 12 + month - 1;
}

/** Split a list wherever `isBreak` is true for two neighbours. */
function splitWhere<T>(items: T[], isBreak: (previous: T, next: T) => boolean): T[][] {
  const parts: T[][] = [];
  items.forEach((item, i) => {
    if (i === 0 || isBreak(items[i - 1], item)) {
      parts.push([]);
    }
    parts[parts.length - 1].push(item);
  });
  return parts;
}

/** A yearly fee that is paid in three months in a row is in fact monthly. */
function getActualFrequency(row: PivotRow): string {
  const months = row.monthOccurrences.map(({ date }) => getMonthNumber(date));
  return months.some((month, i) => months[i + 1] === month + 1 && months[i + 2] === month + 2)
    ? "monthly"
    : row.frequency;
}

/**
 * Payments that follow each other in the interval of the row. A skipped payment starts a new series,
 * and payments that do not fit together, such as a yearly fee in March and September, are separate series.
 */
function getPaymentSeries(row: PivotRow, interval: number): Payment[][] {
  const byPosition = new Map<number, Payment[]>();
  for (const payment of row.monthOccurrences) {
    const position = getMonthNumber(payment.date) % interval;
    byPosition.set(position, [...(byPosition.get(position) ?? []), payment]);
  }
  return [...byPosition.values()].flatMap((payments) =>
    splitWhere(payments, (a, b) => getMonthNumber(b.date) - getMonthNumber(a.date) !== interval)
  );
}

/**
 * Entries that charge exactly the months of the sheet: one per series of payments and price,
 * or one per series with its average. A series stays open if its next payment is after the sheet.
 */
export function getPriceVersions(row: PivotRow, keepPriceChanges = true): PriceVersion[] {
  const frequency = getActualFrequency(row);
  const interval = MONTHS_BETWEEN[frequency] ?? 1;

  return getPaymentSeries(row, interval)
    .flatMap((series) => {
      const last = series[series.length - 1].date;
      const isOpen = row.endDate === null && getMonthNumber(last) + interval > getMonthNumber(row.lastDataMonth);
      const prices = keepPriceChanges ? splitWhere(series, (a, b) => a.amount !== b.amount) : [series];
      return prices.map((payments, i) => ({
        amount: Math.round((payments.reduce((sum, { amount }) => sum + amount, 0) / payments.length) * 100) / 100,
        frequency,
        startDate: payments[0].date,
        // Pivot dates are the 1st of the month; cover the billing day of the last paid month.
        endDate:
          i + 1 < prices.length ? getPreviousIsoDate(prices[i + 1][0].date) : isOpen ? null : getEndOfMonthIso(last),
      }));
    })
    .sort((a, b) => a.startDate.localeCompare(b.startDate));
}

export interface PivotRowOptions {
  dayOfMonth: number;
  /** One entry per price instead of the average. */
  keepPriceChanges: boolean;
}

export function pivotToSubscriptionInputs(
  row: PivotRow,
  options: PivotRowOptions & { creditCardId: string | null }
): SubscriptionInput[] {
  return getPriceVersions(row, options.keepPriceChanges).map((version) => ({
    name: row.name,
    ...version,
    currency: row.currency,
    dayOfMonth: options.dayOfMonth,
    category: row.category || null,
    color: null,
    paymentMethod: options.creditCardId ? "credit_card" : "bank",
    creditCardId: options.creditCardId,
  }));
}

export function pivotToIncomeInputs(row: PivotRow, options: PivotRowOptions): IncomeInput[] {
  const base = { name: row.name, currency: row.currency, dayOfMonth: options.dayOfMonth };
  if (row.hasExplicitFrequency) {
    return getPriceVersions(row, options.keepPriceChanges).map((version) => ({
      ...base,
      ...version,
    }));
  }
  return row.monthOccurrences.map(({ amount, date }) => ({
    ...base,
    amount,
    frequency: "once",
    startDate: date,
    endDate: date,
  }));
}
