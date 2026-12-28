import { type Frequency, INTERVALS } from "@/lib/frequencies";
import type { Subscription } from "@/lib/subscriptions";

/** The day typed into a form, or null if it is not a whole number from 1 to 31. */
export function parseDayOfMonth(text: string): number | null {
  const day = /^\d{1,2}$/.test(text) ? Number(text) : 0;
  return day >= 1 && day <= 31 ? day : null;
}

/** Date from a 0-based month, as YYYY-MM-DD. */
export function toIsoDate(year: number, month: number, day: number): string {
  return `${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

/** Day on which a billing day falls in the given month (0-based): 29-31 move to the last day of shorter months. */
export function getBillingDay(dayOfMonth: number, month: number, year: number): number {
  return Math.min(dayOfMonth, new Date(year, month + 1, 0).getDate());
}

/** Last day of the month that contains the given ISO date. */
export function getEndOfMonthIso(isoDate: string): string {
  const [year, month] = isoDate.split("-").map(Number);
  return toIsoDate(year, month - 1, new Date(year, month, 0).getDate());
}

/** Shared by subscriptions and incomes. */
type PaymentSchedule = Pick<Subscription, "frequency" | "startDate" | "endDate" | "dayOfMonth">;

/** Whether payments are counted in days from the start date; the day of month is ignored then. */
export function hasDayInterval(frequency: Frequency): boolean {
  return INTERVALS[frequency].days !== undefined;
}

function toDayNumber(year: number, month: number, day: number): number {
  return Date.UTC(year, month, day) / 86_400_000;
}

/** Days of the given month (0-based) on which a subscription is charged, respecting its end date. */
export function getPaymentDays(subscription: PaymentSchedule, month: number, year: number): number[] {
  const { frequency, startDate, endDate, dayOfMonth } = subscription;
  const interval = INTERVALS[frequency].days;
  if (interval === undefined) {
    return isBillingMonth(subscription, month, year) ? [getBillingDay(dayOfMonth, month, year)] : [];
  }

  const [startYear, startMonth, startDay] = startDate.split("-").map(Number);
  const start = toDayNumber(startYear, startMonth - 1, startDay);
  const days: number[] = [];
  for (let day = 1; day <= getBillingDay(31, month, year); day++) {
    const elapsed = toDayNumber(year, month, day) - start;
    const ended = endDate !== null && toIsoDate(year, month, day) > endDate;
    if (elapsed >= 0 && elapsed % interval === 0 && !ended) {
      days.push(day);
    }
  }
  return days;
}

/** Whether a subscription is charged at least once in the given month (0-based). */
export function isSubscriptionDueInMonth(subscription: PaymentSchedule, month: number, year: number): boolean {
  return getPaymentDays(subscription, month, year).length > 0;
}

/** Sum of all payments of a subscription or income in the given month (0-based), only those after `afterIso`. */
export function getMonthlyAmount(
  subscription: PaymentSchedule & Pick<Subscription, "amount">,
  month: number,
  year: number,
  afterIso = ""
): number {
  return (
    subscription.amount *
    getPaymentDays(subscription, month, year).filter((day) => toIsoDate(year, month, day) > afterIso).length
  );
}

function isBillingMonth(subscription: PaymentSchedule, month: number, year: number): boolean {
  const { frequency, startDate, endDate, dayOfMonth } = subscription;
  const [startYear, startMonth] = startDate.split("-").map(Number);
  const monthsSinceStart = (year - startYear) * 12 + month + 1 - startMonth;

  // One-time entries store endDate = startDate, which may be before the billing day.
  if (frequency === "once") {
    return monthsSinceStart === 0;
  }
  if (monthsSinceStart < 0 || monthsSinceStart % (INTERVALS[frequency].months ?? 1) !== 0) {
    return false;
  }

  const paymentDate = toIsoDate(year, month, getBillingDay(dayOfMonth, month, year));

  // After a mid-month price change, only the version covering the billing day is charged.
  // Longer intervals keep their start month; skipping it would drop a whole interval.
  if (frequency === "monthly" && paymentDate < startDate) {
    return false;
  }
  return endDate === null || paymentDate <= endDate;
}

/** Payment dates from one month to another (both YYYY-MM-DD, whole months), in order. */
function listPaymentDates(subscription: PaymentSchedule, fromIso: string, toIso: string): string[] {
  const [fromYear, fromMonth] = fromIso.split("-").map(Number);
  const [toYear, toMonth] = toIso.split("-").map(Number);
  const dates: string[] = [];
  for (let index = fromYear * 12 + fromMonth - 1; index <= toYear * 12 + toMonth - 1; index++) {
    const year = Math.floor(index / 12);
    const month = index % 12;
    dates.push(...getPaymentDays(subscription, month, year).map((day) => toIsoDate(year, month, day)));
  }
  return dates;
}

/** Payment dates from one day to another (both YYYY-MM-DD, inclusive), in order. */
export function getPaymentDatesBetween(subscription: PaymentSchedule, fromIso: string, toIso: string): string[] {
  return listPaymentDates(subscription, fromIso, toIso).filter((date) => date >= fromIso && date <= toIso);
}

/** Number of payments made up to and including the given day. */
export function countPaymentsUntil(subscription: PaymentSchedule, todayIso: string): number {
  return listPaymentDates(subscription, subscription.startDate, todayIso)
    .filter((date) => date <= todayIso).length;
}

/** Next payment on or after the given day, or null if there is none. */
export function getNextPaymentDate(subscription: PaymentSchedule, todayIso: string): string | null {
  const from = subscription.startDate > todayIso ? subscription.startDate : todayIso;
  const [year, ...rest] = from.split("-");
  // The longest interval is a year, so 12 more months always contain the next payment.
  const to = [Number(year) + 1, ...rest].join("-");
  return listPaymentDates(subscription, from, to).find((date) => date >= todayIso) ?? null;
}
