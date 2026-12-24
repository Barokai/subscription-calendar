import type { Subscription } from "@/lib/subscriptions";

/**
 * Determines whether a subscription payment falls within a given month/year
 * based on its billing frequency and start date.
 */
export function isPaymentInMonth(
  frequency: string,
  startDate: Date,
  currentMonth: number,
  currentYear: number
): boolean {
  if (isNaN(startDate.getTime())) {
    return false;
  }

  const startMonth = startDate.getMonth();
  const startYear = startDate.getFullYear();
  const totalMonthsDiff =
    (currentYear - startYear) * 12 + (currentMonth - startMonth);

  if (totalMonthsDiff < 0) {
    return false;
  }

  switch (frequency) {
    case "once":
      return currentYear === startYear && currentMonth === startMonth;
    case "yearly":
      return currentMonth === startMonth && totalMonthsDiff % 12 === 0;
    case "quarterly":
      return totalMonthsDiff % 3 === 0;
    case "biannually":
      return totalMonthsDiff % 6 === 0;
    case "monthly":
    case "weekly":
    case "biweekly":
    case "daily":
    default:
      return true;
  }
}

function toIsoDate(year: number, month: number, day: number): string {
  return `${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

/** Last day of the month that contains the given ISO date. */
export function getEndOfMonthIso(isoDate: string): string {
  const [year, month] = isoDate.split("-").map(Number);
  return toIsoDate(year, month - 1, new Date(year, month, 0).getDate());
}

/**
 * Whether a subscription is charged in the given month (0-based), respecting its end date.
 * Use this instead of isPaymentInMonth() wherever a whole subscription is available.
 */
export function isSubscriptionDueInMonth(
  subscription: Pick<Subscription, "frequency" | "startDate" | "endDate" | "dayOfMonth">,
  month: number,
  year: number
): boolean {
  const { frequency, startDate, endDate, dayOfMonth } = subscription;
  const [startYear, startMonth, startDay] = startDate.split("-").map(Number);
  const start = new Date(startYear, startMonth - 1, startDay);

  if (!isPaymentInMonth(frequency, start, month, year)) {
    return false;
  }
  // One-time entries store endDate = startDate, which may be before the billing day.
  if (frequency === "once") {
    return true;
  }

  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const paymentDate = toIsoDate(year, month, Math.min(dayOfMonth, daysInMonth));

  // After a mid-month price change, only the version covering the billing day is charged.
  // Longer intervals keep their start month; skipping it would drop a whole interval.
  if (frequency === "monthly" && paymentDate < startDate) {
    return false;
  }
  return endDate === null || paymentDate <= endDate;
}
