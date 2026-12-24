import type { PivotRow } from "@/lib/csv-import";
import { getEndOfMonthIso } from "@/lib/frequency-utils";
import type { IncomeInput } from "@/lib/incomes";
import type { SubscriptionInput } from "@/lib/subscriptions";
import { getPreviousIsoDate } from "@/lib/subscription-versioning";

export interface PriceVersion {
  amount: number;
  startDate: string;
  endDate: string | null;
}

/** One version per price: consecutive months with the same amount belong together. */
export function getPriceVersions(row: PivotRow): PriceVersion[] {
  const changes = row.monthOccurrences.filter(
    (occurrence, i, all) => i === 0 || occurrence.amount !== all[i - 1].amount
  );
  // Pivot dates are the 1st of the month; cover the billing day of the last paid month.
  const rowEnd = row.endDate ? getEndOfMonthIso(row.endDate) : null;
  return changes.map(({ amount, date }, i) => ({
    amount,
    startDate: date,
    endDate: i + 1 < changes.length ? getPreviousIsoDate(changes[i + 1].date) : rowEnd,
  }));
}

function getVersions(row: PivotRow, keepPriceChanges: boolean): PriceVersion[] {
  const versions = getPriceVersions(row);
  return keepPriceChanges
    ? versions
    : [{ amount: row.averageAmount, startDate: row.startDate, endDate: versions[versions.length - 1].endDate }];
}

export interface PivotRowOptions {
  dayOfMonth: number;
  /** One entry per price instead of a single entry with the average. */
  keepPriceChanges: boolean;
}

export function pivotToSubscriptionInputs(
  row: PivotRow,
  options: PivotRowOptions & { creditCardId: string | null }
): SubscriptionInput[] {
  return getVersions(row, options.keepPriceChanges).map((version) => ({
    name: row.name,
    ...version,
    currency: row.currency,
    frequency: row.frequency,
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
    return getVersions(row, options.keepPriceChanges).map((version) => ({
      ...base,
      ...version,
      frequency: row.frequency,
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
